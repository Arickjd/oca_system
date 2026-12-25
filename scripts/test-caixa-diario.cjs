const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

function load(file) {
  const filename = path.resolve(file);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = module.paths;
  mod.require = name =>
    name.endsWith(".css")
      ? new Proxy({}, { get: (_, key) => (key === "__esModule" ? false : String(key)) })
      : name.startsWith("@/")
        ? load(path.resolve("src", name.slice(2)) + ".ts")
        : name.startsWith(".")
          ? load(path.resolve(path.dirname(filename), name + ".ts"))
          : require(name);
  mod._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText,
    filename,
  );
  return mod.exports;
}

const { resumoCaixaDiario } = load("src/lib/caixaDiario.ts");
const { gerarCaixaDiarioPdf } = load("src/lib/caixaDiarioPdf.ts");
const { CaixaDiarioCupom } = load("src/components/CaixaDiarioCupom.tsx");

const usuario = { id: "jairo", nome: "Jairo" };
const dia = "2026-12-24";

const pedidos = [
  // 1. Venda integral paga hoje (24/12 BRT) por Jairo em dinheiro, com desconto e lucro (lucro nunca pode vazar).
  {
    id: "p1",
    numero: 101,
    cliente_nome: "Mercado Sol",
    telefone: "",
    observacao: "",
    criado_por: usuario,
    finalizado_por: usuario,
    created_at: "2026-12-24T13:00:00Z",
    pago_em: "2026-12-24T14:30:00Z",
    status: "concluido",
    status_pagamento: "finalizado",
    forma_pagamento: "dinheiro",
    valor_total: 150,
    lucro_bruto: 9999.99,
    itens: [{ id: "i1", produto_id: "pr1", produto_nome: "Item", modo: "pacote", quantidade: 1, preco_original: 170, desconto_unitario: 20, preco_unitario: 150, custo_unitario: 8888.88, subtotal: 150 }],
  },
  // 2. Orçamento de ontem quitado hoje por Jairo: só a parcela de hoje (R$ 60 via Pix) entra no caixa de hoje.
  {
    id: "p2",
    numero: 95,
    cliente_nome: "Bar do Zé",
    telefone: "",
    observacao: "",
    criado_por: { id: "gisele", nome: "Gisele" },
    finalizado_por: usuario,
    created_at: "2026-12-23T18:00:00Z",
    pago_em: "2026-12-24T16:00:00Z",
    status: "concluido",
    status_pagamento: "finalizado",
    forma_pagamento: "pix",
    valor_total: 100,
    pagamentos: [
      { id: "pg1", valor: 40, forma_pagamento: "dinheiro", pago_em: "2026-12-23T19:00:00Z", registrado_por: { id: "gisele", nome: "Gisele" } },
      { id: "pg2", valor: 60, forma_pagamento: "pix", pago_em: "2026-12-24T16:00:00Z", registrado_por: usuario },
    ],
    itens: [],
  },
  // 3. Recebimento parcial hoje (24/12 às 22h BRT = 25/12 01:00 UTC) por Jairo em cartão.
  {
    id: "p3",
    numero: 102,
    cliente_nome: "Padaria Nova",
    telefone: "",
    observacao: "",
    criado_por: usuario,
    created_at: "2026-12-25T00:30:00Z",
    status: "novo",
    status_pagamento: "parcial",
    valor_total: 200,
    pagamentos: [
      { id: "pg3", valor: 80.5, forma_pagamento: "cartao", pago_em: "2026-12-25T01:00:00Z", registrado_por: usuario },
    ],
    itens: [],
  },
  // 4. Venda de OUTRO usuário hoje -> não entra no caixa de Jairo.
  {
    id: "p4",
    numero: 103,
    cliente_nome: "Outro Cliente",
    telefone: "",
    observacao: "",
    criado_por: { id: "gisele", nome: "Gisele" },
    finalizado_por: { id: "gisele", nome: "Gisele" },
    created_at: "2026-12-24T15:00:00Z",
    pago_em: "2026-12-24T15:05:00Z",
    status: "concluido",
    status_pagamento: "finalizado",
    forma_pagamento: "pix",
    valor_total: 500,
    itens: [],
  },
  // 5. Venda excluída de Jairo hoje -> não entra.
  {
    id: "p5",
    numero: 104,
    cliente_nome: "Cancelado",
    telefone: "",
    observacao: "",
    criado_por: usuario,
    finalizado_por: usuario,
    created_at: "2026-12-24T12:00:00Z",
    pago_em: "2026-12-24T12:05:00Z",
    excluido_em: "2026-12-24T12:10:00Z",
    status: "concluido",
    status_pagamento: "finalizado",
    forma_pagamento: "dinheiro",
    valor_total: 999,
    itens: [],
  },
  // 6. Orçamento pendente criado por Jairo hoje -> não entra no total recebido, mas aparece em abertos hoje.
  {
    id: "p6",
    numero: 105,
    cliente_nome: "Pendente",
    telefone: "",
    observacao: "",
    criado_por: usuario,
    created_at: "2026-12-24T17:00:00Z",
    status: "novo",
    status_pagamento: "pendente",
    valor_total: 120,
    itens: [],
  },
];

