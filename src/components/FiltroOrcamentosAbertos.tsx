import Link from "next/link";

export type FiltroAberto = "hoje" | "semana-atual" | "mes";

const opcoes: { valor: FiltroAberto; rotulo: string }[] = [
  { valor: "hoje", rotulo: "Hoje" },
  { valor: "semana-atual", rotulo: "Esta semana" },
  { valor: "mes", rotulo: "Este mês" },
];

export function FiltroOrcamentosAbertos({ ativo, situacao }: { ativo?: FiltroAberto; situacao?: "abertos" }) {
  const classe = (selecionado: boolean) =>
    `inline-flex min-h-11 items-center rounded-xl px-4 py-2.5 text-sm font-semibold transition duration-200 motion-reduce:transition-none ${
      selecionado
        ? "bg-slate-900 text-white shadow-sm"
        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
    }`;

  const destino = (valor: FiltroAberto) =>
    situacao ? `/orcamentos?situacao=${situacao}&periodo=${valor}` : `/orcamentos?periodo=${valor}`;

  return (
    <section aria-label="Filtro de orçamentos abertos" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap gap-2">
        {opcoes.map(opcao => (
          <Link
            key={opcao.valor}
            href={destino(opcao.valor)}
            aria-current={ativo === opcao.valor ? "page" : undefined}
            className={classe(ativo === opcao.valor)}
          >
            {opcao.rotulo}
          </Link>
        ))}
      </div>
    </section>
  );
}
