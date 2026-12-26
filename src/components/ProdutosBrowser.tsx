"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Categoria, Config, Produto } from "@/lib/types";
import { produtoCombina } from "@/lib/busca";
import { useCart } from "@/lib/cart";
import { imagemDoProduto } from "@/lib/imagensProduto";
import { proximoIndiceGrade, type DirecaoGrade } from "@/lib/navegacaoVendaRapida";
import { useFeedback } from "./FeedbackToast";
import { ProdutoCard } from "./ProdutoCard";
import { VendaRapidaModal } from "./VendaRapidaModal";

export function ProdutosBrowser({
  produtos,
  categorias,
  config,
  categoriaInicial = "",
  buscaInicial = "",
  modoVenda = false,
}: {
  produtos: Produto[];
  categorias: Categoria[];
  config: Config;
  categoriaInicial?: string;
  buscaInicial?: string;
  modoVenda?: boolean;
}) {
  const router = useRouter();
  const { avisar } = useFeedback();
  const {
    itens,
    totalItens,
    totalValor,
    adicionar,
    definirQuantidade,
    quantidadeDe,
    limpar,
  } = useCart();

  const [busca, setBusca] = useState(buscaInicial);
  const [catId, setCatId] = useState(categoriaInicial);
  const [somenteCarrinho, setSomenteCarrinho] = useState(false);
  const [alturaHeader, setAlturaHeader] = useState(0);
  const [indiceFocado, setIndiceFocado] = useState(-1);
  const [abrirPagamento, setAbrirPagamento] = useState(false);
  const buscaInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setCatId(categoriaInicial), [categoriaInicial]);
  useEffect(() => setBusca(buscaInicial), [buscaInicial]);
  useEffect(() => {
    if (itens.length === 0 && somenteCarrinho) setSomenteCarrinho(false);
  }, [itens.length, somenteCarrinho]);

  const focarBusca = useCallback((selecionar = true) => {
    setIndiceFocado(-1);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const input = buscaInputRef.current;
        if (!input) return;
        input.focus();
        if (selecionar) input.select();
      });
    });
  }, []);

  // Ao entrar no modo venda direta (ex.: F2), já abre com todos os produtos e caixa de pesquisa focada.
  useEffect(() => {
    if (!modoVenda) {
      setIndiceFocado(-1);
      setAbrirPagamento(false);
      return;
    }
    setCatId("");
    setSomenteCarrinho(false);
    focarBusca(true);
  }, [modoVenda, focarBusca]);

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

  // Ajusta o índice focado caso o filtro reduza a lista de produtos.
  useEffect(() => {
    if (indiceFocado >= filtrados.length) {
      setIndiceFocado(filtrados.length ? filtrados.length - 1 : -1);
    }
  }, [filtrados.length, indiceFocado]);

  const adicionarUm = useCallback((produto: Produto) => {
    adicionar({
      produto_id: produto.id,
      nome: produto.nome,
      preco_unitario: produto.preco_pack,
      preco_original: produto.preco_pack,
      pack_quantidade: produto.pack_quantidade,
      imagem_url: imagemDoProduto(produto),
      quantidade: 1,
    });
  }, [adicionar]);

  const removerUm = useCallback((produto: Produto) => {
    const qtd = quantidadeDe(produto.id);
    if (qtd > 0) definirQuantidade(produto.id, qtd - 1);
  }, [definirQuantidade, quantidadeDe]);

  const abrirTelaPagamento = useCallback(() => {
    if (itens.length === 0) {
      avisar("Adicione ao menos um produto antes de escolher o pagamento.");
      focarBusca(true);
      return;
    }
    (document.activeElement as HTMLElement | null)?.blur?.();
    setAbrirPagamento(true);
  }, [avisar, focarBusca, itens.length]);

  // Operação completa de venda rápida 100% pelo teclado no modo venda direta.
  useEffect(() => {
    if (!modoVenda || abrirPagamento) return;

    function aoTeclar(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;

      const ativo = document.activeElement as HTMLElement | null;
      const naBusca = ativo === buscaInputRef.current;
      const emOutroCampo =
        !naBusca &&
        (ativo instanceof HTMLInputElement ||
          ativo instanceof HTMLTextAreaElement ||
          ativo instanceof HTMLSelectElement);

      // F3 dentro da venda rápida abre a seleção de pagamento; F2 devolve o foco para a busca.
      const tecla = (event.key || "").toUpperCase();
      if ((tecla === "F3" || event.code === "F3") && !event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) abrirTelaPagamento();
        return;
      }
      if ((tecla === "F2" || event.code === "F2") && !event.shiftKey) {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) focarBusca(true);
        return;
      }

      if (emOutroCampo) {
        if (event.key === "Escape") {
          event.preventDefault();
          ativo.blur();
        }
        return;
      }

      if (naBusca) {
        if (event.key === "ArrowDown" && filtrados.length > 0) {
          event.preventDefault();
          buscaInputRef.current?.blur();
          setIndiceFocado(0);
        } else if (event.key === "Escape") {
          event.preventDefault();
          if (busca) setBusca("");
          else buscaInputRef.current?.blur();
        }
        return;
      }

      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight"
      ) {
        if (filtrados.length === 0) return;
        event.preventDefault();
        ativo?.blur?.();
        const colunas = window.matchMedia("(min-width: 640px)").matches ? 2 : 1;
        const proximo = proximoIndiceGrade(indiceFocado, event.key as DirecaoGrade, filtrados.length, colunas);
        if (proximo === -1) {
          focarBusca(true);
        } else {
          setIndiceFocado(proximo);
        }
        return;
      }

      const produtoAtual = indiceFocado >= 0 ? filtrados[indiceFocado] : undefined;

      if (produtoAtual) {
        if (
          event.key === "Enter" &&
          !(ativo instanceof HTMLAnchorElement) &&
          !(ativo instanceof HTMLButtonElement)
        ) {
          event.preventDefault();
          adicionarUm(produtoAtual);
          return;
        }
        if (event.key === "+" || event.key === "=") {
          event.preventDefault();
          adicionarUm(produtoAtual);
          return;
        }
        if (event.key === "Backspace" || event.key === "-") {
          event.preventDefault();
          removerUm(produtoAtual);
          return;
        }
      }

      if (event.key === "Escape" || event.key === "/") {
        event.preventDefault();
        focarBusca(true);
        return;
      }

      // Digitar letra ou número com um card focado já inicia nova pesquisa na caixa de busca.
      if (
        indiceFocado >= 0 &&
        event.key.length === 1 &&
        /[\p{L}\p{N}]/u.test(event.key)
      ) {
        event.preventDefault();
        setIndiceFocado(-1);
        setBusca(event.key);
        requestAnimationFrame(() => {
          const input = buscaInputRef.current;
          if (!input) return;
          input.focus();
          const fim = input.value.length;
          input.setSelectionRange(fim, fim);
        });
      }
    }

    window.addEventListener("keydown", aoTeclar, { capture: true });
    return () => window.removeEventListener("keydown", aoTeclar, { capture: true });
  }, [
    abrirPagamento,
    abrirTelaPagamento,
    adicionarUm,
    busca,
    filtrados,
    focarBusca,
    indiceFocado,
    modoVenda,
    removerUm,
  ]);

  const temBusca = busca.trim().length > 0;

  return (
    <div className={`flex flex-col ${totalItens > 0 ? "pb-24" : "pb-6"}`}>
      {modoVenda && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-300 bg-slate-900 px-3.5 py-2.5 text-xs text-white">
          <span className="flex items-center gap-2 font-medium">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-400" />
            <span className="sm:hidden">Modo venda direta — escolha os itens e finalize.</span>
            <span className="hidden sm:inline">
              Venda rápida — ↓ navegar · Enter +1 · Backspace −1 · F3 pagar
            </span>
          </span>
          <div className="flex items-center gap-3">
            {itens.length > 0 && (
              <button
                type="button"
                onClick={abrirTelaPagamento}
                className="rounded-lg bg-emerald-500 px-2.5 py-1 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Pagar (F3)
              </button>
            )}
            <Link href="/produtos" className="shrink-0 font-semibold text-slate-300 underline hover:text-white">
              Sair do modo
            </Link>
          </div>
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
            ref={buscaInputRef}
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              if (indiceFocado !== -1) setIndiceFocado(-1);
            }}
            onFocus={() => {
              if (indiceFocado !== -1) setIndiceFocado(-1);
            }}
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Buscar produto ou código…"
            aria-label="Buscar produto"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-9 pr-10 py-2.5 text-sm outline-none transition focus:border-slate-900 focus:bg-white focus:ring-2 focus:ring-slate-900/10"
          />
          {busca && (
            <button
              type="button"
              aria-label="Limpar busca"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                setBusca("");
                focarBusca(false);
              }}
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
            onClick={() => { setSomenteCarrinho(false); setCatId(""); setIndiceFocado(-1); }}
          >
            Todas
          </Chip>
          {itens.length > 0 && (
            <Chip
              ativo={somenteCarrinho}
              onClick={() => { setSomenteCarrinho((v) => !v); setIndiceFocado(-1); }}
            >
              No carrinho ({itens.length})
            </Chip>
          )}
          {categorias.map((c) => (
            <Chip
              key={c.id}
              ativo={!somenteCarrinho && catId === c.id}
              onClick={() => { setSomenteCarrinho(false); setCatId(c.id); setIndiceFocado(-1); }}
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
              onClick={() => { setBusca(""); setCatId(""); setSomenteCarrinho(false); if (modoVenda) focarBusca(false); }}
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
                onClick={() => { setBusca(""); setCatId(""); setSomenteCarrinho(false); if (modoVenda) focarBusca(false); }}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Ver todos os produtos
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filtrados.map((p, indice) => (
              <ProdutoCard
                key={p.id}
                produto={p}
                focado={modoVenda && indiceFocado === indice}
                onFocar={modoVenda ? () => setIndiceFocado(indice) : undefined}
              />
            ))}
          </div>
        )}
      </div>

      {modoVenda && abrirPagamento && (
        <VendaRapidaModal
          itens={itens}
          totalItens={totalItens}
          totalValor={totalValor}
          config={config}
          onFechar={() => {
            setAbrirPagamento(false);
            if (indiceFocado < 0) focarBusca(true);
          }}
          onVendaConcluida={() => {
            limpar();
            router.refresh();
          }}
        />
      )}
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
