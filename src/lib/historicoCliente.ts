import type { Pedido } from "./types";
import { diaLocal } from "./periodoOrcamentos";
import { totalAReceber } from "./pagamentos";

export type FiltroPeriodoCliente =
  | { tipo: "todos" }
  | { tipo: "hoje" }
  | { tipo: "mes"; mes: string }; // YYYY-MM

export type FiltroTipoCliente = "todos" | "orcamentos" | "vendas";

export const MESES_CURTOS = [
  "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
  "Jul", "Ago", "Set", "Out", "Nov", "Dez",
] as const;

export const MESES_LONGOS = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
] as const;

export function formatarMesAno(mes: string, curto = false): string {
  const match = /^(\d{4})-(\d{2})$/.exec(mes);
  if (!match) return mes;
  const indice = Number(match[2]) - 1;
  const lista = curto ? MESES_CURTOS : MESES_LONGOS;
  const nome = lista[indice];
  return nome ? `${nome}${curto ? "/" : " de "}${match[1]}` : mes;
}

export function mesesComRegistros(pedidos: Pedido[]): Set<string> {
  const meses = new Set<string>();
  for (const pedido of pedidos) {
    if (pedido.excluido_em) continue;
    const dia = diaLocal(pedido.created_at);
    if (dia.length >= 7) meses.add(dia.slice(0, 7));
  }
  return meses;
}

export function filtrarPedidosClientePorPeriodo(
  pedidos: Pedido[],
  periodo: FiltroPeriodoCliente,
  hoje = diaLocal(new Date()),
): Pedido[] {
  const ativos = pedidos
    .filter(p => !p.excluido_em)
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.numero - a.numero);

  if (periodo.tipo === "todos") return ativos;
  if (periodo.tipo === "hoje") {
    return ativos.filter(p => diaLocal(p.created_at) === hoje);
  }
  return ativos.filter(p => diaLocal(p.created_at).startsWith(`${periodo.mes}-`));
}

export function resumoPedidosCliente(pedidosNoPeriodo: Pedido[]) {
  const orcamentos = pedidosNoPeriodo.filter(p => p.status_pagamento !== "finalizado");
  const vendas = pedidosNoPeriodo.filter(p => p.status_pagamento === "finalizado");
  const totalComprado =
    vendas.reduce((soma, pedido) => soma + Math.round(pedido.valor_total * 100), 0) / 100;
  const aReceber = totalAReceber(orcamentos);
  return {
    orcamentos,
    vendas,
    totalComprado,
    totalAReceber: aReceber,
    ultimaData: pedidosNoPeriodo[0]?.created_at ?? null,
  };
}

export function filtrarPedidosClientePorTipo(
  pedidosNoPeriodo: Pedido[],
  tipo: FiltroTipoCliente,
): Pedido[] {
  if (tipo === "orcamentos") return pedidosNoPeriodo.filter(p => p.status_pagamento !== "finalizado");
  if (tipo === "vendas") return pedidosNoPeriodo.filter(p => p.status_pagamento === "finalizado");
  return pedidosNoPeriodo;
}
