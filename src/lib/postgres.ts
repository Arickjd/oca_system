import { Pool, type PoolConfig, type QueryResultRow } from "pg";
import type { Pedido } from "./types";
import type { SnapshotBanco } from "./snapshotBanco";
import type { MovimentoEstoque } from "./estoque";
import {
  definicaoCategoriaAuditoria,
  filtrarAuditoriaLocal,
  limitesIsoDoPeriodo,
  type CategoriaAuditoria,
  type EventoAuditoria,
  type FiltroAuditoria,
  type ResultadoAuditoria,
} from "./auditoria";

export function usarPostgres() {
  if (process.env.DATABASE_URL) return true;
  if (process.env.VERCEL) {
    throw new Error("Configure DATABASE_URL na Vercel e execute npm run db:migrate antes de usar o sistema.");
  }
  return false;
}

const globalPool = globalThis as typeof globalThis & {
  __ocaPgPool?: { url: string; pool: Pool };
};

export function montarConfigPool(connectionString: string): PoolConfig {
  const envSsl = process.env.DATABASE_SSL?.trim().toLowerCase();
  let usarSsl = false;
  let urlLimpa = connectionString;

  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    const hostExternoSsl = /(neon\.tech|supabase\.co|amazonaws\.com|render\.com)$/i.test(parsed.hostname);

    if (envSsl === "false" || envSsl === "0" || sslMode === "disable") {
      usarSsl = false;
    } else if (envSsl === "true" || envSsl === "1" || hostExternoSsl || (sslMode && sslMode !== "disable")) {
      usarSsl = true;
    }

    if (usarSsl && sslMode && process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "true") {
      // Remove sslmode da string para o objeto `ssl` abaixo controlar certificados autoassinados (Coolify/proxies).
      parsed.searchParams.delete("sslmode");
      urlLimpa = parsed.toString();
    }
  } catch {
    usarSsl = envSsl === "true" || envSsl === "1";
  }

  return {
    connectionString: urlLimpa,
    max: Math.max(1, Number(process.env.DATABASE_POOL_MAX) || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ...(usarSsl
      ? { ssl: { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true" } }
      : {}),
  };
}

function obterPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada.");
  if (globalPool.__ocaPgPool && globalPool.__ocaPgPool.url === url) {
    return globalPool.__ocaPgPool.pool;
  }
  const pool = new Pool(montarConfigPool(url));
  globalPool.__ocaPgPool = { url, pool };
  return pool;
}

async function queryRows<T extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<T[]> {
  const result = await obterPool().query<T>(text, params);
  return result.rows;
}

// A coleção config já existe; as tentativas usam IDs próprios, sem afetar a configuração principal.
export async function registrarTentativaLogin(chave: string, agora: number, janela: number, limite: number) {
  const rows = await queryRows(`
    INSERT INTO oca_registros (colecao, id, dados)
    VALUES ('config', $1, jsonb_build_object('quantidade', 1, 'ate', $2::bigint + $3::bigint))
    ON CONFLICT (colecao, id) DO UPDATE SET dados = CASE
      WHEN (oca_registros.dados->>'ate')::bigint <= $2::bigint
        THEN jsonb_build_object('quantidade', 1, 'ate', $2::bigint + $3::bigint)
      ELSE jsonb_build_object('quantidade', (oca_registros.dados->>'quantidade')::integer + 1, 'ate', (oca_registros.dados->>'ate')::bigint)
    END RETURNING dados
  `, [chave, agora, janela]);
  const dados = rows[0].dados as { quantidade: number; ate: number };
  return { permitido: dados.quantidade <= limite, espera: Math.max(1, Math.ceil((dados.ate - agora) / 1000)), chave };
}

export async function limparTentativasLogin(chave: string) {
  await queryRows("DELETE FROM oca_registros WHERE colecao = 'config' AND id = $1 AND id LIKE 'auth-tentativas:%'", [chave]);
}

export async function listar<T>(colecao: string): Promise<T[]> {
  const rows = await queryRows("SELECT dados FROM oca_registros WHERE colecao = $1", [colecao]);
  return rows.map(row => row.dados as T);
}

// Filtra exclusões lógicas no próprio SQL para evitar tráfego desnecessário.
export async function listarAtivos<T>(colecao: string): Promise<T[]> {
  const rows = await queryRows(
    "SELECT dados FROM oca_registros WHERE colecao = $1 AND dados->>'excluido_em' IS NULL",
    [colecao],
  );
  return rows.map(row => row.dados as T);
}

// Carrega apenas orçamentos em aberto e parciais (usado no cabeçalho em todas as telas).
export async function listarPedidosAbertos(): Promise<Pedido[]> {
  const rows = await queryRows(`
    SELECT dados FROM oca_registros
    WHERE colecao = 'pedidos'
      AND dados->>'excluido_em' IS NULL
      AND dados->>'status_pagamento' IS DISTINCT FROM 'finalizado'
  `, []);
  return rows.map(row => row.dados as Pedido);
}

// Aplica ordenação e limite direto no SQL para nunca baixar todo o histórico de auditoria.
export async function listarAuditoria(limite = 100): Promise<EventoAuditoria[]> {
  const max = Math.max(1, Math.trunc(limite));
  const rows = await queryRows(`
    SELECT dados FROM oca_registros
    WHERE colecao = 'auditoria'
    ORDER BY dados->>'em' DESC, id DESC
    LIMIT $1
  `, [max]);
  return rows.map(row => row.dados as EventoAuditoria);
}

function condicaoCategoriaAuditoriaSql(categoria: CategoriaAuditoria, params: unknown[]): string | null {
  const def = definicaoCategoriaAuditoria(categoria);
  if (def.prefixo) {
    params.push(`${def.prefixo}%`);
    return `dados->>'acao' LIKE $${params.length}`;
  }
  if (def.acoes?.length) {
    const placeholders = def.acoes.map(acao => {
      params.push(acao);
      return `$${params.length}`;
    });
    return `dados->>'acao' IN (${placeholders.join(", ")})`;
  }
  return null;
}

// Consulta paginada e filtrada para a página completa de atividades (apenas admin).
export async function consultarAuditoria(filtro: FiltroAuditoria = {}): Promise<ResultadoAuditoria> {
  const porPagina = Math.min(100, Math.max(1, Math.trunc(filtro.porPagina ?? 50)));
  const paginaPedida = Math.max(1, Math.trunc(filtro.pagina ?? 1));
  const whereBase: string[] = ["colecao = 'auditoria'"];
  const params: unknown[] = [];

  if (filtro.categoria) {
    const cond = condicaoCategoriaAuditoriaSql(filtro.categoria, params);
    if (cond) whereBase.push(cond);
  }
  if (filtro.inicio && filtro.fim) {
    const { inicioIso, fimExclusivoIso } = limitesIsoDoPeriodo(filtro.inicio, filtro.fim);
    params.push(inicioIso, fimExclusivoIso);
    whereBase.push(`dados->>'em' >= $${params.length - 1} AND dados->>'em' < $${params.length}`);
  }

  const sqlBase = whereBase.join(" AND ");
  const busca = filtro.busca?.trim() ?? "";

  // Busca tolerante a acentos aplica o mesmo motor do restante do app no subconjunto já filtrado no SQL.
  if (busca) {
    const rows = await queryRows(`
      SELECT dados FROM oca_registros
      WHERE ${sqlBase}
      ORDER BY dados->>'em' DESC, id DESC
    `, params);
    return filtrarAuditoriaLocal(rows.map(row => row.dados as EventoAuditoria), { ...filtro, porPagina, pagina: paginaPedida });
  }

  const contagemRows = await queryRows(`
    SELECT dados->'usuario'->>'id' AS uid, COUNT(*)::integer AS total
    FROM oca_registros
    WHERE ${sqlBase}
    GROUP BY dados->'usuario'->>'id'
  `, params);

  const porUsuario: Record<string, number> = {};
  let totalGeral = 0;
  for (const row of contagemRows) {
    const uid = typeof row.uid === "string" ? row.uid : "";
    const qtd = Number(row.total ?? 0);
    if (uid) porUsuario[uid] = qtd;
    totalGeral += qtd;
  }

  const usuarioId = filtro.usuarioId?.trim() || undefined;
  const total = usuarioId ? (porUsuario[usuarioId] ?? 0) : totalGeral;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const pagina = Math.min(paginaPedida, totalPaginas);
  const offset = (pagina - 1) * porPagina;

  const wherePagina = [...whereBase];
  const paramsPagina = [...params];
  if (usuarioId) {
    paramsPagina.push(usuarioId);
    wherePagina.push(`dados->'usuario'->>'id' = $${paramsPagina.length}`);
  }
  paramsPagina.push(porPagina, offset);

  const rows = await queryRows(`
    SELECT dados FROM oca_registros
    WHERE ${wherePagina.join(" AND ")}
    ORDER BY dados->>'em' DESC, id DESC
    LIMIT $${paramsPagina.length - 1} OFFSET $${paramsPagina.length}
  `, paramsPagina);

  return {
    eventos: rows.map(row => row.dados as EventoAuditoria),
    total,
    totalGeral,
    porUsuario,
    pagina,
    porPagina,
    totalPaginas,
  };
}

/* ------------------------------- Estoque ------------------------------- */

// Ledger filtrado/paginado no SQL: o histórico cresce sem limite e nunca é
// carregado inteiro para a memória da função (padrão listar() não serve aqui).
export async function listarMovimentosEstoque(filtro: { produtoId?: string; limite?: number; antes?: string }): Promise<MovimentoEstoque[]> {
  const limite = Math.min(200, Math.max(1, Math.trunc(filtro.limite ?? 50)));
  const rows = await queryRows(`
    SELECT dados FROM oca_registros
    WHERE colecao = 'estoque_movimentos'
      AND ($1::text IS NULL OR dados->>'produto_id' = $1)
      AND ($2::text IS NULL OR dados->>'em' < $2)
    ORDER BY dados->>'em' DESC, id DESC
    LIMIT $3
  `, [filtro.produtoId ?? null, filtro.antes ?? null, limite]);
  return rows.map(row => row.dados as MovimentoEstoque);
}

// Saldos atuais lidos numa única instrução (sem dados de catálogo extensos).
export async function saldosEstoque(): Promise<Map<string, number>> {
  const rows = await queryRows(`
    SELECT id, (dados->>'estoque_atual')::numeric AS saldo FROM oca_registros
    WHERE colecao = 'produtos' AND dados->>'estoque_atual' IS NOT NULL AND dados->>'excluido_em' IS NULL
  `, []);
  return new Map(rows.map(row => [row.id as string, Number(row.saldo)]));
}

// Baixa/estorno em lote: uma instrução trava os produtos envolvidos (FOR UPDATE),
// confere os saldos esperados e grava saldos + movimentos atomicamente. Se outra
// instância mexeu no saldo entre a leitura e a escrita, nada é gravado (retry no chamador).
export async function aplicarMovimentosEstoque(
  movimentos: MovimentoEstoque[],
  esperados: Map<string, number>,
): Promise<boolean> {
  if (!movimentos.length) return true;
  const ids = [...esperados.keys()];
  const esperadoJson = Object.fromEntries(esperados);
  const novoJson = Object.fromEntries(ids.map(id => {
    const ultimo = [...movimentos].reverse().find(m => m.produto_id === id)!;
    return [id, ultimo.saldo_apos];
  }));
  const rows = await queryRows(`
    WITH alvo AS (
      SELECT id, dados FROM oca_registros
      WHERE colecao = 'produtos' AND id = ANY($1::text[]) AND dados->>'excluido_em' IS NULL
      FOR UPDATE
    ), conferencia AS (
      SELECT COUNT(*) AS faltando FROM jsonb_each_text($2::jsonb) esperado(id, valor)
      WHERE NOT EXISTS (SELECT 1 FROM alvo WHERE alvo.id = esperado.id AND (alvo.dados->>'estoque_atual')::numeric = esperado.valor::numeric)
    ), atualizados AS (
      UPDATE oca_registros p SET dados = jsonb_set(p.dados, '{estoque_atual}', to_jsonb((($3::jsonb)->>p.id)::numeric))
      FROM alvo WHERE p.colecao = 'produtos' AND p.id = alvo.id AND (SELECT faltando FROM conferencia) = 0
      RETURNING p.id
    ), inseridos AS (
      INSERT INTO oca_registros (colecao, id, dados)
      SELECT 'estoque_movimentos', m->>'id', m FROM jsonb_array_elements($4::jsonb) m
      WHERE (SELECT faltando FROM conferencia) = 0
      RETURNING id
    )
    SELECT (SELECT COUNT(*) FROM atualizados)::integer AS produtos, (SELECT COUNT(*) FROM inseridos)::integer AS movimentos
  `, [ids, JSON.stringify(esperadoJson), JSON.stringify(novoJson), JSON.stringify(movimentos)]);
  return rows[0].produtos === ids.length && rows[0].movimentos === movimentos.length;
}

// Movimento manual (entrada/ajuste/perda) de um único produto, atômico.
export async function aplicarMovimentoManual(movimento: MovimentoEstoque, esperado: number | null): Promise<boolean> {
  const rows = await queryRows(`
    WITH alvo AS (
      SELECT id, dados FROM oca_registros
      WHERE colecao = 'produtos' AND id = $1 AND dados->>'excluido_em' IS NULL
        AND (($2::numeric IS NULL AND dados->>'estoque_atual' IS NULL)
          OR (dados->>'estoque_atual')::numeric = $2::numeric)
      FOR UPDATE
    ), atualizado AS (
      UPDATE oca_registros p SET dados = jsonb_set(p.dados, '{estoque_atual}', to_jsonb($3::numeric))
      FROM alvo WHERE p.colecao = 'produtos' AND p.id = alvo.id RETURNING p.id
    ), inserido AS (
      INSERT INTO oca_registros (colecao, id, dados)
      SELECT 'estoque_movimentos', $4, $5::jsonb WHERE EXISTS (SELECT 1 FROM atualizado)
      RETURNING id
    )
    SELECT EXISTS (SELECT 1 FROM inserido) AS ok
  `, [movimento.produto_id, esperado, movimento.saldo_apos, movimento.id, JSON.stringify(movimento)]);
  return rows[0].ok === true;
}

// Soma do ledger por produto, para reconciliação saldo × histórico.
export async function somaLedgerEstoque(): Promise<Map<string, number>> {
  const rows = await queryRows(`
    SELECT dados->>'produto_id' AS produto_id, SUM((dados->>'quantidade')::numeric) AS soma
    FROM oca_registros WHERE colecao = 'estoque_movimentos' GROUP BY 1
  `, []);
  return new Map(rows.map(row => [row.produto_id as string, Number(row.soma)]));
}

export async function lerBancoCompleto(): Promise<SnapshotBanco> {
  // Uma única instrução lê as duas tabelas na mesma visão consistente do banco.
  const rows = await queryRows(`SELECT jsonb_build_object(
    'registros', (SELECT COALESCE(jsonb_agg(jsonb_build_object('colecao', colecao, 'id', id, 'dados', dados) ORDER BY colecao, id), '[]'::jsonb) FROM oca_registros),
    'contadores', (SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'valor', valor::text) ORDER BY id), '[]'::jsonb) FROM oca_contadores),
    'gerado_em', CURRENT_TIMESTAMP, 'origem', 'postgres'
  ) AS snapshot`, []);
  return rows[0].snapshot as SnapshotBanco;
}

export async function buscar<T>(colecao: string, id: string): Promise<T | undefined> {
  const rows = await queryRows("SELECT dados FROM oca_registros WHERE colecao = $1 AND id = $2", [colecao, id]);
  return rows[0]?.dados as T | undefined;
}

export async function inserir<T extends { id: string }>(colecao: string, dados: T): Promise<T> {
  const rows = await queryRows("INSERT INTO oca_registros (colecao, id, dados) VALUES ($1, $2, $3::jsonb) RETURNING dados",
    [colecao, dados.id, JSON.stringify(dados)]);
  return rows[0].dados as T;
}

export async function atualizar<T>(colecao: string, id: string, patch: object): Promise<T | undefined> {
  const rows = await queryRows("UPDATE oca_registros SET dados = dados || $3::jsonb WHERE colecao = $1 AND id = $2 AND dados->>'excluido_em' IS NULL RETURNING dados",
    [colecao, id, JSON.stringify(patch)]);
  return rows[0]?.dados as T | undefined;
}

export async function excluirProduto(id: string): Promise<boolean> {
  const produto = await atualizar<ProdutoExcluido>("produtos", id, { ativo: false, excluido_em: new Date().toISOString() });
  return !!produto;
}

export async function finalizarPagamento(id: string, patch: object, revisao?: number): Promise<Pedido | undefined> {
  const rows = await queryRows(`
    UPDATE oca_registros SET dados = dados || $2::jsonb || jsonb_build_object('revisao', COALESCE((dados->>'revisao')::integer, 0) + 1)
    WHERE colecao = 'pedidos' AND id = $1
      AND dados->>'excluido_em' IS NULL
      AND dados->>'status_pagamento' IS DISTINCT FROM 'finalizado'
      AND ($3::integer IS NULL OR COALESCE((dados->>'revisao')::integer, 0) = $3)
    RETURNING dados
  `, [id, JSON.stringify(patch), revisao ?? null]);
  return rows[0]?.dados as Pedido | undefined;
}

type ProdutoExcluido = { id: string; excluido_em: string };

// Move todos os produtos de uma categoria para outra (usado ao excluir a categoria).
export async function moverProdutosParaCategoria(de: string, para: string) {
  await queryRows(
    "UPDATE oca_registros SET dados = jsonb_set(dados, '{categoria_id}', to_jsonb($2::text)) WHERE colecao = 'produtos' AND dados->>'categoria_id' = $1",
    [de, para]);
}

export async function remover(colecao: string, id: string) {
  await queryRows("DELETE FROM oca_registros WHERE colecao = $1 AND id = $2", [colecao, id]);
}

export async function editarPedido(id: string, patch: object, revisao: number, permitirVenda = false): Promise<Pedido | undefined> {
  const rows = await queryRows(`
    UPDATE oca_registros SET dados = dados || $2::jsonb
    WHERE colecao = 'pedidos' AND id = $1 AND dados->>'excluido_em' IS NULL
      AND ($4::boolean OR dados->>'status_pagamento' IS DISTINCT FROM 'finalizado')
      AND COALESCE((dados->>'revisao')::integer, 0) = $3
    RETURNING dados
  `, [id, JSON.stringify(patch), revisao, permitirVenda]);
  return rows[0]?.dados as Pedido | undefined;
}

// Exclusão lógica sem alterar o contador de orçamentos.
export async function excluirPedido(id: string, permitirVenda = false): Promise<boolean> {
  const rows = await queryRows(`
    UPDATE oca_registros SET dados = dados || jsonb_build_object('excluido_em', $2::text)
    WHERE colecao = 'pedidos' AND id = $1 AND dados->>'excluido_em' IS NULL
      AND ($3::boolean OR dados->>'status_pagamento' IS DISTINCT FROM 'finalizado')
    RETURNING id
  `, [id, new Date().toISOString(), permitirVenda]);
  return rows.length > 0;
}

// O contador e o orçamento são gravados atomicamente, mesmo entre várias instâncias.
export async function inserirPedido(dados: Pedido): Promise<Pedido> {
  const rows = await queryRows(`
    WITH proximo AS (
      INSERT INTO oca_contadores (id, valor) VALUES ('pedidos', 1)
      ON CONFLICT (id) DO UPDATE SET valor = oca_contadores.valor + 1
      RETURNING valor
    )
    INSERT INTO oca_registros (colecao, id, dados)
    SELECT 'pedidos', $1, $2::jsonb || jsonb_build_object('numero', valor) FROM proximo
    RETURNING dados
  `, [dados.id, JSON.stringify(dados)]);
  return rows[0].dados as Pedido;
}
