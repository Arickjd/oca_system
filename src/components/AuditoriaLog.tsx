import { Fragment, type ReactNode } from "react";
import { estiloAcaoAuditoria, type EventoAuditoria } from "@/lib/auditoria";
import { formatData } from "@/lib/format";
import { dataCurta, diaLocal } from "@/lib/periodoOrcamentos";

function ItemAuditoria({ evento, mostrarCategoria = false }: {
  evento: EventoAuditoria; mostrarCategoria?: boolean;
}) {
  const estilo = mostrarCategoria ? estiloAcaoAuditoria(evento.acao ?? "") : null;
  const nomeUsuario = evento.usuario?.nome ?? "Sistema";
  return <li>
    <details className="group">
      <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-2.5 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-slate-900">{evento.titulo} - {evento.alvo}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-500">
            {estilo && (
              <span className={`inline-flex items-center rounded-md border px-1.5 py-0.25 text-[10px] font-semibold ${estilo.classe}`}>
                {estilo.rotulo}
              </span>
            )}
            <span>
              {formatData(evento.em)} · {nomeUsuario}{evento.resumo ? ` · ${evento.resumo}` : ""}
            </span>
          </span>
        </span>
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          className="mt-0.5 size-4 shrink-0 text-slate-400 transition group-open:rotate-180">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3">
        <dl className="grid grid-cols-[minmax(0,auto)_1fr] gap-x-3 gap-y-1 text-xs">
          {(evento.detalhes ?? []).map((detalhe, indice) => <Fragment key={indice}>
            <dt className="text-slate-500">{detalhe.rotulo}</dt>
            <dd className="break-words text-slate-800">{detalhe.valor}</dd>
          </Fragment>)}
        </dl>
        <p className="mt-2 text-[11px] text-slate-400">{formatData(evento.em)} · usuário {nomeUsuario}</p>
      </div>
    </details>
  </li>;
}

// Visível apenas para o admin (a home e /atividades restringem ao papel admin).
export function AuditoriaLog({
  eventos,
  acao,
  rodape,
  agruparPorDia = false,
  mostrarCategoria = false,
  ocultarCabecalho = false,
  vazioTexto = "Nenhuma ação registrada ainda.",
}: {
  eventos: EventoAuditoria[];
  acao?: ReactNode;
  rodape?: ReactNode;
  agruparPorDia?: boolean;
  mostrarCategoria?: boolean;
  ocultarCabecalho?: boolean;
  vazioTexto?: string;
}) {
  const grupos = new Map<string, EventoAuditoria[]>();
  if (agruparPorDia) {
    for (const evento of eventos) {
      const dia = diaLocal(evento.em) || "sem-data";
      const lista = grupos.get(dia) ?? [];
      lista.push(evento);
      grupos.set(dia, lista);
    }
  }

  return <section className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm">
    {!ocultarCabecalho && (
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div>
          <h2 className="font-semibold text-slate-900">Registro de atividades</h2>
          <p className="text-xs text-slate-500">Ações dos usuários, mais recentes primeiro.</p>
        </div>
        {acao}
      </header>
    )}

    {!eventos.length ? (
      <p className="px-4 py-8 text-center text-sm text-slate-500">{vazioTexto}</p>
    ) : agruparPorDia ? (
      <div>
        {[...grupos].map(([dia, lista]) => (
          <div key={dia} className="border-b border-slate-100 last:border-b-0">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2">
              <h3 className="text-xs font-semibold text-slate-700">
                {dia === "sem-data" ? "Sem data" : dataCurta(dia)}
              </h3>
              <span className="rounded-full bg-slate-200/70 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                {lista.length} {lista.length === 1 ? "ação" : "ações"}
              </span>
            </div>
            <ol className="divide-y divide-slate-100">
              {lista.map(evento => <ItemAuditoria key={evento.id} evento={evento} mostrarCategoria={mostrarCategoria} />)}
            </ol>
          </div>
        ))}
      </div>
    ) : (
      <ol className="divide-y divide-slate-100">
        {eventos.map(evento => <ItemAuditoria key={evento.id} evento={evento} mostrarCategoria={mostrarCategoria} />)}
      </ol>
    )}

    {rodape && (
      <footer className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5">
        {rodape}
      </footer>
    )}
  </section>;
}
