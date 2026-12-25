"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { resolverAtalhoTeclado } from "@/lib/atalhosTeclado";

export function AtalhosTeclado() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    function aoTeclar(event: KeyboardEvent) {
      if (event.defaultPrevented || pathname === "/") return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], dialog[open]')) return;
      const atalho = resolverAtalhoTeclado(event);
      if (!atalho) return;
      event.preventDefault();
      const atual = `${window.location.pathname}${window.location.search}`;
      if (atual !== atalho.destino) {
        router.push(atalho.destino);
      }
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [pathname, router]);

  return null;
}
