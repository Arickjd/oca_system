// Gera a imagem PNG do cupom de 80 mm diretamente no navegador (Canvas 2D),
// reproduzindo fielmente o layout impresso em CupomConteudo.tsx.
import type { Config, Pedido } from "./types";
import { formatBRL, formatData } from "./format";
import { formasPagamento } from "./periodoOrcamentos";
import { chavePix, titularPix } from "./pix";
import { descontoTotalPedido } from "./descontos";
import { valorPago, valorRestante } from "./pagamentos";
import { descricaoPacote } from "./descricaoPacote";

const LARGURA = 380;
const PADDING = 16;
const CONTEUDO = LARGURA - PADDING * 2;
const ESCALA = 2;
const FONTE_FAMILIA = '"Courier New", Courier, monospace';

function carregarImagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function quebrarLinhas(ctx: CanvasRenderingContext2D, texto: string, larguraMax: number): string[] {
  const resultado: string[] = [];
  for (const paragrafo of texto.split("\n")) {
    if (!paragrafo) {
      resultado.push("");
      continue;
    }
    const palavras = paragrafo.split(" ");
    let atual = "";
    for (const palavra of palavras) {
      const teste = atual ? `${atual} ${palavra}` : palavra;
      if (ctx.measureText(teste).width <= larguraMax) {
        atual = teste;
      } else {
        if (atual) resultado.push(atual);
        // Quebra palavra muito longa se passar da largura útil.
        if (ctx.measureText(palavra).width > larguraMax) {
          let pedaco = "";
          for (const ch of palavra) {
            if (ctx.measureText(pedaco + ch).width > larguraMax && pedaco) {
              resultado.push(pedaco);
              pedaco = ch;
            } else {
              pedaco += ch;
            }
          }
          atual = pedaco;
        } else {
          atual = palavra;
        }
      }
    }
    if (atual) resultado.push(atual);
  }
  return resultado;
}

interface ImagensCupom {
  logo: HTMLImageElement | null;
  pixIcon: HTMLImageElement | null;
  qrCode: HTMLImageElement | null;
}

