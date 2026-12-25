"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Pedido } from "@/lib/types";
import {
  filtrarPedidosClientePorPeriodo,
  filtrarPedidosClientePorTipo,
  formatarMesAno,
  MESES_CURTOS,
  mesesComRegistros,
  resumoPedidosCliente,
  type FiltroPeriodoCliente,
  type FiltroTipoCliente,
} from "@/lib/historicoCliente";
import { formatBRL, formatData } from "@/lib/format";
import { formasPagamento } from "@/lib/periodoOrcamentos";
import { valorRestante } from "@/lib/pagamentos";

const badge = (pedido: { status_pagamento?: string }) =>
  pedido.status_pagamento === "finalizado"
    ? "bg-slate-100 text-slate-800"
    : pedido.status_pagamento === "parcial"
      ? "bg-amber-100 text-amber-900"
      : "bg-slate-100 text-slate-700";

const rotulo = (pedido: { status_pagamento?: string; forma_pagamento?: keyof typeof formasPagamento }) =>
  pedido.status_pagamento === "finalizado"
    ? `Venda${pedido.forma_pagamento ? ` · ${formasPagamento[pedido.forma_pagamento]}` : ""}`
    : pedido.status_pagamento === "parcial"
      ? "Recebimento parcial"
      : "Orçamento";

