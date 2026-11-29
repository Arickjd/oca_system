"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { Categoria, Produto } from "@/lib/types";
import { produtoCombina } from "@/lib/busca";
import { useCart } from "@/lib/cart";
import { ProdutoCard } from "./ProdutoCard";

export function ProdutosBrowser({
  produtos,
  categorias,
  categoriaInicial = "",
  buscaInicial = "",
  modoVenda = false,
}: {
  produtos: Produto[];
  categorias: Categoria[];
  categoriaInicial?: string;
  buscaInicial?: string;
  modoVenda?: boolean;
}) {
  const { itens, totalItens } = useCart();
  const [busca, setBusca] = useState(buscaInicial);
  const [catId, setCatId] = useState(categoriaInicial);
  const [somenteCarrinho, setSomenteCarrinho] = useState(false);
  const [alturaHeader, setAlturaHeader] = useState(0);

  useEffect(() => setCatId(categoriaInicial), [categoriaInicial]);
  useEffect(() => setBusca(buscaInicial), [buscaInicial]);
  useEffect(() => {
    if (itens.length === 0 && somenteCarrinho) setSomenteCarrinho(false);
  }, [itens.length, somenteCarrinho]);

  // O cabeçalho é sticky e muda de altura conforme a largura; a barra fixa
  // encosta exatamente abaixo dele, inclusive no celular.
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const medir = () => setAlturaHeader(header.getBoundingClientRect().height);
    medir();
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(medir);
    observador?.observe(header);
    window.addEventListener("resize", medir);
    return () => { observador?.disconnect(); window.removeEventListener("resize", medir); };
  }, []);

  const idsNoCarrinho = useMemo(() => new Set(itens.map((i) => i.produto_id)), [itens]);

  const nomeCategoria = useMemo(() => {
    const m = new Map(categorias.map((c) => [c.id, c.nome]));
    return (id: string) => m.get(id);
  }, [categorias]);

  const filtrados = useMemo(() => {
    return produtos.filter((p) => {
      if (somenteCarrinho && !idsNoCarrinho.has(p.id)) return false;
      if (catId && p.categoria_id !== catId) return false;
      if (busca.trim() && !produtoCombina(p, busca)) return false;
      return true;
    });
  }, [produtos, busca, catId, somenteCarrinho, idsNoCarrinho]);

  const temBusca = busca.trim().length > 0;

  return (
    <div className={`flex flex-col ${totalItens > 0 ? "pb-24" : "pb-6"}`}>
      {modoVenda && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-900 px-3.5 py-2.5 text-xs text-white">
          <span className="flex items-center gap-2 font-medium">
            <span aria-hidden="true" className="size-2 rounded-full bg-emerald-400" />
            Modo venda direta — escolha os itens e finalize o pagamento no carrinho.
          </span>
          <Link href="/produtos" className="shrink-0 font-semibold text-slate-300 underline hover:text-white">
            Sair do modo
          </Link>
        </div>
      )}

      {/* Barra opaca unificada (busca + categorias): evita saltos de layout ao tocar na busca. */}
      <div
        className="sticky z-20 -mx-3 border-b border-slate-200 bg-white px-3 pb-2.5 pt-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
        style={{ top: alturaHeader || undefined }}
      >
        <div className="relative">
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
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Buscar produto ou código…"
            aria-label="Buscar produto"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-10 py-2.5 text-sm outline-none transition focus:border-slate-900 focus:bg-white"
          />
          {busca && (
            <button
              type="button"
              aria-label="Limpar busca"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setBusca("")}
              className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 transition hover:bg-slate-200 hover:text-slate-700"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          )}
        </div>

        <div className="mt-2 flex gap-1.5 overflow-x-auto no-scrollbar">
          <Chip
            ativo={!somenteCarrinho && catId === ""}
            onClick={() => { setSomenteCarrinho(false); setCatId(""); }}
          >
            Todas
          </Chip>
          {itens.length > 0 && (
            <Chip
              ativo={somenteCarrinho}
              onClick={() => setSomenteCarrinho((v) => !v)}
            >
              No carrinho ({itens.length})
            </Chip>
          )}
          {categorias.map((c) => (
            <Chip
              key={c.id}
              ativo={!somenteCarrinho && catId === c.id}
              onClick={() => { setSomenteCarrinho(false); setCatId(c.id); }}
            >
              {c.nome}
            </Chip>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 pt-4">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {somenteCarrinho
                ? "Produtos no carrinho"
                : catId
                  ? nomeCategoria(catId) ?? "Produtos"
                  : "Todos os produtos"}
            </h1>
            <p className="text-xs text-slate-500" role="status">
              {filtrados.length} {filtrados.length === 1 ? "produto" : "produtos"}
              {temBusca ? ` para “${busca.trim()}”` : ""}
            </p>
          </div>
          {(temBusca || catId || somenteCarrinho) && (
            <button
              type="button"
              onClick={() => { setBusca(""); setCatId(""); setSomenteCarrinho(false); }}
              className="text-xs font-semibold text-slate-600 underline hover:text-slate-900"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {filtrados.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <p className="font-semibold text-slate-800">Nenhum produto encontrado</p>
            <p className="mt-1 text-sm text-slate-500">Tente outro termo ou limpe os filtros.</p>
            {(temBusca || catId || somenteCarrinho) && (
              <button
                type="button"
                onClick={() => { setBusca(""); setCatId(""); setSomenteCarrinho(false); }}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Ver todos os produtos
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filtrados.map((p) => (
              <ProdutoCard key={p.id} produto={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function Chip({
  ativo,
  onClick,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`shrink-0 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
        ativo
          ? "border-slate-900 bg-slate-900 text-white"
          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
      }`}
    >
      {children}
    </button>
  );
}