function desenharCupom(
  ctx: CanvasRenderingContext2D,
  pedido: Pedido,
  config: Config,
  imagens: ImagensCupom,
  desenhar: boolean
): number {
  const finalizado = pedido.status_pagamento === "finalizado";
  const parcial = pedido.status_pagamento === "parcial";
  const desconto = descontoTotalPedido(pedido);
  let y = PADDING;

  const definirFonte = (tamanho: number) => {
    ctx.font = `700 ${tamanho}px ${FONTE_FAMILIA}`;
    ctx.fillStyle = "#000000";
    ctx.textBaseline = "top";
  };

  const escrever = (
    texto: string,
    tamanho = 13,
    alinhamento: "left" | "center" | "right" = "left",
    margemApos = 3,
    xInicio = PADDING,
    largura = CONTEUDO
  ) => {
    definirFonte(tamanho);
    const alturaLinha = Math.round(tamanho * 1.38);
    const linhas = quebrarLinhas(ctx, texto, largura);
    ctx.textAlign = alinhamento;
    const x =
      alinhamento === "center"
        ? xInicio + largura / 2
        : alinhamento === "right"
          ? xInicio + largura
          : xInicio;
    for (const linha of linhas) {
      if (desenhar) ctx.fillText(linha, x, y);
      y += alturaLinha;
    }
    y += margemApos;
  };

  const linhaDupla = (esquerda: string, direita: string, tamanho = 13, margemApos = 4) => {
    definirFonte(tamanho);
    const alturaLinha = Math.round(tamanho * 1.38);
    const larguraDir = ctx.measureText(direita).width;
    const larguraEsq = Math.max(80, CONTEUDO - larguraDir - 10);
    const linhasEsq = quebrarLinhas(ctx, esquerda, larguraEsq);
    if (desenhar) {
      ctx.textAlign = "left";
      linhasEsq.forEach((linha, idx) => ctx.fillText(linha, PADDING, y + idx * alturaLinha));
      ctx.textAlign = "right";
      ctx.fillText(direita, LARGURA - PADDING, y + (linhasEsq.length - 1) * alturaLinha);
    }
    y += linhasEsq.length * alturaLinha + margemApos;
  };

  const separador = (estilo: "dashed" | "dotted" = "dashed", espacoAntes = 6, espacoApos = 10) => {
    y += espacoAntes;
    if (desenhar) {
      ctx.save();
      ctx.strokeStyle = estilo === "dashed" ? "#000000" : "#999999";
      ctx.lineWidth = 1;
      ctx.setLineDash(estilo === "dashed" ? [5, 4] : [2, 3]);
      ctx.beginPath();
      ctx.moveTo(PADDING, y + 0.5);
      ctx.lineTo(LARGURA - PADDING, y + 0.5);
      ctx.stroke();
      ctx.restore();
    }
    y += espacoApos;
  };

  // Cabeçalho
  if (imagens.logo && imagens.logo.naturalWidth > 0) {
    const larguraLogo = Math.min(180, CONTEUDO);
    const alturaLogo = Math.round((larguraLogo * imagens.logo.naturalHeight) / imagens.logo.naturalWidth);
    if (desenhar) {
      ctx.save();
      ctx.filter = "grayscale(1)";
      ctx.drawImage(imagens.logo, Math.round((LARGURA - larguraLogo) / 2), y, larguraLogo, alturaLogo);
      ctx.restore();
    }
    y += alturaLogo + 8;
  } else {
    escrever(config.distribuidora_nome, 15, "center", 4);
  }
  if (config.endereco) escrever(config.endereco, 12, "center", 4);
  y += 2;
  escrever(finalizado ? "RECIBO DE VENDA" : "ORÇAMENTO", 16, "center", 3);
  escrever(`Nº ${String(pedido.numero).padStart(4, "0")}`, 13, "center", 2);
  escrever(formatData(pedido.created_at), 13, "center", 2);

  // Cliente e responsável
  if (pedido.cliente_nome || pedido.telefone || pedido.criado_por) {
    separador("dashed");
    if (pedido.cliente_nome) escrever(`Cliente: ${pedido.cliente_nome}`, 13, "left", 3);
    if (pedido.telefone) escrever(`Telefone: ${pedido.telefone}`, 13, "left", 3);
    if (pedido.criado_por) escrever(`Responsável: ${pedido.criado_por.nome}`, 13, "left", 2);
  }

  // Itens
  separador("dashed");
  escrever("ITENS", 13, "left", 6);

  pedido.itens.forEach((item, index) => {
    escrever(`${index + 1}. ${item.produto_nome}`, 13, "left", 2);
    const apresentacao = descricaoPacote(item.pack_quantidade);
    if (apresentacao) escrever(apresentacao, 11.5, "left", 2);
    if ((item.desconto_unitario ?? 0) > 0) escrever("Desconto aplicado", 12, "left", 2);
    linhaDupla(
      `${item.quantidade} ${item.modo === "pacote" ? "pct" : "un"} × ${formatBRL(item.preco_unitario)}`,
      formatBRL(item.subtotal),
      13,
      2
    );
    if (index < pedido.itens.length - 1) {
      separador("dotted", 5, 8);
    }
  });

  // Totais e pagamento
  separador("dashed", 8, 10);
  if (desconto > 0) {
    linhaDupla("Desconto:", `-${formatBRL(desconto)}`, 13, 4);
  }
  linhaDupla("TOTAL", formatBRL(pedido.valor_total), 16, 6);
  escrever(
    finalizado ? "Pagamento finalizado" : parcial ? "Recebimento parcial" : "Pagamento pendente",
    13,
    "left",
    3
  );
  if (parcial) {
    escrever(`Já pago: ${formatBRL(valorPago(pedido))} · Falta: ${formatBRL(valorRestante(pedido))}`, 12.5, "left", 3);
  }
  if (finalizado && pedido.forma_pagamento) {
    escrever(`Forma de pagamento: ${formasPagamento[pedido.forma_pagamento]}`, 12.5, "left", 3);
  }
  if (finalizado && pedido.pago_em) {
    escrever(`Pago em: ${formatData(pedido.pago_em)}`, 12.5, "left", 2);
  }

  // Observação
  if (pedido.observacao) {
    separador("dashed");
    escrever("OBSERVAÇÃO", 13, "left", 4);
    escrever(pedido.observacao, 12.5, "left", 2);
  }

  // Bloco Pix (quando pendente/parcial)
  if (!finalizado) {
    y += 10;
    const inicioBox = y;
    const padBox = 12;
    const larguraBox = CONTEUDO - padBox * 2;
    y += padBox;

    // Título com ícone Pix
    definirFonte(14);
    const tituloPix = "Pague com Pix";
    const larguraTexto = ctx.measureText(tituloPix).width;
    const tamIcone = imagens.pixIcon ? 18 : 0;
    const gap = imagens.pixIcon ? 6 : 0;
    const totalTitulo = tamIcone + gap + larguraTexto;
    const xTitulo = PADDING + (CONTEUDO - totalTitulo) / 2;
    if (desenhar) {
      if (imagens.pixIcon) {
        ctx.drawImage(imagens.pixIcon, Math.round(xTitulo), y, tamIcone, tamIcone);
      }
      ctx.textAlign = "left";
      ctx.fillText(tituloPix, xTitulo + tamIcone + gap, y + 2);
    }
    y += Math.max(tamIcone, 20) + 10;

    if (imagens.qrCode && imagens.qrCode.naturalWidth > 0) {
      const tamQr = 156;
      if (desenhar) {
        ctx.drawImage(imagens.qrCode, Math.round((LARGURA - tamQr) / 2), y, tamQr, tamQr);
      }
      y += tamQr + 10;
    }

    escrever(`Chave Pix: ${chavePix}`, 13, "center", 3, PADDING + padBox, larguraBox);
    escrever(titularPix, 12.5, "center", 0, PADDING + padBox, larguraBox);
    y += padBox;

    if (desenhar) {
      ctx.save();
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 1.25;
      ctx.strokeRect(PADDING + 0.5, inicioBox + 0.5, CONTEUDO - 1, y - inicioBox - 1);
      ctx.restore();
    }
  }

  // Rodapé
  separador("dashed", 10, 10);
  escrever("Obrigado pela preferência!", 13, "center", 2);

  return y + PADDING;
}

