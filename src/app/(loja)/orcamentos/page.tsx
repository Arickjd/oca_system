import Link from "next/link";
import { getClientes, getPedidosAbertos } from "@/lib/db";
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
  const somenteAbertos = params.situacao === "abertos";
  const periodo = filtro ? resolverPeriodo({ periodo: filtro }, agora) : undefined;
  const [todos, clientes] = await Promise.all([getPedidosAbertos(), getClientes()]);
  const { abertos, pendentes } = separarHistorico(todos);
  const base = somenteAbertos ? abertos : pendentes;
  const pedidos = periodo
    ? filtrarPeriodo(base, periodo)
    : [...base].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.numero - a.numero);
  const consulta = new URLSearchParams();
  if (somenteAbertos) consulta.set("situacao", "abertos");
  if (filtro) consulta.set("periodo", filtro);
  const retorno = consulta.size ? `/orcamentos?${consulta}` : "/orcamentos";
  const total = pedidos.reduce((soma, pedido) => soma + valorRestante(pedido), 0);
  const qtdParciais = pedidos.filter(pedido => pedido.status_pagamento === "parcial").length;
  const intervalo = periodo
    ? `${dataCurta(periodo.inicio)}${periodo.inicio !== periodo.fim ? ` a ${dataCurta(periodo.fim)}` : ""}`
    : "";
  const detalheAbertos = !somenteAbertos && qtdParciais > 0
    ? `inclui ${qtdParciais} ${qtdParciais === 1 ? "parcial" : "parciais"}`
    : pedidos.length === 1 ? "orçamento em aberto" : "orçamentos em aberto";

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs sm:size-11">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                <path d="M6 2h9l4 4v16l-3-2-3 2-3-2-4 2V2Z" />
                <path d="M9 9h6M9 13h6" />
              </svg>
            </span>
            <h1 className="truncate text-xl font-bold leading-tight text-slate-900 sm:text-2xl">Orçamentos</h1>
          </div>
          <Link
            href="/produtos"
            className="inline-flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98] sm:min-h-11 sm:px-4 sm:py-2.5 sm:text-sm"
          >
            + Novo orçamento
          </Link>
        </div>
        <p className="text-sm text-slate-500">
          {somenteAbertos
            ? "Somente orçamentos em aberto, sem pagamento registrado."
            : "Pendentes e com recebimento parcial, aguardando pagamento ou quitação."}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <CartaoResumo rotulo="Em aberto" valor={String(pedidos.length)} detalhe={detalheAbertos} icone="M6 2h9l4 4v16l-3-2-3 2-3-2-4 2V2Z" tom="amber" atraso={40} />
        <CartaoResumo rotulo="Total a receber" valor={formatBRL(total)} detalhe="saldo em aberto" icone="M2 6h20v12H2zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4M6 12h.01M18 12h.01" tom="slate" atraso={80} />
      </div>
      <FiltroOrcamentosAbertos ativo={filtro} situacao={somenteAbertos ? "abertos" : undefined} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600">
          {somenteAbertos ? "Somente em aberto · " : ""}
          {filtro
            ? `${intervalo} · ${pedidos.length} ${pedidos.length === 1 ? "orçamento" : "orçamentos"}`
            : `${pedidos.length} ${pedidos.length === 1 ? (somenteAbertos ? "orçamento em aberto" : "orçamento pendente") : (somenteAbertos ? "orçamentos em aberto" : "orçamentos pendentes")}`}
        </p>
        {(filtro || somenteAbertos) && (
          <Link href="/orcamentos" className="text-sm font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900">
            Ver todos
          </Link>
        )}
      </div>
      <ListaOrcamentos pedidos={pedidos} clientes={clientes} retorno={retorno} />
    </section>
  );
}
