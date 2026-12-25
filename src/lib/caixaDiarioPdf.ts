import { jsPDF } from "jspdf";
import type { Config } from "./types";
import type { FormaCaixa, ResumoCaixaDiario } from "./caixaDiario";
import { formatBRL, formatData } from "./format";
import { dataCurta } from "./periodoOrcamentos";

const LARGURA = 72;
const MARGEM = 2.5;
const CONTEUDO = LARGURA - MARGEM * 2;
const FONTE = "courier";

function formaCurta(forma: FormaCaixa): string {
  if (forma === "dinheiro") return "Din";
  if (forma === "pix") return "Pix";
  if (forma === "cartao") return "Car";
  return "---";
}

// Cupom de fechamento diário em bobina de 80 mm (72 mm de área útil), com altura ajustada ao conteúdo.
function desenhar(
  doc: jsPDF,
  resumo: ResumoCaixaDiario,
  config: Config,
  logo: Uint8Array | null,
  emitidoEm: string,
) {
  let y = 5.5;
  const alturaLinha = (tamanho: number) => tamanho * 0.38 + 0.85;

  const paragrafo = (
    valor: string,
    tamanho = 8,
    estilo: "normal" | "bold" = "normal",
    alinhamento: "left" | "center" | "right" = "left",
    extra = 0,
  ) => {
    doc.setFont(FONTE, estilo).setFontSize(tamanho).setTextColor(0, 0, 0);
    const linhas: string[] = doc.splitTextToSize(valor, CONTEUDO);
    for (const linha of linhas) {
      const x = alinhamento === "center" ? LARGURA / 2 : alinhamento === "right" ? LARGURA - MARGEM : MARGEM;
      doc.text(linha, x, y, { align: alinhamento });
      y += alturaLinha(tamanho);
    }
    y += extra;
  };

  const linhaPar = (
    esquerda: string,
    direita: string,
    tamanho = 8,
    estiloEsquerda: "normal" | "bold" = "normal",
    estiloDireita: "normal" | "bold" = estiloEsquerda,
    extra = 0.6,
  ) => {
    doc.setFont(FONTE, estiloEsquerda).setFontSize(tamanho).setTextColor(0, 0, 0);
    doc.text(esquerda, MARGEM, y);
    doc.setFont(FONTE, estiloDireita).setFontSize(tamanho).setTextColor(0, 0, 0);
    doc.text(direita, LARGURA - MARGEM, y, { align: "right" });
    y += alturaLinha(tamanho) + extra;
  };

  const separadorTracejado = (extra = 2) => {
    doc.setDrawColor(0, 0, 0).setLineWidth(0.2).setLineDashPattern([1, 1], 0);
    doc.line(MARGEM, y, LARGURA - MARGEM, y);
    doc.setLineDashPattern([], 0);
    y += extra + 1.2;
  };

  const separadorSolido = (espessura = 0.4, extra = 2.2) => {
    doc.setDrawColor(0, 0, 0).setLineWidth(espessura).setLineDashPattern([], 0);
    doc.line(MARGEM, y, LARGURA - MARGEM, y);
    y += extra + 1.2;
  };

  // Cabeçalho + faixa invertida de título
  if (logo) {
    try {
      const imagem = doc.getImageProperties(logo);
      const larguraLogo = Math.min(34, (19 * imagem.width) / imagem.height);
      const alturaLogo = (larguraLogo * imagem.height) / imagem.width;
      doc.addImage(logo, "PNG", (LARGURA - larguraLogo) / 2, y, larguraLogo, alturaLogo);
      y += alturaLogo + 2;
    } catch { /* segue sem logo */ }
  } else {
    paragrafo(config.distribuidora_nome, 9.5, "bold", "center", 0.5);
  }
  if (config.endereco) paragrafo(config.endereco, 6.8, "normal", "center", 1);

  const alturaFaixa = 6.2;
  doc.setFillColor(0, 0, 0);
  doc.rect(MARGEM, y, CONTEUDO, alturaFaixa, "F");
  doc.setFont(FONTE, "bold").setFontSize(8.8).setTextColor(255, 255, 255);
  doc.text("RESUMO DIÁRIO DE CAIXA", LARGURA / 2, y + 4.2, { align: "center" });
  doc.setTextColor(0, 0, 0);
  y += alturaFaixa + 2.5;

  // Bloco de metadados
  separadorTracejado(1.4);
  linhaPar("OPERADOR", resumo.usuario.nome, 8, "normal", "bold", 0.4);
  linhaPar("DATA REF.", dataCurta(resumo.dia), 8, "normal", "bold", 0.4);
  linhaPar("EMITIDO", formatData(emitidoEm), 7.2, "normal", "normal", 0.6);
  separadorSolido(0.45, 2);

  // Entradas por forma de pagamento
  paragrafo("ENTRADAS POR FORMA", 7.5, "bold", "left", 1.2);
  for (const item of resumo.porForma) {
    linhaPar(`${item.rotulo} (${item.quantidade})`, formatBRL(item.total), 8.2, "normal", "bold", 0.7);
  }

  // Quadro destacado de Total Recebido
  y += 1;
  const alturaBoxTotal = 12.2;
  doc.setDrawColor(0, 0, 0).setLineWidth(0.45);
  doc.rect(MARGEM, y, CONTEUDO, alturaBoxTotal, "S");
  doc.setFont(FONTE, "bold").setFontSize(7.2).setTextColor(0, 0, 0);
  doc.text("TOTAL RECEBIDO", MARGEM + 2, y + 4);
  const rotuloQtd =
    resumo.quantidadeRecebimentos === 1
      ? "1 recebimento"
      : `${resumo.quantidadeRecebimentos} recebimentos`;
  doc.setFont(FONTE, "normal").setFontSize(7.2);
  doc.text(rotuloQtd, MARGEM + 2, y + 9.6);
  doc.setFont(FONTE, "bold").setFontSize(11.5);
  doc.text(formatBRL(resumo.totalRecebido), LARGURA - MARGEM - 2, y + 9.8, { align: "right" });
  y += alturaBoxTotal + 2.6;

  // Detalhamento operacional
  const temDetalhes =
    resumo.quantidadeVendas > 0 ||
    resumo.quantidadeParciais > 0 ||
    resumo.quantidadeQuitacoes > 0 ||
    resumo.descontosConcedidos > 0;
  if (temDetalhes) {
    if (resumo.quantidadeVendas > 0) {
      linhaPar("Vendas integrais", String(resumo.quantidadeVendas), 7.3, "normal", "normal", 0.3);
    }
    if (resumo.quantidadeParciais > 0) {
      linhaPar("Recebimentos parciais", String(resumo.quantidadeParciais), 7.3, "normal", "normal", 0.3);
    }
    if (resumo.quantidadeQuitacoes > 0) {
      linhaPar("Quitações de parciais", String(resumo.quantidadeQuitacoes), 7.3, "normal", "normal", 0.3);
    }
    if (resumo.descontosConcedidos > 0) {
      linhaPar("Descontos concedidos", `-${formatBRL(resumo.descontosConcedidos)}`, 7.3, "normal", "normal", 0.4);
    }
  }

  // Quadro tracejado para em aberto (não recebido)
  if (resumo.orcamentosAbertosHoje.quantidade > 0) {
    y += 1;
    const alturaAberto = 9.8;
    doc.setDrawColor(0, 0, 0).setLineWidth(0.25).setLineDashPattern([1, 1], 0);
    doc.rect(MARGEM, y, CONTEUDO, alturaAberto, "S");
    doc.setLineDashPattern([], 0);
    doc.setFont(FONTE, "bold").setFontSize(6.8);
    doc.text("EM ABERTO HOJE (NÃO RECEBIDO)", MARGEM + 2, y + 3.6);
    const qtdTxt = `${resumo.orcamentosAbertosHoje.quantidade} ${
      resumo.orcamentosAbertosHoje.quantidade === 1 ? "orçamento" : "orçamentos"
    }`;
    doc.setFont(FONTE, "normal").setFontSize(7.5);
    doc.text(qtdTxt, MARGEM + 2, y + 7.8);
    doc.setFont(FONTE, "bold").setFontSize(7.8);
    doc.text(formatBRL(resumo.orcamentosAbertosHoje.valorRestante), LARGURA - MARGEM - 2, y + 7.8, { align: "right" });
    y += alturaAberto + 2;
  }

  const truncar = (texto: string, larguraMax: number) => {
    if (doc.getTextWidth(texto) <= larguraMax) return texto;
    let corte = texto;
    while (corte.length > 1 && doc.getTextWidth(`${corte}.`) > larguraMax) {
      corte = corte.slice(0, -1);
    }
    return `${corte.trimEnd()}.`;
  };

  // Lançamentos do dia (uma linha compacta por recebimento)
  separadorTracejado(1.8);
  paragrafo("LANÇAMENTOS DO DIA", 7.5, "bold", "left", 1);
  if (!resumo.lancamentos.length) {
    paragrafo("Nenhum recebimento registrado neste dia.", 7.3, "normal", "center", 1.5);
  } else {
    for (const item of resumo.lancamentos) {
      const valorTexto = formatBRL(item.valor);
      const formaTexto = `${formaCurta(item.forma)}${item.tipo !== "venda" ? "*" : ""}`;

      doc.setFont(FONTE, "bold").setFontSize(7.2).setTextColor(0, 0, 0);
      const larguraValor = doc.getTextWidth(valorTexto);
      doc.text(valorTexto, LARGURA - MARGEM, y, { align: "right" });

      doc.setFont(FONTE, "normal").setFontSize(6.6);
      const xForma = LARGURA - MARGEM - larguraValor - 1.8;
      const larguraForma = doc.getTextWidth(formaTexto);
      doc.text(formaTexto, xForma, y, { align: "right" });

      doc.setFont(FONTE, "bold").setFontSize(7.2);
      const larguraDescMax = Math.max(12, xForma - larguraForma - MARGEM - 1.8);
      doc.text(truncar(`#${item.numero} ${item.cliente}`, larguraDescMax), MARGEM, y);

      y += alturaLinha(7.2) + 0.5;
    }
    if (resumo.quantidadeParciais > 0 || resumo.quantidadeQuitacoes > 0) {
      y += 0.6;
      paragrafo("* recebimento parcial ou quitação", 6.5, "normal", "left", 0.4);
    }
  }

  // Rodapé com assinatura
  y += 1;
  separadorSolido(0.45, 5.5);
  doc.setDrawColor(0, 0, 0).setLineWidth(0.3).line(MARGEM + 4, y, LARGURA - MARGEM - 4, y);
  y += 3.6;
  paragrafo(`Conferência: ${resumo.usuario.nome}`, 7.6, "bold", "center", 0.6);
  paragrafo("Documento interno de conferência", 6.5, "normal", "center");
  return y;
}

export function gerarCaixaDiarioPdf(
  resumo: ResumoCaixaDiario,
  config: Config,
  logo: Uint8Array | null,
  emitidoEm = new Date().toISOString(),
) {
  const medidor = new jsPDF({ unit: "mm", format: [LARGURA, 2000] });
  const fim = desenhar(medidor, resumo, config, logo, emitidoEm);
  const altura = Math.max(95, Math.ceil(fim + 3));
  const doc = new jsPDF({ unit: "mm", format: [LARGURA, altura], compress: true });
  desenhar(doc, resumo, config, logo, emitidoEm);
  return new Uint8Array(doc.output("arraybuffer"));
}
