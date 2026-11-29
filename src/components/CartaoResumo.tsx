type Tom = "amber" | "emerald" | "sky" | "slate";

const pontos: Record<Tom, string> = {
  amber: "bg-amber-500",
  emerald: "bg-emerald-600",
  sky: "bg-slate-900",
  slate: "bg-slate-400",
};

export function CartaoResumo({ rotulo, valor, detalhe, icone, tom, atraso = 0 }: {
  rotulo: string; valor: string; detalhe: string; icone: string; tom: Tom; atraso?: number;
}) {
  return (
    <div
      className="anim-entrada rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4"
      style={{ animationDelay: `${atraso}ms` }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-700">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-4">
              <path d={icone} />
            </svg>
          </span>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{rotulo}</span>
        </div>
        <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${pontos[tom]}`} />
      </div>
      <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">{valor}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{detalhe}</p>
    </div>
  );
}
