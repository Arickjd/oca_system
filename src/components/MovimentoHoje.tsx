"use client";

import Link from "next/link";
import { useState } from "react";
import { formatBRL } from "@/lib/format";

interface CartaoMovimento {
  href: string;
  titulo: string;
  quantidade: number;
  valor: number;
  ponto: string;
  barra: string;
}

function ValorOculto() {
  return (
    <span
      aria-label="Valor oculto"
      className="inline-flex h-[1.25em] items-center gap-1 align-middle"
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-slate-400" />
      <span aria-hidden="true" className="size-1.5 rounded-full bg-slate-400" />
      <span aria-hidden="true" className="size-1.5 rounded-full bg-slate-400" />
      <span aria-hidden="true" className="size-1.5 rounded-full bg-slate-400" />
      <span aria-hidden="true" className="size-1.5 rounded-full bg-slate-400" />
    </span>
  );
}

export function MovimentoHoje({
  usuarioId,
  ocultoInicial,
  itens,
  parciaisQuantidade,
  parciaisTotal,
}: {
  usuarioId: string;
  ocultoInicial: boolean;
  itens: CartaoMovimento[];
  parciaisQuantidade: number;
  parciaisTotal: number;
}) {
  const [oculto, setOculto] = useState(ocultoInicial);

  function alternar() {
    const proximo = !oculto;
    setOculto(proximo);
    try {
      const chave = `oca_valores_home_${usuarioId}`;
      // Cookie de sessão: mantém a escolha enquanto navega e volta para oculto ao reabrir o navegador.
      document.cookie = proximo
        ? `${chave}=0; path=/; max-age=0; SameSite=Lax`
        : `${chave}=1; path=/; SameSite=Lax`;
    } catch {
      /* ignore */
    }
  }

  return (
    <section aria-labelledby="movimento-hoje">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 id="movimento-hoje" className="text-base font-bold text-slate-900">
            Movimento de hoje
          </h2>
          <span className="text-[11px] text-slate-500">Horário de Brasília</span>
        </div>
        <button
          type="button"
          onClick={alternar}
          aria-pressed={!oculto}
          aria-label={oculto ? "Mostrar valores em reais" : "Ocultar valores em reais"}
          className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 active:scale-95"
        >
          {oculto ? (
            <>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              Mostrar
            </>
          ) : (
            <>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                <line x1="2" x2="22" y1="2" y2="22" />
              </svg>
              Ocultar
            </>
          )}
        </button>
      </div>

      <div id="conteudo-movimento-hoje">
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {itens.map(({ href, titulo, quantidade, valor, ponto, barra }) => (
            <Link
              key={href}
              href={href}
              className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:p-5"
            >
              <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${barra}`} />
              <div className="flex min-h-8 items-start justify-between gap-2 text-xs font-semibold text-slate-600 sm:min-h-0 sm:text-sm">
                <span className="flex items-center gap-1.5">
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${ponto}`} />
                  {titulo}
                </span>
                <span aria-hidden="true" className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700">
                  →
                </span>
              </div>
              <strong className="mt-2.5 text-2xl leading-none tabular-nums text-slate-900 sm:text-3xl">
                {quantidade}
              </strong>
              <span className="mt-1.5 text-xs font-medium tabular-nums text-slate-600 sm:text-sm">
                {oculto ? <ValorOculto /> : formatBRL(valor)}
              </span>
            </Link>
          ))}
        </div>

        {parciaisQuantidade > 0 && (
          <Link
            href="/orcamentos/recebimento-parcial"
            className="group mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm transition hover:border-slate-300 hover:bg-slate-50"
          >
            <span className="flex min-w-0 items-center gap-2 text-slate-700">
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-amber-600" />
              <span className="truncate">
                <strong className="font-semibold text-slate-900">{parciaisQuantidade}</strong>{" "}
                {parciaisQuantidade === 1 ? "recebimento parcial aguardando quitação" : "recebimentos parciais aguardando quitação"}
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1.5 font-semibold tabular-nums text-slate-900">
              {oculto ? <ValorOculto /> : formatBRL(parciaisTotal)}
              <span aria-hidden="true" className="text-slate-400 transition-transform group-hover:translate-x-0.5">→</span>
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
