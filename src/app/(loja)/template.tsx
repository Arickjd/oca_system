import type { ReactNode } from "react";

// Remonta a cada troca de rota dentro de (loja), aplicando a transição suave de tela.
export default function LojaTemplate({ children }: { children: ReactNode }) {
  return <div className="anim-pagina">{children}</div>;
}
