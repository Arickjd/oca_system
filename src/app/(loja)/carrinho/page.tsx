import Carrinho from "@/components/Carrinho";
import { getProdutos } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function CarrinhoPage({
  searchParams,
}: {
  searchParams: Promise<{ modo?: string }>;
}) {
  const [{ modo }, produtos] = await Promise.all([searchParams, getProdutos()]);
  return (
    <Carrinho
      produtos={produtos.map(({ id, custo_pack, preco_pack }) => ({
        id,
        custo_pack,
        preco_pack,
      }))}
      modoVendaInicial={modo === "venda"}
    />
  );
}
