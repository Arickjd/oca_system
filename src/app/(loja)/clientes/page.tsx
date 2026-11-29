import Link from "next/link";
import { exigirSessao } from "@/lib/auth-servidor";
import { getClientes, getPedidos } from "@/lib/db";
import { ListaClientes, type ClienteResumo } from "@/components/ListaClientes";

export const dynamic = "force-dynamic";

export default async function ClientesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await exigirSessao();
  const { q } = await searchParams;
  const busca = typeof q === "string" ? q.trim() : "";
  const [clientes, pedidos] = await Promise.all([getClientes(), getPedidos()]);

  const resumo = new Map<string, { pedidos: number; vendas: number; total: number }>();
  for (const pedido of pedidos) {
    if (!pedido.cliente_id) continue;
    const atual = resumo.get(pedido.cliente_id) ?? { pedidos: 0, vendas: 0, total: 0 };
    atual.pedidos += 1;
    if (pedido.status_pagamento === "finalizado") {
      atual.vendas += 1;
      atual.total += pedido.valor_total;
    }
    resumo.set(pedido.cliente_id, atual);
  }

  const lista: ClienteResumo[] = clientes.map(cliente => {
    const dados = resumo.get(cliente.id);
    return {
      ...cliente,
      pedidos: dados?.pedidos ?? 0,
      vendas: dados?.vendas ?? 0,
      total: dados?.total ?? 0,
    };
  });

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Cadastros</p>
            <h1 className="text-2xl font-bold leading-tight text-slate-900">Clientes</h1>
            <p className="mt-0.5 text-sm text-slate-500">Clientes recorrentes, com histórico de orçamentos e vendas.</p>
          </div>
        </div>
        <Link
          href="/clientes/novo"
          className="inline-flex min-h-11 items-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98]"
        >
          + Novo cliente
        </Link>
      </div>

      <ListaClientes clientes={lista} buscaInicial={busca} />
    </section>
  );
}