export function ClienteDetalhes({
  pedidos,
  observacao,
  hoje,
}: {
  pedidos: Pedido[];
  observacao?: string;
  hoje: string;
}) {
  const anoAtual = Number(hoje.slice(0, 4)) || new Date().getFullYear();
  const mesAtual = hoje.slice(0, 7);

  const [periodo, setPeriodo] = useState<FiltroPeriodoCliente>({ tipo: "todos" });
  const [tipo, setTipo] = useState<FiltroTipoCliente>("todos");
  const [seletorAberto, setSeletorAberto] = useState(false);
  const [anoVisualizado, setAnoVisualizado] = useState(anoAtual);
  const seletorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!seletorAberto) return;
    function aoClicarFora(event: PointerEvent) {
      if (seletorRef.current && !seletorRef.current.contains(event.target as Node)) {
        setSeletorAberto(false);
      }
    }
    function aoTeclar(event: KeyboardEvent) {
      if (event.key === "Escape") setSeletorAberto(false);
    }
    document.addEventListener("pointerdown", aoClicarFora);
    window.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("pointerdown", aoClicarFora);
      window.removeEventListener("keydown", aoTeclar);
    };
  }, [seletorAberto]);

  const mesesAtivos = useMemo(() => mesesComRegistros(pedidos), [pedidos]);
  const pedidosNoPeriodo = useMemo(
    () => filtrarPedidosClientePorPeriodo(pedidos, periodo, hoje),
    [pedidos, periodo, hoje],
  );
  const resumo = useMemo(() => resumoPedidosCliente(pedidosNoPeriodo), [pedidosNoPeriodo]);
  const visiveis = useMemo(
    () => filtrarPedidosClientePorTipo(pedidosNoPeriodo, tipo),
    [pedidosNoPeriodo, tipo],
  );

  function alternarTipo(alvo: "orcamentos" | "vendas") {
    setTipo(atual => (atual === alvo ? "todos" : alvo));
  }

  function selecionarMes(mes: string) {
    setPeriodo({ tipo: "mes", mes });
    setSeletorAberto(false);
  }

  function abrirSeletorMes() {
    if (!seletorAberto && periodo.tipo === "mes") {
      const anoDoMes = Number(periodo.mes.slice(0, 4));
      if (Number.isFinite(anoDoMes)) setAnoVisualizado(anoDoMes);
    }
    setSeletorAberto(valor => !valor);
  }

  const mesSelecionado = periodo.tipo === "mes" ? periodo.mes : null;
  const orcamentosAtivo = tipo === "orcamentos";
  const vendasAtivo = tipo === "vendas";

  const descricaoPeriodo =
    periodo.tipo === "hoje"
      ? "Hoje"
      : periodo.tipo === "mes"
        ? formatarMesAno(periodo.mes)
        : "Todos os registros";

  const tituloFiltroAtivo =
    tipo === "orcamentos"
      ? "Mostrando somente orçamentos"
      : tipo === "vendas"
        ? "Mostrando somente vendas"
        : "Orçamentos e vendas vinculados a este cadastro, mais recentes primeiro.";

  return (
    <>
      {/* Filtro de período */}
      <section
        ref={seletorRef}
        aria-label="Filtrar período dos registros do cliente"
        className="anim-entrada relative rounded-2xl border border-slate-200 bg-white p-3 shadow-xs"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={periodo.tipo === "todos"}
            onClick={() => { setPeriodo({ tipo: "todos" }); setSeletorAberto(false); }}
            className={`inline-flex min-h-10 items-center rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] sm:text-sm ${
              periodo.tipo === "todos"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Todos
          </button>

          <button
            type="button"
            aria-pressed={periodo.tipo === "hoje"}
            onClick={() => { setPeriodo({ tipo: "hoje" }); setSeletorAberto(false); }}
            className={`inline-flex min-h-10 items-center rounded-xl px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] sm:text-sm ${
              periodo.tipo === "hoje"
                ? "bg-slate-900 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Hoje
          </button>

          {/* Gatilho do seletor de mês estilizado */}
          <button
            type="button"
            aria-expanded={seletorAberto}
            aria-haspopup="dialog"
            onClick={abrirSeletorMes}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition active:scale-[0.98] sm:text-sm ${
              periodo.tipo === "mes"
                ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                : seletorAberto
                  ? "border-slate-900 bg-white text-slate-900 shadow-xs"
                  : "border-slate-200 bg-slate-100 text-slate-700 hover:border-slate-300 hover:bg-slate-200"
            }`}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0">
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <path d="M16 2v4M8 2v4M3 10h18" />
            </svg>
            <span>{mesSelecionado ? formatarMesAno(mesSelecionado, true) : "Selecionar mês"}</span>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`size-3.5 shrink-0 transition-transform duration-150 ${seletorAberto ? "rotate-180" : ""}`}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          <span className="ml-auto hidden text-xs font-medium text-slate-500 sm:inline">
            {descricaoPeriodo}
          </span>
        </div>

        {seletorAberto && (
          <div
            role="dialog"
            aria-label="Escolher mês"
            className="anim-dropdown absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/10 sm:inset-x-auto sm:left-3 sm:w-72"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <button
                type="button"
                aria-label="Ano anterior"
                onClick={() => setAnoVisualizado(ano => ano - 1)}
                className="grid size-8 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <strong className="text-sm font-bold tabular-nums text-slate-900">{anoVisualizado}</strong>
              <button
                type="button"
                aria-label="Próximo ano"
                onClick={() => setAnoVisualizado(ano => ano + 1)}
                className="grid size-8 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-3 gap-1.5">
              {MESES_CURTOS.map((nomeMes, indice) => {
                const chave = `${anoVisualizado}-${String(indice + 1).padStart(2, "0")}`;
                const selecionado = mesSelecionado === chave;
                const ehMesAtual = mesAtual === chave;
                const temDados = mesesAtivos.has(chave);
                return (
                  <button
                    key={chave}
                    type="button"
                    onClick={() => selecionarMes(chave)}
                    className={`relative flex min-h-10 flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      selecionado
                        ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                        : temDados
                          ? ehMesAtual
                            ? "border-slate-400 bg-slate-50 text-slate-900 hover:border-slate-900"
                            : "border-slate-200 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50"
                          : ehMesAtual
                            ? "border-slate-300 bg-white text-slate-600 hover:bg-slate-50"
                            : "border-transparent bg-slate-50/70 text-slate-400 hover:border-slate-200 hover:bg-slate-100 hover:text-slate-700"
                    }`}
                  >
                    <span>{nomeMes}</span>
                    {temDados && (
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 size-1 rounded-full ${selecionado ? "bg-amber-400" : "bg-amber-500"}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
              <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
                com registros
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => selecionarMes(mesAtual)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-200"
                >
                  Este mês
                </button>
                <button
                  type="button"
                  onClick={() => setSeletorAberto(false)}
                  className="text-xs font-medium text-slate-500 hover:text-slate-800"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Cards estatísticos (Orçamentos e Vendas clicáveis para filtrar) */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          type="button"
          aria-pressed={orcamentosAtivo}
          onClick={() => alternarTipo("orcamentos")}
          className={`group cursor-pointer rounded-2xl border p-3 text-left transition duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:p-3.5 ${
            orcamentosAtivo
              ? "border-slate-900 bg-slate-900 text-white shadow-md ring-2 ring-slate-900/15"
              : "border-slate-300 bg-white shadow-xs hover:-translate-y-0.5 hover:border-slate-900 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <p className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide sm:text-[11px] ${orcamentosAtivo ? "text-slate-300" : "text-slate-600"}`}>
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-amber-500" />
              Orçamentos
            </p>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold transition sm:text-[10px] ${
                orcamentosAtivo
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 group-hover:bg-slate-900 group-hover:text-white"
              }`}
            >
              {orcamentosAtivo ? "Ativo ×" : "Filtrar"}
            </span>
          </div>
          <p className={`mt-2 text-2xl font-bold tabular-nums ${orcamentosAtivo ? "text-white" : "text-slate-900"}`}>
            {resumo.orcamentos.length}
          </p>
          <p className={`mt-0.5 text-[11px] ${orcamentosAtivo ? "text-slate-300" : "text-slate-500"}`}>
            {orcamentosAtivo ? "toque para ver todos" : "toque para filtrar"}
          </p>
        </button>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3 shadow-xs sm:p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-amber-900/80 sm:text-[11px]">Total a receber</p>
          <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
            {formatBRL(resumo.totalAReceber)}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-900/75">
            {resumo.totalAReceber > 0 ? "saldo em aberto" : "nenhum saldo pendente"}
          </p>
        </div>

        <button
          type="button"
          aria-pressed={vendasAtivo}
          onClick={() => alternarTipo("vendas")}
          className={`group cursor-pointer rounded-2xl border p-3 text-left transition duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:p-3.5 ${
            vendasAtivo
              ? "border-slate-900 bg-slate-900 text-white shadow-md ring-2 ring-slate-900/15"
              : "border-slate-300 bg-white shadow-xs hover:-translate-y-0.5 hover:border-slate-900 hover:shadow-md"
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <p className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide sm:text-[11px] ${vendasAtivo ? "text-slate-300" : "text-slate-600"}`}>
              <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-emerald-600" />
              Vendas
            </p>
            <span
              className={`inline-flex shrink-0 items-center rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold transition sm:text-[10px] ${
                vendasAtivo
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 group-hover:bg-slate-900 group-hover:text-white"
              }`}
            >
              {vendasAtivo ? "Ativo ×" : "Filtrar"}
            </span>
          </div>
          <p className={`mt-2 text-2xl font-bold tabular-nums ${vendasAtivo ? "text-white" : "text-slate-900"}`}>
            {resumo.vendas.length}
          </p>
          <p className={`mt-0.5 text-[11px] ${vendasAtivo ? "text-slate-300" : "text-slate-500"}`}>
            {vendasAtivo ? "toque para ver todos" : "toque para filtrar"}
          </p>
        </button>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-3.5">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-[11px]">Total comprado</p>
          <p className="mt-2 text-xl font-bold tabular-nums text-slate-900 sm:text-2xl">
            {formatBRL(resumo.totalComprado)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">somente vendas finalizadas</p>
        </div>
      </div>

      {observacao && (
        <div className="anim-entrada rounded-2xl border border-slate-200 bg-white p-4" style={{ animationDelay: "120ms" }}>
          <h2 className="text-sm font-semibold text-slate-800">Observação</h2>
          <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{observacao}</p>
        </div>
      )}

      {/* Histórico */}
      <section aria-labelledby="historico-cliente" className="anim-entrada" style={{ animationDelay: "160ms" }}>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="historico-cliente" className="text-lg font-bold text-slate-900">
              Histórico{" "}
              <span className="text-sm font-medium text-slate-500">
                ({visiveis.length})
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {tituloFiltroAtivo}
              {periodo.tipo !== "todos" ? ` · ${descricaoPeriodo}` : ""}
            </p>
          </div>
          {(tipo !== "todos" || periodo.tipo !== "todos") && (
            <button
              type="button"
              onClick={() => { setTipo("todos"); setPeriodo({ tipo: "todos" }); }}
              className="text-xs font-semibold text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {!visiveis.length ? (
          <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center">
            <p className="font-semibold text-slate-800">
              {!pedidos.length
                ? "Nenhum orçamento vinculado ainda"
                : tipo === "orcamentos"
                  ? "Nenhum orçamento em aberto neste período"
                  : tipo === "vendas"
                    ? "Nenhuma venda finalizada neste período"
                    : "Nenhum registro encontrado neste período"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {!pedidos.length
                ? "Ao fechar um orçamento e selecionar este cliente, o histórico aparece aqui."
                : "Ajuste o período ou clique em Limpar filtros para ver todos os registros."}
            </p>
            {!pedidos.length ? (
              <Link
                href="/produtos"
                className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Criar orçamento
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => { setTipo("todos"); setPeriodo({ tipo: "todos" }); }}
                className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
              >
                Mostrar todos os registros
              </button>
            )}
          </div>
        ) : (
          <div className="mt-3 flex flex-col gap-2">
            {visiveis.map(pedido => {
              const ehParcial = pedido.status_pagamento === "parcial";
              const restante = ehParcial ? valorRestante(pedido) : 0;
              return (
                <Link
                  key={pedido.id}
                  href={`/orcamento/${pedido.id}`}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-sm text-slate-900">
                        {pedido.status_pagamento === "finalizado" ? "Venda" : "Orçamento"} #{pedido.numero}
                      </strong>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge(pedido)}`}>
                        {rotulo(pedido)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatData(pedido.created_at)} · {pedido.itens.length}{" "}
                      {pedido.itens.length === 1 ? "produto" : "produtos"}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <strong className="block text-sm tabular-nums text-slate-900">
                      {formatBRL(pedido.valor_total)}
                    </strong>
                    {ehParcial ? (
                      <span className="block text-[11px] font-semibold tabular-nums text-amber-800">
                        Falta {formatBRL(restante)}
                      </span>
                    ) : (
                      <span aria-hidden="true" className="text-xs text-slate-400 transition-transform group-hover:translate-x-0.5">
                        →
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
