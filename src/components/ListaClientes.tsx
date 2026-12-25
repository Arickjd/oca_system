"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Cliente } from "@/lib/types";
import { clienteCombina } from "@/lib/clientes";
import { corDoCliente, iniciaisCliente } from "@/lib/corCliente";
import { formatBRL } from "@/lib/format";

export interface ClienteResumo extends Cliente {
  pedidos: number;
  vendas: number;
  total: number;
}

export function ListaClientes({
  clientes,
  buscaInicial = "",
}: {
  clientes: ClienteResumo[];
  buscaInicial?: string;
}) {
  const [busca, setBusca] = useState(buscaInicial);

  const filtrados = useMemo(
    () => (busca.trim() ? clientes.filter((c) => clienteCombina(c, busca)) : clientes),
    [clientes, busca]
  );

  return (
    <>
      <div className="relative">
        <svg
          aria-hidden="true"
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
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome, telefone ou documento…"
          aria-label="Buscar clientes"
          className="min-h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-10 py-2.5 text-sm outline-none transition focus:border-slate-900"
        />
        {busca && (
          <button
            type="button"
            aria-label="Limpar busca"
            onClick={() => setBusca("")}
            className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </div>

      <p className="text-xs font-medium text-slate-500" role="status">
        {filtrados.length} {filtrados.length === 1 ? "cliente" : "clientes"}
        {busca.trim() ? ` para “${busca.trim()}”` : ""}
      </p>

      {!filtrados.length ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-6">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M22 11h-6" />
            </svg>
          </span>
          <h2 className="mt-3 font-semibold text-slate-900">
            {busca.trim() ? "Nenhum cliente encontrado" : "Nenhum cliente cadastrado"}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {busca.trim()
              ? "Tente outro nome, telefone ou documento."
              : "Cadastre quem compra com frequência para agilizar o pedido e acompanhar o histórico."}
          </p>
          {!busca.trim() && (
            <Link
              href="/clientes/novo"
              className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
            >
              Cadastrar cliente
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {filtrados.map((cliente, indice) => {
            const cor = corDoCliente(cliente);
            return (
              <Link
                key={cliente.id}
                href={`/clientes/${cliente.id}`}
                style={{ animationDelay: `${Math.min(indice, 8) * 30}ms` }}
                className={`anim-entrada group flex flex-col rounded-2xl border p-4 shadow-xs transition duration-150 hover:-translate-y-0.5 hover:shadow-md ${cor.card}`}
              >
                <div className="flex items-start gap-3">
                  <span className={`grid size-10 shrink-0 place-items-center rounded-xl border text-xs font-bold tracking-tight transition ${cor.avatar}`}>
                    {iniciaisCliente(cliente.nome)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate text-sm text-slate-900">{cliente.nome}</strong>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {cliente.telefone || "Telefone não informado"}
                      {cliente.documento ? ` · ${cliente.documento}` : ""}
                    </p>
                  </div>
                  <span aria-hidden="true" className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700">
                    →
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-3 border-t border-black/10 pt-2 text-xs">
                  <span className="text-slate-600">
                    {cliente.pedidos
                      ? `${cliente.pedidos} ${cliente.pedidos === 1 ? "orçamento" : "orçamentos"}`
                      : "Sem compras registradas"}
                  </span>
                  {cliente.vendas ? (
                    <strong className="tabular-nums text-slate-900">{formatBRL(cliente.total)}</strong>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
