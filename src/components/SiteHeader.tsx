"use client";

import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/format";
import { dataCurta } from "@/lib/periodoOrcamentos";
import type { AvisoRecebimento } from "@/lib/avisos";

const tomPrazo = {
  atraso: "text-red-700",
  hoje: "text-amber-800",
  proximo: "text-amber-700",
  futuro: "text-slate-500",
} as const;

function AbasOrcamentos({ pathname, contagens }: {
  pathname: string; contagens?: { abertos: number; parciais: number };
}) {
  const searchParams = useSearchParams();
  const periodo = searchParams.get("periodo");
  const filtroAbertos = pathname === "/orcamentos" && searchParams.get("situacao") === "abertos";
  const filtroParcial = pathname.startsWith("/orcamentos/recebimento-parcial");

  const hrefAbertos = filtroAbertos
    ? (periodo ? `/orcamentos?periodo=${encodeURIComponent(periodo)}` : "/orcamentos")
    : (periodo ? `/orcamentos?situacao=abertos&periodo=${encodeURIComponent(periodo)}` : "/orcamentos?situacao=abertos");

  const abas = [
    {
      href: hrefAbertos,
      nome: "Em aberto",
      quantidade: contagens?.abertos ?? 0,
      ativo: filtroAbertos,
      titulo: filtroAbertos ? "Remover filtro e ver todos os orçamentos" : "Filtrar somente orçamentos em aberto",
    },
    {
      href: filtroParcial ? "/orcamentos" : "/orcamentos/recebimento-parcial",
      nome: "Recebimento parcial",
      quantidade: contagens?.parciais ?? 0,
      ativo: filtroParcial,
      titulo: filtroParcial ? "Remover filtro e ver todos os orçamentos" : "Filtrar somente recebimentos parciais",
    },
  ];

  return (
    <nav aria-label="Filtrar situação dos orçamentos" className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-none sm:overflow-visible">
      {abas.map(aba => (
        <Link
          key={aba.nome}
          href={aba.href}
          title={aba.titulo}
          aria-current={aba.ativo ? "page" : undefined}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-semibold transition sm:px-2.5 sm:text-xs ${
            aba.ativo ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          {aba.nome}
          <span
            aria-label={`${aba.quantidade} ${aba.nome}`}
            className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
              aba.ativo ? "bg-white/20 text-white" : "bg-slate-100 text-slate-700"
            }`}
          >
            {aba.quantidade}
          </span>
        </Link>
      ))}
    </nav>
  );
}

export function SiteHeader({ usuario, admin, contagens, avisos = [] }: {
  usuario: string; admin: boolean; contagens?: { abertos: number; parciais: number }; avisos?: AvisoRecebimento[];
}) {
  const { totalItens } = useCart();
  const pathname = usePathname();
  const [abrirAvisos, setAbrirAvisos] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const mostrarAbas = pathname === "/orcamentos" || pathname.startsWith("/orcamentos/");
  const mostrarAvisos = pathname === "/home";
  const atrasados = avisos.filter(aviso => aviso.prazo.tom === "atraso").length;

  useEffect(() => {
    setAbrirAvisos(false);
  }, [pathname]);

  useEffect(() => {
    if (!abrirAvisos) return;
    function aoClicarFora(evento: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(evento.target as Node)) {
        setAbrirAvisos(false);
      }
    }
    function aoTeclar(evento: KeyboardEvent) {
      if (evento.key === "Escape") setAbrirAvisos(false);
    }
    document.addEventListener("mousedown", aoClicarFora);
    window.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      window.removeEventListener("keydown", aoTeclar);
    };
  }, [abrirAvisos]);

  const links = [
    { href: "/orcamentos", nome: "Orçamentos", ativo: pathname === "/orcamentos" || pathname.startsWith("/orcamentos/") || pathname.startsWith("/orcamento/") },
    { href: "/vendas", nome: "Vendas", ativo: pathname === "/vendas" || pathname.startsWith("/vendas/") },
    { href: "/relatorios", nome: "Relatórios", ativo: pathname === "/relatorios" || pathname.startsWith("/relatorios/") },
  ];

  return (
    <header ref={headerRef} className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
      <div className="max-w-3xl mx-auto grid grid-cols-[1fr_auto] items-center gap-x-1 gap-y-2 px-2 py-2 min-[400px]:h-20 min-[400px]:grid-cols-[auto_minmax(0,1fr)_auto] min-[400px]:py-0 sm:h-16 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-2 sm:px-3">
        <Link href="/home" aria-label="Ir para a página inicial" className="order-1 min-w-0 justify-self-start rounded-lg transition hover:opacity-85 min-[400px]:order-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/WHITE_ICON.jpg"
            alt="OCA Distribuidora"
            className="h-12 w-16 max-w-none object-contain sm:h-9 sm:w-auto"
          />
        </Link>

        <nav aria-label="Navegação principal" className="order-3 col-span-2 flex max-w-full items-center justify-center justify-self-center gap-0.5 rounded-xl bg-slate-100 p-1 min-[400px]:order-none min-[400px]:col-span-1">
          {links.map(link => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.ativo ? "page" : undefined}
              className={`whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold tracking-tight transition duration-150 min-[400px]:px-1.5 sm:px-3 sm:tracking-normal ${
                link.ativo
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              {link.nome}
            </Link>
          ))}
        </nav>

        <div className="order-2 flex items-center justify-self-end gap-2 min-[400px]:order-none">
          <Link
            href="/produtos"
            aria-label="Montar pedido"
            title="Montar pedido"
            className="inline-flex shrink-0 items-center rounded-full border border-slate-200 bg-slate-100 p-2 text-slate-800 transition hover:border-slate-300 hover:bg-slate-200 active:scale-95"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Link>
          <Link
            href="/carrinho"
            aria-label="Ver carrinho"
            className="relative inline-flex items-center gap-2 rounded-full bg-slate-900 p-2 text-sm font-medium text-white transition hover:bg-slate-800 active:scale-95 sm:px-4"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
            >
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            <span className="hidden sm:inline">Carrinho</span>
            {totalItens > 0 && (
              <span
                key={totalItens}
                className="anim-pop absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-amber-600 px-1 text-[11px] font-bold tabular-nums text-white"
              >
                {totalItens}
              </span>
            )}
          </Link>
        </div>
      </div>

      <div className="mx-auto flex max-w-3xl items-center gap-2 border-t border-slate-100 px-3 py-1.5 text-slate-500 sm:gap-3">
        {mostrarAbas && (
          <Suspense fallback={null}>
            <AbasOrcamentos pathname={pathname} contagens={contagens} />
          </Suspense>
        )}
        {mostrarAvisos && (
          <button
            type="button"
            onClick={() => setAbrirAvisos(valor => !valor)}
            aria-expanded={abrirAvisos}
            aria-label={`Avisos de recebimento (${avisos.length})`}
            title="Avisos de recebimento"
            className={`relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg border transition active:scale-95 ${
              atrasados
                ? "border-red-300 bg-red-50 text-red-700 hover:bg-red-100"
                : avisos.length > 0
                  ? "border-slate-300 bg-slate-50 text-slate-800 hover:bg-slate-100"
                  : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800"
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-4">
              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10.3 21a2 2 0 0 0 3.4 0" />
            </svg>
            {avisos.length > 0 && (
              <span className={`absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full px-1 text-[9px] font-bold tabular-nums text-white ${atrasados ? "bg-red-600" : "bg-slate-900"}`}>
                {avisos.length}
              </span>
            )}
          </button>
        )}
        <div className="ml-auto flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-2">
          <span className="truncate text-[11px] sm:text-xs">
            <span className="hidden sm:inline">Usuário: </span>
            <strong className="font-semibold text-slate-800">{usuario}</strong>
          </span>
          {admin && (
            <span className="hidden shrink-0 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 min-[380px]:inline sm:px-2">
              Admin
            </span>
          )}
          <form action="/api/auth/logout" method="post">
            <button className="shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 sm:px-3 sm:py-1 sm:text-xs">
              Sair
            </button>
          </form>
        </div>
      </div>

      {mostrarAvisos && abrirAvisos && (
        <div className="anim-dropdown absolute inset-x-0 top-full z-40 px-3">
          <div className="mx-auto max-w-3xl rounded-b-2xl border border-t-0 border-slate-200 bg-white p-3.5 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recebimentos com prazo</p>
              <Link href="/orcamentos/recebimento-parcial" onClick={() => setAbrirAvisos(false)} className="text-xs font-semibold text-slate-700 underline hover:text-slate-900">
                Ver todos
              </Link>
            </div>
            {avisos.length ? (
              <ul className="mt-2 flex max-h-64 flex-col divide-y divide-slate-100 overflow-auto">
                {avisos.map(aviso => (
                  <li key={aviso.id}>
                    <Link
                      href={`/orcamento/${aviso.id}`}
                      onClick={() => setAbrirAvisos(false)}
                      className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 rounded-lg px-2 py-2 transition hover:bg-slate-50"
                    >
                      <span className="min-w-0 text-sm">
                        <strong className="text-slate-900">#{aviso.numero}</strong>{" "}
                        <span className="text-slate-700">{aviso.cliente}</span>
                        <span className={`block text-xs font-medium ${tomPrazo[aviso.prazo.tom]}`}>
                          Receber até {dataCurta(aviso.previsao)} · {aviso.prazo.texto}
                        </span>
                      </span>
                      <strong className="text-sm tabular-nums text-slate-900">{formatBRL(aviso.restante)}</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Nenhum recebimento com prazo definido.</p>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
