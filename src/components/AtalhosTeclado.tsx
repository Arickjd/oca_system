"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { resolverAtalhoTeclado } from "@/lib/atalhosTeclado";

export function AtalhosTeclado() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function aoTeclar(event: KeyboardEvent) {
      if (pathname === "/") return;
      if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;

      const tecla = (event.key || "").toUpperCase();
      // F1 funciona de qualquer lugar do app (inclusive com modal aberto) e bloqueia a ajuda do navegador.
      if (tecla === "F1" || event.code === "F1") {
        event.preventDefault();
        if (!event.repeat && pathname !== "/home") router.push("/home");
        return;
      }

      if (event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return;
      const atalho = resolverAtalhoTeclado(event);
      if (!atalho) return;
      const atual = `${window.location.pathname}${window.location.search}`;
      const jaNaVendaRapida =
        atalho.tecla === "F2" &&
        window.location.pathname === "/produtos" &&
        new URLSearchParams(window.location.search).get("modo") === "venda";
      if (atual === atalho.destino || jaNaVendaRapida) return;
      event.preventDefault();
      router.push(atalho.destino);
    }
    window.addEventListener("keydown", aoTeclar, { capture: true });
    return () => window.removeEventListener("keydown", aoTeclar, { capture: true });
  }, [pathname, router]);

  return null;
}
