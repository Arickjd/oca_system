import { SiteHeader } from "@/components/SiteHeader";
import { CartBar } from "@/components/CartBar";
import { getConfig } from "@/lib/config";
import { getPedidosAbertos } from "@/lib/db";
import { separarHistorico } from "@/lib/historicoOrcamentos";
import { avisosRecebimento } from "@/lib/avisos";
import { exigirSessao } from "@/lib/auth-servidor";

// O rodapé lê o banco: carrinho também precisa renderizar por requisição.
// Não consultar tabelas durante o build, antes da migração inicial.
export const dynamic = "force-dynamic";

export default async function LojaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { usuario } = await exigirSessao();
  const [config, pedidos] = await Promise.all([getConfig(), getPedidosAbertos()]);
  const { abertos, parciais } = separarHistorico(pedidos);
  return (
    <div className="min-h-dvh flex flex-col">
      <SiteHeader usuario={usuario.nome} admin={usuario.papel === "admin"} contagens={{ abertos: abertos.length, parciais: parciais.length }} avisos={avisosRecebimento(pedidos)} />
      <main className="flex-1 w-full max-w-3xl mx-auto px-3 py-4">
        {children}
      </main>
      <footer className="no-print border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <p className="font-semibold text-slate-700">
          {config.distribuidora_nome}
        </p>
        {config.distribuidora_contato && <p>{config.distribuidora_contato}</p>}
      </footer>
      <CartBar />
    </div>
  );
}
