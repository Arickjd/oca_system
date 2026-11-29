import { revalidatePath } from "next/cache";

export function revalidarHistorico() {
  for (const pagina of ["/home", "/orcamentos", "/orcamentos/recebimento-parcial", "/vendas", "/relatorios"]) revalidatePath(pagina);
}