const resumo = resumoCaixaDiario(pedidos, usuario, dia);
assert.equal(resumo.dia, dia);
assert.equal(resumo.usuario.nome, "Jairo");
assert.equal(resumo.totalRecebido, 290.5);
assert.equal(resumo.quantidadeRecebimentos, 3);
assert.equal(resumo.quantidadeVendas, 1);
assert.equal(resumo.quantidadeParciais, 1);
assert.equal(resumo.quantidadeQuitacoes, 1);
assert.equal(resumo.descontosConcedidos, 20);
assert.deepEqual(
  resumo.porForma.map(f => [f.forma, f.quantidade, f.total]),
  [
    ["dinheiro", 1, 150],
    ["pix", 1, 60],
    ["cartao", 1, 80.5],
  ],
);
assert.deepEqual(resumo.lancamentos.map(l => l.numero), [101, 95, 102], "ordem cronológica");
// P3 (falta 119,50) + P6 (falta 120,00) = 239,50
assert.deepEqual(resumo.orcamentosAbertosHoje, { quantidade: 2, valorRestante: 239.5 });

const config = { distribuidora_nome: "OCA Distribuidora", distribuidora_contato: "", whatsapp: "", endereco: "Rua Teste, 10", pack_padrao: 6 };
const html = renderToStaticMarkup(React.createElement(CaixaDiarioCupom, { resumo, config, emitidoEm: "2026-12-25T01:30:00Z" }));
for (const texto of ["RESUMO DIÁRIO DE CAIXA", "24/12/2026", "Jairo", "Dinheiro (1)", "Pix (1)", "Cartão (1)", "290,50", "Mercado Sol", "Bar do Zé", "Padaria Nova", "Conferência: Jairo"]) {
  assert.ok(html.includes(texto), `faltou no cupom HTML: ${texto}`);
}
for (const proibido of ["9999", "8888", "lucro", "Outro Cliente", "Cancelado"]) {
  assert.ok(!html.toLowerCase().includes(proibido.toLowerCase()), `não deveria aparecer no cupom: ${proibido}`);
}

const pdf = gerarCaixaDiarioPdf(resumo, config, null, "2026-12-25T01:30:00Z");
assert.ok(pdf instanceof Uint8Array && pdf.length > 500, "PDF gerado com conteúdo");
assert.equal(Buffer.from(pdf.slice(0, 5)).toString("ascii"), "%PDF-", "cabeçalho PDF válido");

console.log("OK: caixa diário por usuário, fuso de Brasília, parciais/quitações, cupom HTML 80mm e PDF validados.");
