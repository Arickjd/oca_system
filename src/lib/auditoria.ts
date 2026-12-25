import { textoCombina } from "./busca";
import { resolverPeriodo, type Periodo } from "./periodoOrcamentos";

// Evento do log de auditoria: quem fez, quando, o que e os detalhes exibidos ao expandir.
export interface DetalheAuditoria {
  rotulo: string;
  valor: string;
}

export interface EventoAuditoria {
  id: string;
  em: string; // ISO 8601
  usuario: { id: string; nome: string };
  acao: string; // chave estável, ex.: "pagamento.parcial"
  titulo: string; // operação legível, ex.: "Recebimento parcial"
  alvo: string; // objeto da ação, ex.: "Cliente X · Orçamento #12"
  resumo?: string;
  detalhes: DetalheAuditoria[];
}

export type CategoriaAuditoria =
  | "pedidos"
  | "pagamentos"
  | "clientes"
  | "produtos"
  | "estoque"
  | "exclusoes";

export interface DefinicaoCategoriaAuditoria {
  id: CategoriaAuditoria;
  rotulo: string;
  acoes?: readonly string[];
  prefixo?: string;
}

export const CATEGORIAS_AUDITORIA: readonly DefinicaoCategoriaAuditoria[] = [
  { id: "pedidos", rotulo: "Orçamentos e vendas", acoes: ["pedido.criado", "pedido.editado", "pedido.excluido", "venda.excluida"] },
  { id: "pagamentos", rotulo: "Pagamentos", acoes: ["pagamento.parcial", "pagamento.total", "pagamento.quitacao"] },
  { id: "clientes", rotulo: "Clientes", acoes: ["cliente.criado", "cliente.editado"] },
  { id: "produtos", rotulo: "Produtos e categorias", acoes: ["produto.criado", "produto.editado", "produto.atualizado", "produto.excluido", "categoria.criada", "categoria.excluida"] },
  { id: "estoque", rotulo: "Estoque", prefixo: "estoque." },
  { id: "exclusoes", rotulo: "Exclusões", acoes: ["pedido.excluido", "venda.excluida", "produto.excluido", "categoria.excluida"] },
] as const;

const CATEGORIA_POR_ID = new Map<string, DefinicaoCategoriaAuditoria>(
  CATEGORIAS_AUDITORIA.map(cat => [cat.id, cat]),
);

export function ehCategoriaAuditoriaValida(valor: unknown): valor is CategoriaAuditoria {
  return typeof valor === "string" && CATEGORIA_POR_ID.has(valor);
}

export function definicaoCategoriaAuditoria(categoria: CategoriaAuditoria): DefinicaoCategoriaAuditoria {
  return CATEGORIA_POR_ID.get(categoria)!;
}

export function eventoDaCategoria(acao: string, categoria: CategoriaAuditoria): boolean {
  const def = CATEGORIA_POR_ID.get(categoria);
  if (!def) return false;
  if (def.prefixo) return acao.startsWith(def.prefixo);
  return def.acoes ? def.acoes.includes(acao) : false;
}

export function estiloAcaoAuditoria(acao: string): { rotulo: string; classe: string } {
  if (acao.endsWith(".excluido") || acao.endsWith(".excluida") || acao === "estoque.falha") {
    return { rotulo: acao === "estoque.falha" ? "Alerta" : "Exclusão", classe: "bg-red-50 text-red-700 border-red-200" };
  }
  if (acao.startsWith("pagamento.")) {
    return { rotulo: "Pagamento", classe: "bg-emerald-50 text-emerald-800 border-emerald-200" };
  }
  if (acao.startsWith("pedido.")) {
    return { rotulo: "Orçamento", classe: "bg-amber-50 text-amber-900 border-amber-200" };
  }
  if (acao.startsWith("cliente.")) {
    return { rotulo: "Cliente", classe: "bg-sky-50 text-sky-800 border-sky-200" };
  }
  if (acao.startsWith("estoque.")) {
    return { rotulo: "Estoque", classe: "bg-violet-50 text-violet-800 border-violet-200" };
  }
  return { rotulo: "Catálogo", classe: "bg-slate-100 text-slate-700 border-slate-200" };
}

export type PeriodoAuditoria =
  | { tipo: "todos"; inicio?: undefined; fim?: undefined }
  | Periodo;

export function resolverPeriodoAuditoria(
  params: { periodo?: string; inicio?: string; fim?: string },
  agora = new Date(),
): PeriodoAuditoria {
  if (!params.periodo || params.periodo === "todos") return { tipo: "todos" };
  return resolverPeriodo(params, agora);
}

