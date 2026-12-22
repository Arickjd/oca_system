import Link from "next/link";
import { getPedidosAbertos } from "@/lib/db";
import { ListaOrcamentos } from "@/components/ListaOrcamentos";
import { CartaoResumo } from "@/components/CartaoResumo";
import { separarHistorico } from "@/lib/historicoOrcamentos";
import { situacaoPrazo, totalAReceber } from "@/lib/pagamentos";
import { formatBRL } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function RecebimentoParcialPage() {
  const todos = await getPedidosAbertos();
  const { parciais } = separarHistorico(todos);
  // Quem tem prazo aparece primeiro, do mais urgente para o mais distante.
  const pedidos = [...parciais].sort((a, b) =>
    (a.previsao_recebimento ?? "9999-12-31").localeCompare(b.previsao_recebimento ?? "9999-12-31") || b.numero - a.numero);
  const total = totalAReceber(pedidos);
  const atrasados = pedidos.filter(p => p.previsao_recebimento && (situacaoPrazo(p.previsao_recebimento)?.dias ?? 0) < 0).length;

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Financeiro</p>
            <h1 className="text-2xl font-bold leading-tight text-slate-900">Recebimento parcial</h1>
            <p className="mt-0.5 text-sm text-slate-500">Orçamentos com parte recebida, aguardando quitação.</p>
          </div>
        </div>
        <Link
          href="/orcamentos"
          className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
        >
          Ver em aberto
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <CartaoResumo
          rotulo="Total a receber"
          valor={formatBRL(total)}
          detalhe={`${pedidos.length} ${pedidos.length === 1 ? "orçamento" : "orçamentos"}`}
          icone="M2 6h20v12H2zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6 12h.01M18 12h.01"
          tom="amber"
          atraso={40}
        />
        <CartaoResumo
          rotulo="Prazos vencidos"
          valor={String(atrasados)}
          detalhe={atrasados ? "exige cobrança" : "nenhum prazo vencido"}
          icone="M12 8v5m0 3.5h.01M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"
          tom={atrasados ? "amber" : "slate"}
          atraso={80}
        />
      </div>

      <ListaOrcamentos pedidos={pedidos} retorno="/orcamentos/recebimento-parcial" parcial />
    </section>
  );
}
