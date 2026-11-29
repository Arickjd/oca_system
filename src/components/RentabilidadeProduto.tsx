import { formatBRL } from "@/lib/format";

export function RentabilidadeProduto({ venda, custo }: { venda: number; custo?: number | null }) {
  const temCusto = typeof custo === "number" && Number.isFinite(custo) && custo > 0;
  const margem = temCusto && venda > 0 ? (venda - custo) / venda * 100 : null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
      <span className="rounded-md bg-slate-100 px-2 py-1 text-slate-700">
        Compra: <strong className="tabular-nums text-slate-900">{temCusto ? formatBRL(custo) : "---"}</strong>
      </span>
      <span
        title="Margem bruta = (venda − compra) ÷ venda × 100. Não inclui outras despesas."
        className={`rounded-md px-2 py-1 ${
          margem === null
            ? "bg-slate-100 text-slate-600"
            : margem < 0
              ? "bg-red-50 text-red-800"
              : "bg-emerald-50 text-emerald-800"
        }`}
      >
        Margem: <strong className="tabular-nums">{margem === null ? "---" : `${margem.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}</strong>
      </span>
    </div>
  );
}
