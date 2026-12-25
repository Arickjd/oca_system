import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth-servidor";
import { consultarAuditoria } from "@/lib/db";
import {
  ehCategoriaAuditoriaValida,
  montarUrlAtividades,
  resolverPeriodoAuditoria,
  type CategoriaAuditoria,
  type PeriodoAuditoria,
} from "@/lib/auditoria";
import { dataCurta, diaLocal } from "@/lib/periodoOrcamentos";
import { buscarUsuario } from "@/lib/usuarios";
import { AuditoriaLog } from "@/components/AuditoriaLog";
import { FiltroAtividades } from "@/components/FiltroAtividades";

export const dynamic = "force-dynamic";

export default async function AtividadesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { usuario } = await exigirSessao();
  if (usuario.papel !== "admin") notFound();

  const params = await searchParams;
  const texto = (chave: string) => (typeof params[chave] === "string" ? params[chave].trim() : undefined);

  const agora = new Date();
  const hoje = diaLocal(agora);
  let periodo: PeriodoAuditoria;
  try {
    periodo = resolverPeriodoAuditoria(
      { periodo: texto("periodo"), inicio: texto("inicio"), fim: texto("fim") },
      agora,
    );
  } catch {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h1 className="text-xl font-bold text-slate-900">Período inválido</h1>
        <p className="my-3 text-sm text-slate-600">Escolha datas válidas, com início anterior ou igual ao fim.</p>
        <Link href="/atividades" className="text-sm font-semibold underline">
          Voltar para todas as atividades
        </Link>
      </section>
    );
  }

  const usuarioFiltro = texto("usuario") || undefined;
  const categoriaRaw = texto("categoria");
  const categoria: CategoriaAuditoria | undefined = ehCategoriaAuditoriaValida(categoriaRaw) ? categoriaRaw : undefined;
  const paginaRaw = Number(texto("pagina"));
  const paginaPedida = Number.isFinite(paginaRaw) && paginaRaw >= 1 ? Math.trunc(paginaRaw) : 1;

  const resultado = await consultarAuditoria({
    usuarioId: usuarioFiltro,
    categoria,
    inicio: periodo.inicio,
    fim: periodo.fim,
    pagina: paginaPedida,
    porPagina: 50,
  });

  const inicioFaixa = resultado.total ? (resultado.pagina - 1) * resultado.porPagina + 1 : 0;
  const fimFaixa = Math.min(resultado.total, resultado.pagina * resultado.porPagina);
  const nomeUsuarioFiltro = usuarioFiltro ? (buscarUsuario(usuarioFiltro)?.nome ?? usuarioFiltro) : null;
  const intervalo = periodo.inicio && periodo.fim
    ? `${dataCurta(periodo.inicio)}${periodo.inicio !== periodo.fim ? ` a ${dataCurta(periodo.fim)}` : ""}`
    : "Todo o período";

  const basePaginacao = {
    usuario: usuarioFiltro,
    categoria,
    periodo: periodo.tipo,
    inicio: periodo.inicio,
    fim: periodo.fim,
  };

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-col gap-2">
        <Link href="/home" className="inline-flex w-fit items-center gap-1 text-sm font-medium text-slate-600 transition hover:text-slate-900">
          <span aria-hidden="true">←</span> Painel inicial
        </Link>
        <div className="flex items-center gap-2.5 sm:gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs sm:size-11">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M12 8v4l3 3" />
              <circle cx="12" cy="12" r="9" />
            </svg>
          </span>
          <h1 className="text-xl font-bold leading-tight text-slate-900 sm:text-2xl">Registro de atividades</h1>
        </div>
        <p className="text-sm text-slate-500">
          Consulte todo o histórico de ações do sistema e filtre por usuário, tipo ou período.
        </p>
      </div>

      <FiltroAtividades
        key={`${usuarioFiltro ?? ""}-${categoria ?? ""}-${periodo.tipo}-${periodo.inicio ?? ""}-${periodo.fim ?? ""}`}
        estado={{ usuario: usuarioFiltro, categoria, periodo }}
        porUsuario={resultado.porUsuario}
        totalGeral={resultado.totalGeral}
        hoje={hoje}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <p className="font-medium">
          {resultado.total > 0
            ? `Mostrando ${inicioFaixa}–${fimFaixa} de ${resultado.total} ${resultado.total === 1 ? "registro" : "registros"}`
            : "0 registros encontrados"}
          {nomeUsuarioFiltro ? ` · ${nomeUsuarioFiltro}` : ""}
          {` · ${intervalo}`}
        </p>
        {resultado.totalPaginas > 1 && (
          <span className="text-xs font-medium text-slate-500">
            Página {resultado.pagina} de {resultado.totalPaginas}
          </span>
        )}
      </div>

      <AuditoriaLog
        eventos={resultado.eventos}
        agruparPorDia
        mostrarCategoria
        ocultarCabecalho
        vazioTexto="Nenhuma atividade encontrada para os filtros selecionados."
      />

      {resultado.totalPaginas > 1 && (
        <nav aria-label="Paginação de atividades" className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
          {resultado.pagina > 1 ? (
            <Link
              href={montarUrlAtividades({ ...basePaginacao, pagina: resultado.pagina - 1 })}
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
            >
              ← Anterior
            </Link>
          ) : (
            <span className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-400">
              ← Anterior
            </span>
          )}
          <span className="text-xs font-semibold text-slate-600 tabular-nums sm:text-sm">
            Página {resultado.pagina} de {resultado.totalPaginas}
          </span>
          {resultado.pagina < resultado.totalPaginas ? (
            <Link
              href={montarUrlAtividades({ ...basePaginacao, pagina: resultado.pagina + 1 })}
              className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
            >
              Próxima →
            </Link>
          ) : (
            <span className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-400">
              Próxima →
            </span>
          )}
        </nav>
      )}
    </section>
  );
}