export async function gerarCupomImagem(pedido: Pedido, config: Config): Promise<File> {
  if (typeof document === "undefined") {
    throw new Error("A imagem do cupom só pode ser gerada no navegador.");
  }
  await document.fonts?.ready?.catch(() => undefined);

  const pendente = pedido.status_pagamento !== "finalizado";
  const [logo, pixIcon, qrCode] = await Promise.all([
    carregarImagem("/logo.png"),
    pendente ? carregarImagem("/pix/icon_pix_black.jpg") : Promise.resolve(null),
    pendente ? carregarImagem("/pix/qrcode_pix.png") : Promise.resolve(null),
  ]);
  const imagens: ImagensCupom = { logo, pixIcon, qrCode };

  // Primeira passagem: mede altura exata.
  const medidor = document.createElement("canvas");
  medidor.width = LARGURA;
  medidor.height = 100;
  const ctxMedidor = medidor.getContext("2d");
  if (!ctxMedidor) throw new Error("Não foi possível preparar a imagem do cupom.");
  const altura = Math.ceil(desenharCupom(ctxMedidor, pedido, config, imagens, false));

  // Segunda passagem: renderiza PNG em alta resolução (2x).
  const canvas = document.createElement("canvas");
  canvas.width = LARGURA * ESCALA;
  canvas.height = altura * ESCALA;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível gerar a imagem do cupom.");

  ctx.scale(ESCALA, ESCALA);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, LARGURA, altura);
  desenharCupom(ctx, pedido, config, imagens, true);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Não foi possível exportar a imagem do cupom.");

  return new File([blob], `cupom-oca${pedido.numero}.png`, { type: "image/png" });
}
