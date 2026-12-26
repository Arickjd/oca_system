"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import type { CartItem, Config, FormaPagamento, Pedido } from "@/lib/types";
import {
  indicePagamentoPorTecla,
  OPCOES_PAGAMENTO_RAPIDO,
  proximoIndiceLista,
  proximoIndicePagamento,
  type DirecaoGrade,
} from "@/lib/navegacaoVendaRapida";
import { formatBRL } from "@/lib/format";
import { formasPagamento } from "@/lib/periodoOrcamentos";
import { CupomConteudo } from "./CupomConteudo";

function IconeForma({ forma }: { forma: FormaPagamento }) {
  if (forma === "pix") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6">
        <path d="M12 2 2 12l10 10 10-10L12 2Z" />
        <path d="m8.5 12 3.5 3.5L15.5 12 12 8.5 8.5 12Z" />
      </svg>
    );
  }
  if (forma === "cartao") {
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6">
        <rect x="2" y="5" width="20" height="14" rx="2.5" />
        <path d="M2 10h20M6 15h4" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6">
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01M18 12h.01" />
    </svg>
  );
}

export function VendaRapidaModal({
  itens,
  totalItens,
  totalValor,
  config,
  onFechar,
  onVendaConcluida,
}: {
  itens: CartItem[];
  totalItens: number;
  totalValor: number;
  config: Config;
  onFechar: () => void;
  onVendaConcluida: () => void;
}) {
  const router = useRouter();
  const [indiceForma, setIndiceForma] = useState(0);
  const [indiceConcluida, setIndiceConcluida] = useState(0);
  const [enviando, setEnviando] = useState(false);
  const [imprimindo, setImprimindo] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [concluida, setConcluida] = useState<Pedido | null>(null);
  const [portalPronto, setPortalPronto] = useState(false);

  useEffect(() => { setPortalPronto(true); }, []);

  const formaSelecionada = OPCOES_PAGAMENTO_RAPIDO[indiceForma] ?? OPCOES_PAGAMENTO_RAPIDO[0];

  const irParaHome = useCallback(() => {
    router.push("/home");
  }, [router]);

  const confirmar = useCallback(async (forma: FormaPagamento) => {
    if (enviando || concluida || itens.length === 0) return;
    setEnviando(true);
    setErro(null);
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forma_pagamento: forma,
          itens: itens.map(i => ({
            produto_id: i.produto_id,
            produto_nome: i.nome,
            modo: "pacote",
            pack_quantidade: i.pack_quantidade,
            quantidade: i.quantidade,
            preco_unitario: i.preco_unitario,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Não foi possível concluir a venda.");
      }
      const pedido: Pedido = await res.json();
      onVendaConcluida();
      setIndiceConcluida(0);
      setConcluida(pedido);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Erro inesperado ao finalizar venda.");
    } finally {
      setEnviando(false);
    }
  }, [concluida, enviando, itens, onVendaConcluida]);

  // Imprime o cupom térmico diretamente (sem abrir prévia) usando o portal oculto
  // e retorna automaticamente para a tela inicial logo após a impressão.
  const imprimirESair = useCallback(async () => {
    if (!concluida || imprimindo) return;
    setImprimindo(true);
    setErro(null);
    document.documentElement.classList.add("imprimindo-cupom");
    let finalizado = false;
    const concluir = () => {
      if (finalizado) return;
      finalizado = true;
      window.removeEventListener("afterprint", concluir);
      document.documentElement.classList.remove("imprimindo-cupom");
      document.getElementById("cupom-tamanho-pagina")?.remove();
      setImprimindo(false);
      router.push("/home");
    };
    try {
      await document.fonts.ready;
      const cupom = document.getElementById("cupom-conteudo");
      if (!cupom) throw new Error("Não foi possível preparar o cupom para impressão.");
      await Promise.all([...cupom.querySelectorAll("img")].map(img => img.decode().catch(() => undefined)));
      let estilo = document.getElementById("cupom-tamanho-pagina");
      if (!estilo) {
        estilo = document.createElement("style");
        estilo.id = "cupom-tamanho-pagina";
        document.head.appendChild(estilo);
      }
      estilo.textContent = "@page { size: 72mm 297mm; margin: 0; }";
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.addEventListener("afterprint", concluir, { once: true });
      window.print();
      window.setTimeout(concluir, 150);
    } catch (error) {
      window.removeEventListener("afterprint", concluir);
      document.documentElement.classList.remove("imprimindo-cupom");
      document.getElementById("cupom-tamanho-pagina")?.remove();
      setImprimindo(false);
      setErro(error instanceof Error ? error.message : "Não foi possível imprimir o cupom.");
    }
  }, [concluida, imprimindo, router]);

  useEffect(() => {
    function aoTeclar(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const tecla = (event.key || "").toUpperCase();
      if (tecla === "F3" || event.code === "F3") {
        event.preventDefault();
        return;
      }

      if (concluida) {
        if (imprimindo) {
          event.preventDefault();
          return;
        }
        if (
          event.key === "ArrowDown" ||
          event.key === "ArrowUp" ||
          event.key === "ArrowLeft" ||
          event.key === "ArrowRight"
        ) {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          setIndiceConcluida(atual => proximoIndiceLista(atual, event.key as DirecaoGrade, 2));
        } else if (event.key === "Tab") {
          event.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur?.();
          setIndiceConcluida(atual =>
            proximoIndiceLista(atual, event.shiftKey ? "ArrowLeft" : "ArrowRight", 2),
          );
        } else if (event.key === "Enter") {
          event.preventDefault();
          if (indiceConcluida === 0) void imprimirESair();
          else irParaHome();
        } else if (event.key === "Escape") {
          event.preventDefault();
          irParaHome();
        }
        return;
      }

      if (enviando) {
        if (event.key === "Escape" || event.key === "Enter") event.preventDefault();
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        onFechar();
        return;
      }

      if (
        event.key === "ArrowLeft" ||
        event.key === "ArrowRight" ||
        event.key === "ArrowUp" ||
        event.key === "ArrowDown"
      ) {
        event.preventDefault();
        setIndiceForma(atual => proximoIndicePagamento(atual, event.key as DirecaoGrade));
        return;
      }

      if (event.key === "Tab") {
        event.preventDefault();
        setIndiceForma(atual =>
          proximoIndicePagamento(atual, event.shiftKey ? "ArrowLeft" : "ArrowRight"),
        );
        return;
      }

      const porNumero = indicePagamentoPorTecla(event.key);
      if (porNumero !== -1) {
        event.preventDefault();
        setIndiceForma(porNumero);
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        void confirmar(formaSelecionada.valor);
      }
    }

    window.addEventListener("keydown", aoTeclar, { capture: true });
    return () => window.removeEventListener("keydown", aoTeclar, { capture: true });
  }, [concluida, confirmar, enviando, formaSelecionada.valor, imprimindo, imprimirESair, indiceConcluida, irParaHome, onFechar]);

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="venda-rapida-titulo"
        onClick={event => {
          if (event.target === event.currentTarget && !enviando && !imprimindo) {
            if (concluida) irParaHome();
            else onFechar();
          }
        }}
        className="no-print anim-overlay fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-transparent p-3"
      >
        <div className="anim-modal w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          {concluida ? (
            <div className="flex flex-col items-center px-6 py-8 text-center">
              <div className="anim-pop relative grid size-20 place-items-center rounded-full bg-emerald-100 text-emerald-700 ring-8 ring-emerald-50">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="anim-check size-10"
                >
                  <path d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <h2 id="venda-rapida-titulo" className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
                Compra concluída!
              </h2>
              <p className="mt-1.5 text-sm font-medium text-slate-600">
                Venda <strong className="text-slate-900">#{concluida.numero}</strong> ·{" "}
                <strong className="tabular-nums text-slate-900">{formatBRL(concluida.valor_total)}</strong>
                {concluida.forma_pagamento ? ` · ${formasPagamento[concluida.forma_pagamento]}` : ""}
              </p>

              {erro && (
                <p role="alert" className="mt-4 w-full rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {erro}
                </p>
              )}

              <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={imprimindo}
                  onMouseEnter={() => setIndiceConcluida(0)}
                  onClick={() => void imprimirESair()}
                  className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60 ${
                    indiceConcluida === 0
                      ? "bg-slate-900 text-white shadow-md ring-2 ring-amber-500 ring-offset-2"
                      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
                    <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                    <rect x="6" y="14" width="12" height="8" />
                  </svg>
                  {imprimindo ? "Imprimindo…" : "Imprimir cupom"}
                </button>
                <button
                  type="button"
                  disabled={imprimindo}
                  onMouseEnter={() => setIndiceConcluida(1)}
                  onClick={irParaHome}
                  className={`inline-flex min-h-12 items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-60 ${
                    indiceConcluida === 1
                      ? "bg-slate-900 text-white shadow-md ring-2 ring-amber-500 ring-offset-2"
                      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  Sair
                </button>
              </div>
              <p className="mt-3 text-[11px] text-slate-400">
                ← → escolher · Enter confirmar · Esc sair
              </p>
            </div>
          ) : (
            <div className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="venda-rapida-titulo" className="text-lg font-bold text-slate-900">
                    Forma de pagamento
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Selecione com as setas ou 1, 2, 3 e pressione Enter para concluir.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={enviando}
                  onClick={onFechar}
                  aria-label="Fechar pagamento rápido"
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                >
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-4">
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>

              {/* Resumo dos itens */}
              <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
                <ul className="max-h-36 space-y-1.5 overflow-y-auto pr-1 text-xs">
                  {itens.map(item => (
                    <li key={item.produto_id} className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-slate-700">
                        <strong className="tabular-nums text-slate-900">{item.quantidade}×</strong> {item.nome}
                      </span>
                      <span className="shrink-0 font-semibold tabular-nums text-slate-900">
                        {formatBRL(Math.round(item.preco_unitario * item.quantidade * 100) / 100)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 flex items-baseline justify-between border-t border-slate-200 pt-2.5">
                  <span className="text-xs font-medium text-slate-600">
                    Total ({totalItens} {totalItens === 1 ? "pacote" : "pacotes"})
                  </span>
                  <strong className="text-xl font-bold tabular-nums text-slate-900">
                    {formatBRL(totalValor)}
                  </strong>
                </div>
              </div>

              {/* Opções de pagamento navegáveis pelo teclado */}
              <div role="radiogroup" aria-label="Forma de pagamento" className="mt-4 grid grid-cols-3 gap-2.5">
                {OPCOES_PAGAMENTO_RAPIDO.map((opcao, indice) => {
                  const selecionada = indice === indiceForma;
                  return (
                    <button
                      key={opcao.valor}
                      type="button"
                      role="radio"
                      aria-checked={selecionada}
                      disabled={enviando}
                      onClick={() => setIndiceForma(indice)}
                      onDoubleClick={() => void confirmar(opcao.valor)}
                      className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border px-2 py-4 text-center transition duration-150 active:scale-[0.98] disabled:opacity-60 ${
                        selecionada
                          ? "border-slate-900 bg-slate-900 text-white shadow-md ring-2 ring-amber-500 ring-offset-2"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
                      }`}
                    >
                      <span
                        className={`absolute left-2 top-2 grid size-5 place-items-center rounded-md text-[10px] font-bold ${
                          selecionada ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {opcao.atalho}
                      </span>
                      <IconeForma forma={opcao.valor} />
                      <span className="text-sm font-semibold">{opcao.nome}</span>
                    </button>
                  );
                })}
              </div>

              {erro && (
                <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {erro}
                </p>
              )}

              <button
                type="button"
                disabled={enviando}
                onClick={() => void confirmar(formaSelecionada.valor)}
                className="mt-4 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60"
              >
                {enviando
                  ? "Finalizando venda…"
                  : `Confirmar ${formaSelecionada.nome} · ${formatBRL(totalValor)} (Enter)`}
              </button>

              <p className="mt-3 text-center text-[11px] text-slate-400">
                ← → escolher · Enter confirmar · Esc voltar
              </p>
            </div>
          )}
        </div>
      </div>

      {portalPronto && concluida && createPortal(
        <div id="cupom-print-root" className="hidden">
          <CupomConteudo pedido={concluida} config={config} />
        </div>,
        document.body,
      )}
    </>
  );
}
