import Link from "next/link";
import { getPedidos } from "@/lib/db";
import { formatBRL } from "@/lib/format";
import { FiltroOrcamentos } from "@/components/FiltroOrcamentos";
import { RelatorioOrcamentos } from "@/components/RelatorioOrcamentos";
import { RelatorioCaixaDiario } from "@/components/RelatorioCaixaDiario";
import { RelatorioProdutos } from "@/components/RelatorioProdutos";
import { GraficoOrcamentos } from "@/components/GraficoOrcamentos";
import { ExportarBanco } from "@/components/ExportarBanco";
import { resolverPeriodo, filtrarPeriodo, resumoPeriodo, dataCurta, diaLocal } from "@/lib/periodoOrcamentos";
import { resumoCaixaDiario } from "@/lib/caixaDiario";
import { exigirSessao } from "@/lib/auth-servidor";
import { resumoLucroVendas } from "@/lib/historicoOrcamentos";
import { VendasPorUsuario } from "@/components/VendasPorUsuario";

export const dynamic = "force-dynamic";

export default async function RelatoriosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const valor = (key: string) => typeof params[key] === "string" ? params[key] as string : undefined;
  let periodo;
  try { periodo = resolverPeriodo({ periodo: valor("periodo"), inicio: valor("inicio"), fim: valor("fim") }); }
  catch {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">Período inválido</h1>
        <p className="my-3 text-sm text-slate-600">Escolha datas válidas, com início anterior ou igual ao fim.</p>
        <Link href="/relatorios" className="text-sm font-semibold underline">Voltar aos relatórios de hoje</Link>
      </section>
    );
  }
  const { usuario } = await exigirSessao();
  const todosPedidos = await getPedidos();
  const pedidos = filtrarPeriodo(todosPedidos, periodo);
  const resumo = resumoPeriodo(pedidos);
  const admin = usuario.papel === "admin";
  const lucro = admin ? resumoLucroVendas(pedidos) : null;
  const diaCaixa = periodo.inicio === periodo.fim ? periodo.inicio : diaLocal(new Date());
  const caixaDiario = resumoCaixaDiario(todosPedidos, usuario, diaCaixa);

  return (
    <section className="flex min-w-0 flex-col gap-5 pb-6">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs sm:size-11">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
              <path d="M14 2v6h6M8 13h8M8 17h5" />
            </svg>
          </span>
          <h1 className="text-xl font-bold leading-tight text-slate-900 sm:text-2xl">Relatórios</h1>
        </div>
        <p className="text-sm text-slate-500">Indicadores e documentos do período selecionado.</p>
      </div>

      <RelatorioCaixaDiario resumo={caixaDiario} />

      <FiltroOrcamentos key={`${periodo.tipo}-${periodo.inicio}-${periodo.fim}`} periodo={periodo} destino="/relatorios" />

      <div>
        <p className="text-sm font-medium text-slate-600">
          {dataCurta(periodo.inicio)}{periodo.inicio !== periodo.fim && ` a ${dataCurta(periodo.fim)}`} · {pedidos.length} registro(s)
        </p>
        <div className={`mt-3 grid grid-cols-2 gap-2.5 sm:gap-3 ${admin ? "md:grid-cols-4" : "sm:grid-cols-3"}`}>
          <div className="rounded-2xl bg-slate-900 p-4 text-white shadow-xs">
            <p className="text-xs font-medium text-slate-300">Total em orçamentos</p>
            <strong className="mt-1.5 block text-xl tabular-nums">{formatBRL(resumo.total)}</strong>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span aria-hidden="true" className="size-2 rounded-full bg-emerald-600" />
              Finalizados · {resumo.pagos}
            </p>
            <strong className="mt-1.5 block text-xl tabular-nums text-slate-900">{formatBRL(resumo.recebido)}</strong>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <span aria-hidden="true" className="size-2 rounded-full bg-amber-500" />
              Pendentes · {resumo.pendentes}
            </p>
            <strong className="mt-1.5 block text-xl tabular-nums text-slate-900">{formatBRL(resumo.pendente)}</strong>
          </div>
          {lucro && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <p className="text-xs font-medium text-slate-500">
                Lucro bruto{lucro.parcial && " · Parcial"}
              </p>
              <strong className={`mt-1.5 block text-xl tabular-nums ${lucro.total !== null && lucro.total < 0 ? "text-red-700" : "text-slate-900"}`}>
                {lucro.total === null ? "Indisponível" : formatBRL(lucro.total)}
              </strong>
              {lucro.semCusto > 0 && (
                <p className="mt-1 text-[11px] text-slate-500">
                  {lucro.semCusto === 1 ? "1 venda sem custo completo" : `${lucro.semCusto} vendas sem custo completo`}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <GraficoOrcamentos pedidos={pedidos} periodo={periodo} />
      {admin && <VendasPorUsuario pedidos={todosPedidos} periodo={periodo} />}
      <RelatorioOrcamentos key={`${periodo.inicio}-${periodo.fim}`} periodo={periodo} vazio={!pedidos.length} admin={admin} temVendas={resumo.pagos > 0} />
      {admin && <RelatorioProdutos />}
      <ExportarBanco />
    </section>
  );
}
