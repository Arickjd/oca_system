import Link from "next/link";
import { notFound } from "next/navigation";
import { exigirSessao } from "@/lib/auth-servidor";
import { getCliente, getPedidos } from "@/lib/db";
import { corDoCliente, iniciaisCliente } from "@/lib/corCliente";
import { formatData } from "@/lib/format";
import { diaLocal } from "@/lib/periodoOrcamentos";
import { ClienteDetalhes } from "@/components/ClienteDetalhes";

export const dynamic = "force-dynamic";

export default async function ClientePage({ params }: { params: Promise<{ id: string }> }) {
  await exigirSessao();
  const { id } = await params;
  const [cliente, todos] = await Promise.all([getCliente(id), getPedidos()]);
  if (!cliente) notFound();
  const pedidos = todos
    .filter(pedido => pedido.cliente_id === cliente.id && !pedido.excluido_em)
    .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.numero - a.numero);
  const cor = corDoCliente(cliente);
  const hoje = diaLocal(new Date());

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="anim-entrada">
        <Link href="/clientes" className="text-sm underline text-slate-600">
          Voltar aos clientes
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className={`grid size-12 shrink-0 place-items-center rounded-2xl border text-base font-bold tracking-tight ${cor.avatar}`}>
              {iniciaisCliente(cliente.nome)}
            </span>
            <div>
              <h1 className="text-2xl font-bold leading-tight text-slate-900">{cliente.nome}</h1>
              <p className="mt-0.5 text-sm text-slate-500">
                {cliente.telefone || "Telefone não informado"}
                {cliente.documento ? ` · ${cliente.documento}` : ""}
              </p>
              <p className="mt-1 text-[11px] text-slate-400">Cadastrado em {formatData(cliente.created_at)}</p>
            </div>
          </div>
          <Link
            href={`/clientes/${cliente.id}/editar`}
            className="inline-flex min-h-10 items-center rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Editar cliente
          </Link>
        </div>
      </div>

      <ClienteDetalhes pedidos={pedidos} observacao={cliente.observacao} hoje={hoje} />
    </section>
  );
}
