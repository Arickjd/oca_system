export type CorCliente =
  | "sky"
  | "indigo"
  | "violet"
  | "fuchsia"
  | "pink"
  | "teal"
  | "cyan"
  | "emerald"
  | "lime"
  | "blue";

export interface EstiloCorCliente {
  id: CorCliente;
  nome: string;
  avatar: string;
  card: string;
  seletor: string;
  anel: string;
  ponto: string;
}

// Paleta pastel curada sem âmbar/vermelho, para não conflitar com status de pagamento, atraso ou prejuízo.
export const CORES_CLIENTE: readonly EstiloCorCliente[] = [
  {
    id: "sky",
    nome: "Celeste",
    avatar: "bg-sky-100 text-sky-900 border-sky-200",
    card: "bg-sky-50/75 border-sky-200/90 hover:border-sky-300",
    seletor: "bg-sky-200 border-sky-400",
    anel: "ring-sky-500",
    ponto: "bg-sky-500",
  },
  {
    id: "violet",
    nome: "Lavanda",
    avatar: "bg-violet-100 text-violet-900 border-violet-200",
    card: "bg-violet-50/75 border-violet-200/90 hover:border-violet-300",
    seletor: "bg-violet-200 border-violet-400",
    anel: "ring-violet-500",
    ponto: "bg-violet-500",
  },
  {
    id: "teal",
    nome: "Verde-água",
    avatar: "bg-teal-100 text-teal-900 border-teal-200",
    card: "bg-teal-50/75 border-teal-200/90 hover:border-teal-300",
    seletor: "bg-teal-200 border-teal-400",
    anel: "ring-teal-500",
    ponto: "bg-teal-500",
  },
  {
    id: "pink",
    nome: "Rosa",
    avatar: "bg-pink-100 text-pink-900 border-pink-200",
    card: "bg-pink-50/75 border-pink-200/90 hover:border-pink-300",
    seletor: "bg-pink-200 border-pink-400",
    anel: "ring-pink-500",
    ponto: "bg-pink-500",
  },
  {
    id: "indigo",
    nome: "Índigo",
    avatar: "bg-indigo-100 text-indigo-900 border-indigo-200",
    card: "bg-indigo-50/75 border-indigo-200/90 hover:border-indigo-300",
    seletor: "bg-indigo-200 border-indigo-400",
    anel: "ring-indigo-500",
    ponto: "bg-indigo-500",
  },
  {
    id: "emerald",
    nome: "Menta",
    avatar: "bg-emerald-100 text-emerald-900 border-emerald-200",
    card: "bg-emerald-50/75 border-emerald-200/90 hover:border-emerald-300",
    seletor: "bg-emerald-200 border-emerald-400",
    anel: "ring-emerald-500",
    ponto: "bg-emerald-500",
  },
  {
    id: "fuchsia",
    nome: "Lilás",
    avatar: "bg-fuchsia-100 text-fuchsia-900 border-fuchsia-200",
    card: "bg-fuchsia-50/75 border-fuchsia-200/90 hover:border-fuchsia-300",
    seletor: "bg-fuchsia-200 border-fuchsia-400",
    anel: "ring-fuchsia-500",
    ponto: "bg-fuchsia-500",
  },
  {
    id: "cyan",
    nome: "Ciano",
    avatar: "bg-cyan-100 text-cyan-900 border-cyan-200",
    card: "bg-cyan-50/75 border-cyan-200/90 hover:border-cyan-300",
    seletor: "bg-cyan-200 border-cyan-400",
    anel: "ring-cyan-500",
    ponto: "bg-cyan-500",
  },
  {
    id: "lime",
    nome: "Lima",
    avatar: "bg-lime-100 text-lime-900 border-lime-200",
    card: "bg-lime-50/75 border-lime-200/90 hover:border-lime-300",
    seletor: "bg-lime-200 border-lime-400",
    anel: "ring-lime-500",
    ponto: "bg-lime-500",
  },
  {
    id: "blue",
    nome: "Azul",
    avatar: "bg-blue-100 text-blue-900 border-blue-200",
    card: "bg-blue-50/75 border-blue-200/90 hover:border-blue-300",
    seletor: "bg-blue-200 border-blue-400",
    anel: "ring-blue-500",
    ponto: "bg-blue-500",
  },
] as const;

const POR_ID = new Map<string, EstiloCorCliente>(CORES_CLIENTE.map(c => [c.id, c]));

export function ehCorClienteValida(valor: unknown): valor is CorCliente {
  return typeof valor === "string" && POR_ID.has(valor);
}

function indicePorHash(texto: string): number {
  let hash = 0;
  for (let i = 0; i < texto.length; i++) {
    hash = ((hash << 5) - hash + texto.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % CORES_CLIENTE.length;
}

// Clientes antigos sem cor salva recebem sempre a mesma cor pastel a partir do id.
export function corDoCliente(cliente: { id: string; cor?: string }): EstiloCorCliente {
  if (cliente.cor && POR_ID.has(cliente.cor)) return POR_ID.get(cliente.cor)!;
  return CORES_CLIENTE[indicePorHash(cliente.id)];
}

// Sorteia uma cor aleatória entre as menos usadas, evitando repetições desnecessárias.
export function corAleatoriaCliente(
  clientes: { id: string; cor?: string }[] = [],
  aleatorio: () => number = Math.random,
): CorCliente {
  const contagem = new Map<CorCliente, number>(CORES_CLIENTE.map(c => [c.id, 0]));
  for (const cliente of clientes) {
    const id = corDoCliente(cliente).id;
    contagem.set(id, (contagem.get(id) ?? 0) + 1);
  }
  const menor = Math.min(...contagem.values());
  const candidatas = CORES_CLIENTE.filter(cor => (contagem.get(cor.id) ?? 0) === menor);
  const indice = Math.min(candidatas.length - 1, Math.max(0, Math.floor(aleatorio() * candidatas.length)));
  return candidatas[indice].id;
}

const CONECTORES = new Set(["DE", "DA", "DO", "DAS", "DOS", "E"]);

// Duas iniciais legíveis: "Mercado São João" -> "MS", "Bar do Zé" -> "BZ", "Manin" -> "MA".
export function iniciaisCliente(nome: string): string {
  const limpo = nome.trim().replace(/\s+/g, " ");
  if (!limpo) return "CL";
  const palavras = limpo.split(" ").filter(Boolean);
  if (palavras.length === 1) {
    const letras = [...palavras[0]].filter(ch => /[\p{L}\p{N}]/u.test(ch));
    return (letras.slice(0, 2).join("") || palavras[0].slice(0, 2)).toUpperCase();
  }
  const primeira = palavras[0];
  const segunda = palavras.slice(1).find(p => !CONECTORES.has(p.toUpperCase())) ?? palavras[1];
  const l1 = [...primeira].find(ch => /[\p{L}\p{N}]/u.test(ch)) ?? primeira[0];
  const l2 = [...segunda].find(ch => /[\p{L}\p{N}]/u.test(ch)) ?? segunda[0];
  return `${l1}${l2}`.toUpperCase();
}
