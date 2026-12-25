import { exigirSessao } from "@/lib/auth-servidor";
import { getPedidos } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { dataValida, diaLocal } from "@/lib/periodoOrcamentos";
import { resumoCaixaDiario } from "@/lib/caixaDiario";
import { CaixaDiarioCupom } from "@/components/CaixaDiarioCupom";
import { CaixaDiarioAcoes } from "@/components/CaixaDiarioAcoes";
import styles from "@/components/CaixaDiarioCupom.module.css";

export const dynamic = "force-dynamic";

export default async function CaixaDiarioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { usuario } = await exigirSessao();
  const params = await searchParams;
  const dataParam = typeof params.data === "string" ? params.data.trim() : "";
  const dia = dataValida(dataParam) ? dataParam : diaLocal(new Date());

  const [pedidos, config] = await Promise.all([getPedidos(), getConfig()]);
  const resumo = resumoCaixaDiario(pedidos, usuario, dia);
  const emitidoEm = new Date().toISOString();

  return (
    <div className={styles.pagina}>
      <CaixaDiarioAcoes dia={dia} usuarioId={usuario.id} usuarioNome={usuario.nome} />
      <CaixaDiarioCupom resumo={resumo} config={config} emitidoEm={emitidoEm} />
    </div>
  );
}
