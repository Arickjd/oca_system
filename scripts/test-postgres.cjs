const assert = require("node:assert/strict");
const { PGlite } = require("@electric-sql/pglite");
const { criarLoader } = require("./load-ts.cjs");

async function main() {
  const db = new PGlite();
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "postgres://test-only";
  try {
    const { schema, importQueries } = await import("./database-schema.mjs");
    for (const query of schema) await db.exec(query);
    const produto = { id: "produto-1", nome: "Original", preco_pack: 12, pack_quantidade: 6, categoria_id: "cat" };
    const registros = [
      { colecao: "produtos", id: produto.id, dados: produto },
      { colecao: "pedidos", id: "antigo", dados: { id: "antigo", numero: 40, itens: [], valor_total: 0 } },
    ];
    async function importar() {
      await db.transaction(async tx => {
        for (const [query, params] of importQueries(registros)) await tx.query(query, params);
      });
    }
    await importar();
    function load() {
      delete globalThis.__ocaPgPool;
      return Promise.resolve(criarLoader(process.cwd(), {
        pg: { Pool: class { async query(query, params) { return db.query(query, params); } } },
      })("src/lib/postgres.ts"));
    }
    let store = await load();
    await store.atualizar("produtos", produto.id, { nome: "Editado", preco_pack: 25 });
    await importar();
    assert.equal((await store.buscar("produtos", produto.id)).nome, "Editado");
    assert.equal((await store.buscar("produtos", produto.id)).categoria_id, "cat");
    await store.inserir("produtos", { ...produto, id: "novo" });
    const pedidos = await Promise.all(Array.from({ length: 20 }, (_, i) => store.inserirPedido({
      id: "pedido-" + i, numero: 0, itens: [{ produto_nome: "Snapshot", subtotal: 25 }], valor_total: 25,
    })));
    assert.equal(new Set(pedidos.map(p => p.numero)).size, 20);
    assert.equal(Math.min(...pedidos.map(p => p.numero)), 41);
    store = await load(); // Simula uma nova instância após redeploy.
    assert.equal((await store.listar("produtos")).length, 2);
    assert.equal((await store.listar("pedidos")).length, 21);

    // A coleção de auditoria precisa passar pelo CHECK de oca_registros.
    await store.inserir("auditoria", { id: "aud-1", em: new Date().toISOString(), titulo: "Teste", alvo: "#1", detalhes: [] });
    assert.equal((await store.listar("auditoria")).length, 1);

    // Simula uma base criada antes do log (CHECK sem 'auditoria') e aplica a migração.
    const baseAntiga = new PGlite();
    try {
      await baseAntiga.exec(`CREATE TABLE oca_registros (
        colecao text NOT NULL CHECK (colecao IN ('produtos', 'categorias', 'pedidos', 'config')),
        id text NOT NULL, dados jsonb NOT NULL CHECK (jsonb_typeof(dados) = 'object'),
        PRIMARY KEY (colecao, id)
      )`);
      await assert.rejects(() => baseAntiga.query("INSERT INTO oca_registros (colecao, id, dados) VALUES ('auditoria', 'a1', '{}'::jsonb)"));
      for (const query of schema.filter(item => item.startsWith("ALTER TABLE oca_registros"))) await baseAntiga.exec(query);
      await baseAntiga.query("INSERT INTO oca_registros (colecao, id, dados) VALUES ('auditoria', 'a1', '{}'::jsonb)");
      assert.equal((await baseAntiga.query("SELECT COUNT(*)::integer AS n FROM oca_registros WHERE colecao = 'auditoria'")).rows[0].n, 1);
    } finally {
      await baseAntiga.close();
    }
    await importar();
    assert.equal((await store.inserirPedido({ id: "ultimo", numero: 0, itens: [] })).numero, 61);
    await store.atualizar("produtos", produto.id, { nome: "Mudou novamente" });
    assert.equal((await store.buscar("pedidos", "pedido-0")).itens[0].produto_nome, "Snapshot");
    assert.equal(await store.atualizar("produtos", "inexistente", { nome: "x" }), undefined);
    const api = criarLoader(process.cwd(), {
      "./postgres": store,
      "node:fs": new Proxy({}, { get() { throw new Error("Acesso indevido ao disco em modo PostgreSQL"); } }),
    })("src/lib/db.ts");
    await api.registrarAuditoria({ usuario: { id: "jardel", nome: "Jardel" }, acao: "teste", titulo: "Recebimento parcial", alvo: "Mercado X #12", detalhes: [{ rotulo: "Valor", valor: "R$ 1,00" }] });
    const auditoria = await api.getAuditoria(10);
    assert.equal(auditoria.length, 2);
    assert.equal(auditoria[0].titulo, "Recebimento parcial");
    assert.equal(auditoria[0].alvo, "Mercado X #12");
    assert.equal(auditoria[0].detalhes[0].valor, "R$ 1,00");
    assert.ok(auditoria[0].id && auditoria[0].em);
    await require("./test-categorias.cjs")(api);
    assert.equal((await api.getProdutos()).length, 2);
    const criado = await api.criarProduto({ nome: "Via aplicação", descricao: "Descrição inicial", preco_pack: 12.5, pack_quantidade: 6, categoria_id: "" });
    await api.atualizarProduto(criado.id, { nome: "Atualizado", preco_pack: 15, pack_quantidade: 12 });
    assert.equal((await api.getProduto(criado.id)).preco_pack, 15);
    assert.equal((await api.getProduto(criado.id)).descricao, "Descrição inicial");
    await api.atualizarProduto(criado.id, { nome: "Atualizado", preco_pack: 15, pack_quantidade: 12, descricao: "Nova descrição" });
    assert.equal((await api.getProduto(criado.id)).descricao, "Nova descrição");

    // Ícone do produto: persiste no banco e só aceita os predefinidos.
    const comIcone = await api.criarProduto({ nome: "Com ícone", preco_pack: 10, pack_quantidade: 6, categoria_id: "", imagem_url: "/icons/produtos/lata.jpeg" });
    assert.equal(comIcone.imagem_url, "/icons/produtos/lata.jpeg");
    await api.atualizarProduto(comIcone.id, { nome: "Com ícone", pack_quantidade: 6, imagem_url: "/icons/produtos/caixa.jpeg" });
    assert.equal((await api.getProduto(comIcone.id)).imagem_url, "/icons/produtos/caixa.jpeg");
    const validar = criarLoader(process.cwd(), { "./db": api })("src/lib/validarProduto.ts").validarProduto;
    await assert.rejects(() => validar({ nome: "X", preco_pack: 1, pack_quantidade: 6, categoria_id: "", imagem_url: "https://exemplo.com/x.png" }), /ícone/i);
    assert.equal((await validar({ nome: "X", preco_pack: 1, pack_quantidade: 6, categoria_id: "" })).imagem_url, undefined);
    assert.equal((await validar({ nome: "X", preco_pack: 1, pack_quantidade: 6, categoria_id: "", imagem_url: "/icons/produtos/pote.jpeg" })).imagem_url, "/icons/produtos/pote.jpeg");
    // Nomes antigos de arquivo são normalizados para os novos.
    assert.equal((await validar({ nome: "X", preco_pack: 1, pack_quantidade: 6, categoria_id: "", imagem_url: "/icons/produtos/embalagem.jpeg" })).imagem_url, "/icons/produtos/pacote.jpeg");
    const { imagemDoProduto } = criarLoader(process.cwd())("src/lib/imagensProduto.ts");
    assert.equal(imagemDoProduto({ imagem_url: "/icons/produtos/pacote_garrafa_6.jpeg" }), "/icons/produtos/pacote_garrafas.jpeg");
    assert.equal(imagemDoProduto({}), "/icons/produtos/padrao.png");
    const pedido = await api.createPedido({ itens: [{
      produto_id: criado.id, produto_nome: "Atualizado", modo: "pacote", quantidade: 3, preco_unitario: 15, pack_quantidade: 12,
    }] });
    assert.equal(pedido.numero, 62);
    assert.equal((await api.getPedido(pedido.id)).valor_total, 45);
    assert.equal((await api.getPedidos()).length, 23);
    assert.equal(await api.readData("config.json", null), null);
    await assert.rejects(() => db.transaction(async tx => {
      for (const [query, params] of importQueries([{ colecao: "pedidos", id: "conflito", dados: { numero: 40 } }]))
        await tx.query(query, params);
    }));
    assert.equal(await store.buscar("pedidos", "conflito"), undefined);
    assert.equal(await api.excluirPedido(pedido.id), true);
    assert.equal(await api.excluirPedido(pedido.id), false);
    assert.equal(await api.excluirPedido("inexistente"), false);
    assert.equal(await api.getPedido(pedido.id), undefined);
    assert.equal((await api.getPedidos()).length, 22);
    await Promise.all((await api.getPedidos()).map(p => api.excluirPedido(p.id)));
    await importar(); // Importação não deve ressuscitar registros excluídos.
    assert.equal((await api.getPedidos()).length, 0);
    store = await load();
    const seguinte = await api.createPedido({ itens: [] });
    assert.equal(seguinte.numero, 63);
    assert.equal((await api.getPedidos()).length, 1);
    const venda = { itens: [{ produto_id: criado.id, produto_nome: "Teste de custo", modo: "pacote", quantidade: 3, preco_unitario: 15, pack_quantidade: 12 }] };
    assert.equal((await api.createPedido(venda)).lucro_bruto, null);
    await api.atualizarProduto(criado.id, { nome: "Com custo", preco_pack: 15, pack_quantidade: 12, custo_pack: 10 });
    const comCusto = await api.createPedido(venda);
    assert.equal(comCusto.lucro_bruto, 15);
    assert.equal(comCusto.itens[0].custo_unitario, 10);
    await api.atualizarProduto(criado.id, { nome: "Custo alterado", preco_pack: 15, pack_quantidade: 12, custo_pack: 20 });
    assert.equal((await api.getPedido(comCusto.id)).lucro_bruto, 15);
    assert.equal((await api.createPedido(venda)).lucro_bruto, -15);
    await api.atualizarProduto(criado.id, { nome: "Sem custo", preco_pack: 15, pack_quantidade: 12, custo_pack: 0 });
    assert.equal((await api.createPedido(venda)).lucro_bruto, null);
    assert.equal((await api.getPedido("antigo")), undefined);
    assert.equal(await api.excluirProduto(criado.id), true);
    assert.equal(await api.excluirProduto(criado.id), false);
    assert.equal(await api.excluirProduto("inexistente"), false);
    assert.equal(await api.getProduto(criado.id), undefined);
    assert.ok(!(await api.getProdutos()).some(p => p.id === criado.id));
    assert.equal(await api.atualizarProduto(criado.id, { nome: "Restaurado", preco_pack: 1, pack_quantidade: 1 }), undefined);
    assert.equal((await api.getPedido(comCusto.id)).lucro_bruto, 15);
    await api.excluirProduto(produto.id);
    await importar();
    assert.equal(await api.getProduto(produto.id), undefined);
    assert.equal(comCusto.status_pagamento, "pendente");
    const pagamentos = await Promise.all([api.finalizarPagamento(comCusto.id, "pix"), api.finalizarPagamento(comCusto.id, "cartao")]);
    assert.equal(pagamentos.filter(Boolean).length, 1);
    assert.equal((await api.getPedido(comCusto.id)).status_pagamento, "finalizado");
    assert.equal((await api.getPedido(comCusto.id)).lucro_bruto, 15);
    assert.equal(await api.finalizarPagamento("inexistente", "dinheiro"), undefined);
    await assert.rejects(() => api.finalizarPagamento(comCusto.id, "boleto"));
    assert.equal(await api.finalizarPagamento(pedido.id, "dinheiro"), undefined); // Excluído.
    const dinheiro = await api.createPedido({ itens: [] });
    assert.equal((await api.finalizarPagamento(dinheiro.id, "dinheiro")).forma_pagamento, "dinheiro");
    await require("./test-edicao.cjs")(api);
    await require("./test-descontos.cjs")(api);
    // A condição SQL também protege requisições de instâncias distintas.
    const protegido = await api.createPedido({ itens: [] });
    const disputas = await Promise.all([
      store.editarPedido(protegido.id, { revisao: 1 }, 0),
      store.editarPedido(protegido.id, { revisao: 1 }, 0),
    ]);
    assert.equal(disputas.filter(Boolean).length, 1);
    const pago = await api.finalizarPagamento(protegido.id, "pix", 1);
    assert.equal(await store.editarPedido(protegido.id, { revisao: 3 }, pago.revisao), undefined);
    assert.equal(await store.excluirPedido(protegido.id), false);
    const chaveLogin = "auth-tentativas:teste";
    const tentativasLogin = await Promise.all(Array.from({ length: 12 }, () => store.registrarTentativaLogin(chaveLogin, 1000, 900000, 10)));
    assert.equal(tentativasLogin.filter(t => t.permitido).length, 10);
    assert.equal((await store.registrarTentativaLogin(chaveLogin, 902000, 900000, 10)).permitido, true);
    await store.limparTentativasLogin(chaveLogin);
    assert.equal(await store.buscar("config", chaveLogin), undefined);
    const snapshotBanco = await api.lerBancoCompleto();
    assert.equal(snapshotBanco.origem, "postgres");
    assert.ok(Number.isFinite(Date.parse(snapshotBanco.gerado_em)));
    assert.ok(snapshotBanco.registros.some(r => r.colecao === "pedidos" && r.dados.excluido_em));
    assert.ok(snapshotBanco.registros.some(r => r.colecao === "produtos" && r.dados.excluido_em));
    assert.equal(snapshotBanco.registros.length, (await db.query("SELECT COUNT(*)::integer AS n FROM oca_registros")).rows[0].n);
    assert.ok(snapshotBanco.contadores.some(c => c.id === "pedidos" && typeof c.valor === "string"));
    // Otimizações SQL: pedidos abertos exclui finalizados/excluídos e auditoria respeita limite/filtros/paginação.
    const abertosPg = await store.listarPedidosAbertos();
    assert.ok(abertosPg.every(p => p.status_pagamento !== "finalizado" && !p.excluido_em));
    assert.equal((await store.listarAuditoria(1)).length, 1);
    await api.registrarAuditoria({ usuario: { id: "jairo", nome: "Jairo" }, acao: "pagamento.parcial", titulo: "Recebimento parcial", alvo: "Mercado Central #99", detalhes: [{ rotulo: "Valor", valor: "R$ 50,00" }] });
    const consultaPg = await api.consultarAuditoria({ usuarioId: "jardel", porPagina: 1, pagina: 1 });
    assert.ok(consultaPg.total >= 1);
    assert.equal(consultaPg.eventos.length, 1);
    assert.equal(consultaPg.eventos[0].usuario.id, "jardel");
    assert.ok(consultaPg.porUsuario.jardel >= 1 && consultaPg.porUsuario.jairo >= 1);
    const consultaPgPagamentos = await api.consultarAuditoria({ categoria: "pagamentos" });
    assert.equal(consultaPgPagamentos.total, 1);
    assert.equal(consultaPgPagamentos.eventos[0].acao, "pagamento.parcial");
    const consultaPgBusca = await api.consultarAuditoria({ busca: "mercado central" });
    assert.equal(consultaPgBusca.total, 1);
    assert.equal(consultaPgBusca.eventos[0].usuario.id, "jairo");
    // Configuração de Pool: rede interna Coolify sem SSL; Neon / sslmode=require com SSL.
    assert.equal(store.montarConfigPool("postgres://postgres:senha@oca-database:5432/postgres").ssl, undefined);
    assert.deepEqual(store.montarConfigPool("postgres://user:pass@ep-x.neon.tech/neondb?sslmode=require").ssl, { rejectUnauthorized: false });
    assert.equal(store.montarConfigPool("postgres://user:pass@1.2.3.4:5432/oca?sslmode=disable").ssl, undefined);
    const vercel = process.env.VERCEL;
    try {
      delete process.env.DATABASE_URL; process.env.VERCEL = "1";
      assert.throws(() => store.usarPostgres(), /DATABASE_URL/);
    } finally { if (vercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = vercel; }
    console.log("OK: importação, edição, concorrência, exclusão, sequência após excluir todos, nova instância, pool pg e configuração Vercel.");
  } finally {
    await db.close();
    if (previous === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = previous;
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
