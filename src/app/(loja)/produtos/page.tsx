import { getProdutos, getCategorias } from "@/lib/db";
import { getConfig } from "@/lib/config";
import { ProdutosBrowser } from "@/components/ProdutosBrowser";

export const dynamic = "force-dynamic";

export default async function ProdutosPage({
  searchParams,
}: {
  searchParams: Promise<{ categoria?: string; q?: string; modo?: string }>;
}) {
  const { categoria, q, modo } = await searchParams;
  const [produtos, categorias, config] = await Promise.all([
    getProdutos(),
    getCategorias(),
    getConfig(),
  ]);

  return (
    <ProdutosBrowser
      produtos={produtos.filter((p) => p.ativo)}
      categorias={categorias.filter((c) => c.ativo)}
      config={config}
      categoriaInicial={categoria ?? ""}
      buscaInicial={q ?? ""}
      modoVenda={modo === "venda"}
    />
  );
}
