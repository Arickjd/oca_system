import Link from "next/link";
import { getPedidosAbertos } from "@/lib/db";
import { FiltroOrcamentosAbertos, type FiltroAberto } from "@/components/FiltroOrcamentosAbertos";
import { ListaOrcamentos } from "@/components/ListaOrcamentos";
import { CartaoResumo } from "@/components/CartaoResumo";
import { formatBRL } from "@/lib/format";
import { dataCurta, filtrarPeriodo, resolverPeriodo } from "@/lib/periodoOrcamentos";
import { separarHistorico } from "@/lib/historicoOrcamentos";
import { valorRestante } from "@/lib/pagamentos";

export const dynamic = "force-dynamic";

export default async function OrcamentosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const agora = new Date();
  const periodoParam = typeof params.periodo === "string" ? params.periodo : "";
  const filtro: FiltroAberto | undefined =
    periodoParam === "hoje" || periodoParam === "semana-atual" || periodoParam === "mes" ? periodoParam : undefined;
  const periodo = filtro ? resolverPeriodo({ periodo: filtro }, agora) : undefined;
  const todos = await getPedidosAbertos();
  const { abertos } = separarHistorico(todos);
  const pedidos = periodo
    ? filtrarPeriodo(abertos, periodo)
    : [...abertos].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.numero - a.numero);
  const retorno = filtro ? `/orcamentos?periodo=${filtro}` : "/orcamentos";
  const total = pedidos.reduce((soma, pedido) => soma + valorRestante(pedido), 0);
  const intervalo = periodo
    ? `${dataCurta(periodo.inicio)}${periodo.inicio !== periodo.fim ? ` a ${dataCurta(periodo.fim)}` : ""}`
    : "";

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M6 2h9l4 4v16l-3-2-3 2-3-2-4 2V2Z" />
              <path d="M9 9h6M9 13h6" />
            </svg>
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Financeiro</p>
            <h1 className="text-2xl font-bold leading-tight text-slate-900">Orçamentos</h1>
            <p className="mt-0.5 text-sm text-slate-500">Em aberto, aguardando pagamento ou confirmação.</p>
          </div>
        </div>
        <Link
          href="/produtos"
          className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98]"
        >
          + Novo orçamento
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <CartaoResumo rotulo="Em aberto" valor={String(pedidos.length)} detalhe={pedidos.length === 1 ? "orçamento em aberto" : "orçamentos em aberto"} icone="M6 2h9l4 4v16l-3-2-3 2-3-2-4 2V2Z" tom="amber" atraso={40} />
        <CartaoResumo rotulo="Total a receber" valor={formatBRL(total)} detalhe="saldo em aberto" icone="M2 6h20v12H2zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6 12h.01M18 12h.01" tom="slate" atraso={80} />
      </div>
      <FiltroOrcamentosAbertos ativo={filtro} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">
          {filtro
            ? `${intervalo} · ${pedidos.length} ${pedidos.length === 1 ? "orçamento" : "orçamentos"}`
            : `${pedidos.length} ${pedidos.length === 1 ? "orçamento em aberto" : "orçamentos em aberto"}`}
        </p>
        {filtro && (
          <Link href="/orcamentos" className="text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900">
            Ver todos
          </Link>
        )}
      </div>
      <ListaOrcamentos pedidos={pedidos} retorno={retorno} />
    </section>
  );
}
