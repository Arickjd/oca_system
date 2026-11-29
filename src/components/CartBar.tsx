"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/format";

function CartBarConteudo() {
  const { totalItens, totalValor } = useCart();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const modoVenda = searchParams.get("modo") === "venda";

  // Mostra apenas nas telas de montagem de pedido quando há itens no carrinho.
  const mostrar =
    totalItens > 0 &&
    (pathname === "/produtos" || pathname === "/categorias");

  if (!mostrar) return null;

  return (
    <div className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-30 p-3">
      <div className="pointer-events-auto mx-auto max-w-3xl">
        <Link
          href={modoVenda ? "/carrinho?modo=venda" : "/carrinho"}
          className="anim-toast flex items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-3 text-white shadow-xl shadow-slate-900/20 transition hover:bg-slate-800 active:scale-[0.99]"
        >
          <span className="flex items-center gap-2.5">
            <span
              key={totalItens}
              className="anim-pop grid h-7 min-w-7 place-items-center rounded-full bg-white px-1.5 text-xs font-bold tabular-nums text-slate-900"
            >
              {totalItens}
            </span>
            <span className="text-sm font-semibold">
              {modoVenda ? "Concluir venda direta" : "Revisar pedido"}
            </span>
          </span>
          <span className="flex items-center gap-2 text-sm font-bold tabular-nums">
            {formatBRL(totalValor)}
            <span aria-hidden="true" className="text-slate-400">→</span>
          </span>
        </Link>
      </div>
    </div>
  );
}

export function CartBar() {
  return (
    <Suspense fallback={null}>
      <CartBarConteudo />
    </Suspense>
  );
}
