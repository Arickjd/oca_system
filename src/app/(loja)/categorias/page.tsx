import Link from "next/link";
import { getCategorias, getProdutos } from "@/lib/db";
import { iconeCategoria } from "@/lib/categoriaIcone";

export const dynamic = "force-dynamic";

export default async function CategoriasPage() {
  const [categorias, produtos] = await Promise.all([
    getCategorias(),
    getProdutos(),
  ]);
  const ativas = categorias.filter((c) => c.ativo);
  const ativos = produtos.filter((p) => p.ativo);
  const contar = (id: string) =>
    ativos.filter((p) => p.categoria_id === id).length;

  return (
    <div className="flex flex-col gap-4 pb-24">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Montar pedido
          </h1>
          <p className="text-sm text-slate-500">
            Busque um produto ou escolha uma categoria
          </p>
        </div>
        <Link
          href="/produtos"
          className="text-sm font-semibold text-slate-700 underline hover:text-slate-900"
        >
          Ver todos ({ativos.length})
        </Link>
      </div>

      {/* Busca direta: elimina o passo extra de entrar em "Ver todos" só para pesquisar. */}
      <form action="/produtos" method="get" className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <svg
            aria-hidden="true"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            type="search"
            name="q"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Buscar produto ou código…"
            aria-label="Buscar produto"
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm outline-none transition focus:border-slate-900"
          />
        </div>
        <button
          type="submit"
          className="min-h-11 shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98]"
        >
          Buscar
        </button>
      </form>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {ativas.map((c) => (
          <Link
            key={c.id}
            href={`/produtos?categoria=${c.id}`}
            className="group flex flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md active:scale-[0.98]"
          >
            <span className="text-2xl">{iconeCategoria(c.nome)}</span>
            <span className="font-semibold leading-tight text-slate-900">
              {c.nome}
            </span>
            <span className="text-xs text-slate-500">
              {contar(c.id)} {contar(c.id) === 1 ? "produto" : "produtos"}
            </span>
          </Link>
        ))}
      </div>

      <Link
        href="/produtos"
        className="rounded-xl bg-slate-900 px-5 py-3.5 text-center text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99]"
      >
        Ver todos os produtos
      </Link>
    </div>
  );
}