// Converte intervalo YYYY-MM-DD no fuso de Brasília (-03:00) para limites ISO UTC comparáveis lexicograficamente.
export function limitesIsoDoPeriodo(inicio: string, fim: string): { inicioIso: string; fimExclusivoIso: string } {
  const inicioIso = new Date(`${inicio}T00:00:00-03:00`).toISOString();
  const proximo = new Date(`${fim}T12:00:00Z`);
  proximo.setUTCDate(proximo.getUTCDate() + 1);
  const fimExclusivoIso = new Date(`${proximo.toISOString().slice(0, 10)}T00:00:00-03:00`).toISOString();
  return { inicioIso, fimExclusivoIso };
}

export interface FiltroAuditoria {
  usuarioId?: string;
  categoria?: CategoriaAuditoria;
  inicio?: string;
  fim?: string;
  busca?: string;
  pagina?: number;
  porPagina?: number;
}

export interface ResultadoAuditoria {
  eventos: EventoAuditoria[];
  total: number;
  totalGeral: number;
  porUsuario: Record<string, number>;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}

export function eventoCombinaBusca(evento: EventoAuditoria, busca: string): boolean {
  const termo = busca.trim();
  if (!termo) return true;
  const detalhes = (evento.detalhes ?? []).map(d => `${d.rotulo} ${d.valor}`).join(" ");
  const texto = `${evento.titulo ?? ""} ${evento.alvo ?? ""} ${evento.resumo ?? ""} ${evento.usuario?.nome ?? ""} ${detalhes}`;
  return textoCombina(texto, termo);
}

// Filtra, contabiliza por usuário (antes do filtro de usuário) e pagina eventos em memória.
export function filtrarAuditoriaLocal(
  todos: EventoAuditoria[],
  filtro: FiltroAuditoria = {},
): ResultadoAuditoria {
  const porPagina = Math.min(100, Math.max(1, Math.trunc(filtro.porPagina ?? 50)));
  const paginaPedida = Math.max(1, Math.trunc(filtro.pagina ?? 1));
  const limites = filtro.inicio && filtro.fim ? limitesIsoDoPeriodo(filtro.inicio, filtro.fim) : null;
  const busca = filtro.busca?.trim() ?? "";

  const ordenados = [...todos].sort((a, b) => (b.em ?? "").localeCompare(a.em ?? "") || (b.id ?? "").localeCompare(a.id ?? ""));
  const semFiltroUsuario = ordenados.filter(evento => {
    if (filtro.categoria && !eventoDaCategoria(evento.acao ?? "", filtro.categoria)) return false;
    if (limites && ((evento.em ?? "") < limites.inicioIso || (evento.em ?? "") >= limites.fimExclusivoIso)) return false;
    if (busca && !eventoCombinaBusca(evento, busca)) return false;
    return true;
  });

  const porUsuario: Record<string, number> = {};
  for (const evento of semFiltroUsuario) {
    const uid = evento.usuario?.id;
    if (uid) porUsuario[uid] = (porUsuario[uid] ?? 0) + 1;
  }

  const totalGeral = semFiltroUsuario.length;
  const usuarioId = filtro.usuarioId?.trim() || undefined;
  const filtrados = usuarioId
    ? semFiltroUsuario.filter(evento => evento.usuario?.id === usuarioId)
    : semFiltroUsuario;

  const total = filtrados.length;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const pagina = Math.min(paginaPedida, totalPaginas);
  const inicio = (pagina - 1) * porPagina;

  return {
    eventos: filtrados.slice(inicio, inicio + porPagina),
    total,
    totalGeral,
    porUsuario,
    pagina,
    porPagina,
    totalPaginas,
  };
}

// Título do lançamento nos pedidos: cliente (quando informado) e número.
export function alvoDoPedido(pedido: { numero: number; cliente_nome?: string }): string {
  return `${pedido.cliente_nome ? `${pedido.cliente_nome} ` : ""}#${pedido.numero}`;
}

export function montarUrlAtividades(estado: {
  usuario?: string;
  categoria?: CategoriaAuditoria;
  periodo?: string;
  inicio?: string;
  fim?: string;
  busca?: string;
  pagina?: number;
}): string {
  const params = new URLSearchParams();
  if (estado.usuario) params.set("usuario", estado.usuario);
  if (estado.categoria) params.set("categoria", estado.categoria);
  if (estado.periodo && estado.periodo !== "todos") {
    params.set("periodo", estado.periodo);
    if (estado.periodo === "personalizado") {
      if (estado.inicio) params.set("inicio", estado.inicio);
      if (estado.fim) params.set("fim", estado.fim);
    }
  }
  const busca = estado.busca?.trim();
  if (busca) params.set("busca", busca);
  if (estado.pagina && estado.pagina > 1) params.set("pagina", String(estado.pagina));
  return params.size ? `/atividades?${params}` : "/atividades";
}
