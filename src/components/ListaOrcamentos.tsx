import Link from "next/link";
import type { Cliente, Pedido } from "@/lib/types";
import { corDoCliente, iniciaisCliente } from "@/lib/corCliente";
import { formatBRL, formatData } from "@/lib/format";
import { diaLocal, dataCurta, formasPagamento } from "@/lib/periodoOrcamentos";
import { situacaoPrazo, valorPago, valorRestante } from "@/lib/pagamentos";
import { ExcluirOrcamento } from "./ExcluirOrcamento";
import { EfetivarPagamento } from "./EfetivarPagamento";

const tomPrazo = {
  atraso: "text-red-700",
  hoje: "text-amber-800",
  proximo: "text-amber-700",
  futuro: "text-slate-500",
} as const;

export function ListaOrcamentos({ pedidos, clientes = [], retorno, vendas = false, admin = false, parcial = false }: {
  pedidos: Pedido[]; clientes?: Cliente[]; retorno: string; vendas?: boolean; admin?: boolean; parcial?: boolean;
}) {
  const clientesPorId = new Map(clientes.map(cliente => [cliente.id, cliente]));
  const grupos = new Map<string, Pedido[]>();
  for (const p of pedidos) {
    const dia = diaLocal(p.created_at);
    const grupo = grupos.get(dia) ?? [];
    grupo.push(p); grupos.set(dia, grupo);
  }
  if (!pedidos.length) {
    return (
      <div className="anim-entrada flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
        <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-6">
            <path d="M6 2h9l4 4v16l-3-2-3 2-3-2-4 2V2Z" />
            <path d="M9 9h6M9 13h6" />
          </svg>
        </span>
        <h2 className="mt-3 font-semibold text-slate-900">
          {vendas ? "Nenhuma venda neste período" : parcial ? "Nenhum recebimento parcial pendente" : "Nenhum orçamento em aberto"}
        </h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500">
          {vendas
            ? "Escolha outro período para consultar as vendas finalizadas."
            : parcial
              ? "Orçamentos com pagamento parcial aparecem aqui até a quitação."
              : "Crie um novo orçamento para começar."}
        </p>
        <Link
          href={vendas || parcial ? "/orcamentos" : "/produtos"}
          className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          {vendas || parcial ? "Ver todos os orçamentos" : "Criar orçamento"}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {[...grupos].map(([dia, lista]) => (
        <section key={dia} className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-slate-700">{dataCurta(dia)}</h2>
            <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
              {lista.length}{" "}
              {vendas
                ? (lista.length === 1 ? "venda" : "vendas")
                : parcial
                  ? (lista.length === 1 ? "recebimento" : "recebimentos")
                  : (lista.length === 1 ? "pendente" : "pendentes")}
            </span>
            <span aria-hidden="true" className="h-px flex-1 bg-slate-200" />
          </div>
          {lista.map((pedido, indice) => {
            const pago = valorPago(pedido);
            const restante = valorRestante(pedido);
            const prazo = situacaoPrazo(pedido.previsao_recebimento);
            const pedidoParcial = !vendas && (parcial || pedido.status_pagamento === "parcial");
            const cliente = pedido.cliente_id ? clientesPorId.get(pedido.cliente_id) : undefined;
            const cor = cliente ? corDoCliente(cliente) : pedido.cliente_id ? corDoCliente({ id: pedido.cliente_id }) : null;
            return (
              <article
                key={pedido.id}
                style={{ animationDelay: `${Math.min(indice, 8) * 35}ms` }}
                className={`anim-entrada group relative overflow-hidden rounded-2xl border p-3.5 shadow-xs transition duration-150 hover:shadow-sm focus-within:border-slate-300 focus-within:shadow-sm ${
                  cor ? cor.card : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 left-0 w-1 ${vendas ? "bg-slate-900" : pedidoParcial ? "bg-amber-600" : "bg-amber-400"}`}
                />
                <Link href={`/orcamento/${pedido.id}`} className="flex flex-col gap-1.5 rounded-lg focus-visible:outline-2 focus-visible:outline-slate-900">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {cor && (
                        <span
                          aria-hidden="true"
                          className={`grid size-7 shrink-0 place-items-center rounded-lg border text-[11px] font-bold tracking-tight ${cor.avatar}`}
                        >
                          {iniciaisCliente(cliente?.nome ?? pedido.cliente_nome)}
                        </span>
                      )}
                      <strong className="min-w-0 truncate text-sm text-slate-900">
                        {pedido.cliente_nome || "Cliente não informado"}
                      </strong>
                    </div>
                    <div className="shrink-0 text-right leading-tight">
                      <strong className="text-sm tabular-nums text-slate-900">{formatBRL(pedido.valor_total)}</strong>
                      <p className={`text-[11px] tabular-nums ${pedido.lucro_bruto == null ? "text-slate-400" : pedido.lucro_bruto < 0 ? "text-red-700" : "text-emerald-700"}`}>
                        Lucro: {pedido.lucro_bruto == null ? "---" : formatBRL(pedido.lucro_bruto)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-600">
                      {vendas ? "Venda" : "Orçamento"} #{pedido.numero}
                    </span>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                        pedidoParcial
                          ? "bg-amber-100 text-amber-900"
                          : cor
                            ? "border border-black/10 bg-white/80 text-slate-800"
                            : vendas
                              ? "bg-slate-100 text-slate-800"
                              : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-1.5 rounded-full ${vendas ? "bg-emerald-600" : "bg-amber-500"}`}
                      />
                      {vendas
                        ? `Finalizado${pedido.forma_pagamento ? ` · ${formasPagamento[pedido.forma_pagamento]}` : ""}`
                        : pedidoParcial
                          ? "Recebimento parcial"
                          : "Pagamento pendente"}
                    </span>
                  </div>

                  {pedidoParcial && (
                    <div className={`rounded-lg border px-2.5 py-2 text-xs ${cor ? "border-black/10 bg-white/80" : "border-slate-200 bg-slate-50"}`}>
                      <p className="text-slate-600">
                        Já pago: <strong className="tabular-nums text-slate-900">{formatBRL(pago)}</strong>
                        <span className="px-1.5 text-slate-300">·</span>
                        <span className="font-semibold text-amber-900">
                          Falta: <strong className="text-sm tabular-nums">{formatBRL(restante)}</strong>
                        </span>
                      </p>
                      {pedido.previsao_recebimento ? (
                        <p className={`mt-0.5 text-[11px] font-medium ${prazo ? tomPrazo[prazo.tom] : "text-slate-500"}`}>
                          Receber até {dataCurta(pedido.previsao_recebimento)}{prazo ? ` · ${prazo.texto}` : ""}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-[11px] text-slate-500">Sem lembrete de recebimento.</p>
                      )}
                    </div>
                  )}

                  <p className="text-[11px] leading-tight text-slate-500">
                    Por {pedido.criado_por?.nome ?? "não informado"} · {formatData(pedido.created_at)} · {pedido.itens.length} {pedido.itens.length === 1 ? "produto" : "produtos"}
                    {vendas ? ` · Confirmado por ${pedido.finalizado_por?.nome ?? "não informado"}` : ""}
                  </p>
                </Link>

                {(pedido.status_pagamento !== "finalizado" || admin) && (
                  <div className={`mt-2.5 border-t pt-2.5 ${cor ? "border-black/10" : "border-slate-100"}`}>
                    <div className="flex items-center justify-between gap-2">
                      {pedido.status_pagamento !== "finalizado" ? (
                        <span className="text-[11px] font-medium text-slate-500">
                          {pedidoParcial ? "Quitar restante com" : "Efetivar com"}
                        </span>
                      ) : (
                        <span />
                      )}
                      <div className="ml-auto flex items-center gap-2.5">
                        <Link
                          href={`/orcamento/${pedido.id}/editar?retorno=${encodeURIComponent(retorno)}`}
                          className={
                            vendas
                              ? "inline-flex min-h-8 items-center rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
                              : "text-xs font-medium text-slate-600 underline transition hover:text-slate-900"
                          }
                        >
                          Editar
                        </Link>
                        <ExcluirOrcamento id={pedido.id} numero={pedido.numero} venda={vendas} link />
                      </div>
                    </div>
                    {pedido.status_pagamento !== "finalizado" && (
                      <div className="mt-1.5">
                        <EfetivarPagamento id={pedido.id} numero={pedido.numero} revisao={pedido.revisao ?? 0} restante={restante} parcial={pedidoParcial} />
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}
