import type { FormaPagamento } from "./types";

export type DirecaoGrade = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

export interface OpcaoPagamentoRapido {
  valor: FormaPagamento;
  nome: string;
  atalho: "1" | "2" | "3";
}

export const OPCOES_PAGAMENTO_RAPIDO: readonly OpcaoPagamentoRapido[] = [
  { valor: "pix", nome: "Pix", atalho: "1" },
  { valor: "cartao", nome: "Cartão", atalho: "2" },
  { valor: "dinheiro", nome: "Dinheiro", atalho: "3" },
] as const;

// Retorna o próximo índice focado na grade de produtos, ou -1 quando "ArrowUp"
// na primeira linha deve devolver o foco para a caixa de busca.
export function proximoIndiceGrade(
  atual: number,
  direcao: DirecaoGrade,
  total: number,
  colunas: number,
): number {
  if (total <= 0) return -1;
  const cols = Math.max(1, Math.trunc(colunas));

  if (atual < 0) {
    return direcao === "ArrowDown" || direcao === "ArrowRight" ? 0 : -1;
  }

  const clamped = Math.min(total - 1, atual);

  if (direcao === "ArrowRight") {
    return Math.min(total - 1, clamped + 1);
  }
  if (direcao === "ArrowLeft") {
    return Math.max(0, clamped - 1);
  }
  if (direcao === "ArrowUp") {
    return clamped - cols >= 0 ? clamped - cols : -1;
  }
  // ArrowDown
  if (clamped + cols < total) return clamped + cols;
  const linhaAtual = Math.floor(clamped / cols);
  const ultimaLinha = Math.floor((total - 1) / cols);
  return linhaAtual < ultimaLinha ? total - 1 : clamped;
}

export function proximoIndicePagamento(atual: number, direcao: DirecaoGrade): number {
  const total = OPCOES_PAGAMENTO_RAPIDO.length;
  if (direcao === "ArrowRight" || direcao === "ArrowDown") {
    return (atual + 1) % total;
  }
  return (atual - 1 + total) % total;
}

export function indicePagamentoPorTecla(key: string): number {
  return OPCOES_PAGAMENTO_RAPIDO.findIndex(opcao => opcao.atalho === key);
}

export function proximoIndiceLista(atual: number, direcao: DirecaoGrade, total: number): number {
  if (total <= 0) return -1;
  if (direcao === "ArrowRight" || direcao === "ArrowDown") {
    return (atual + 1) % total;
  }
  return (atual - 1 + total) % total;
}
