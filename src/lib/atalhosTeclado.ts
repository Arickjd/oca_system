export interface AtalhoTeclado {
  tecla: string;
  destino: string;
}

export const ATALHOS_TECLADO: readonly AtalhoTeclado[] = [
  { tecla: "F1", destino: "/home" },
  { tecla: "F2", destino: "/produtos?modo=venda" },
  { tecla: "F9", destino: "/clientes" },
] as const;

export function resolverAtalhoTeclado(evento: {
  key: string;
  ctrlKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  repeat?: boolean;
}): AtalhoTeclado | undefined {
  if (evento.repeat || evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) {
    return undefined;
  }
  const tecla = evento.key.toUpperCase();
  return ATALHOS_TECLADO.find(atalho => atalho.tecla === tecla);
}
