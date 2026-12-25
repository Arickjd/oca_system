import type { FormaPagamento, Pedido } from "./types";
import { diaLocal, formasPagamento } from "./periodoOrcamentos";
import { descontoTotalPedido } from "./descontos";
import { valorRestante } from "./pagamentos";

export type FormaCaixa = FormaPagamento | "nao_informada";
export type TipoLancamentoCaixa = "venda" | "parcial" | "quitacao";

export interface LancamentoCaixa {
  id: string;
  pedidoId: string;
  numero: number;
  cliente: string;
  tipo: TipoLancamentoCaixa;
  forma: FormaCaixa;
  valor: number;
  em: string;
}

export interface ResumoFormaCaixa {
  forma: FormaCaixa;
  rotulo: string;
  quantidade: number;
  total: number;
}

export interface ResumoCaixaDiario {
  dia: string; // YYYY-MM-DD (Brasília)
  usuario: { id: string; nome: string };
  totalRecebido: number;
  quantidadeRecebimentos: number;
  quantidadeVendas: number;
  quantidadeParciais: number;
  quantidadeQuitacoes: number;
  descontosConcedidos: number;
  porForma: ResumoFormaCaixa[];
  lancamentos: LancamentoCaixa[];
  orcamentosAbertosHoje: {
    quantidade: number;
    valorRestante: number;
  };
}

const ORDEM_FORMAS: FormaPagamento[] = ["dinheiro", "pix", "cartao"];
const centavos = (valor: number) => Math.round(valor * 100);
const reais = (valor: number) => valor / 100;

export function rotuloFormaCaixa(forma: FormaCaixa): string {
  return forma === "nao_informada" ? "Não informada" : formasPagamento[forma];
}

export function rotuloTipoLancamento(tipo: TipoLancamentoCaixa): string {
  if (tipo === "parcial") return "Parcial";
  if (tipo === "quitacao") return "Quitação";
  return "Venda";
}

// Apura tudo o que entrou no caixa de um usuário específico em um determinado dia (fuso de Brasília).
// Considera vendas integrais, recebimentos parciais e quitações efetivamente recebidos por aquele usuário naquele dia.
export function resumoCaixaDiario(
  pedidos: Pedido[],
  usuario: { id: string; nome: string },
  dia = diaLocal(new Date()),
): ResumoCaixaDiario {
  const lancamentos: LancamentoCaixa[] = [];
  let descontosCentavos = 0;
  let abertosQtd = 0;
  let abertosRestanteCentavos = 0;

  for (const pedido of pedidos) {
    if (pedido.excluido_em) continue;

    if (pedido.pagamentos?.length) {
      const ultimoIndice = pedido.pagamentos.length - 1;
      for (let i = 0; i < pedido.pagamentos.length; i++) {
        const pg = pedido.pagamentos[i];
        if (diaLocal(pg.pago_em) !== dia) continue;
        const responsavelId = pg.registrado_por?.id ?? pedido.finalizado_por?.id ?? pedido.criado_por?.id;
        if (responsavelId !== usuario.id) continue;
        const ehQuitacao = pedido.status_pagamento === "finalizado" && i === ultimoIndice;
        lancamentos.push({
          id: pg.id,
          pedidoId: pedido.id,
          numero: pedido.numero,
          cliente: pedido.cliente_nome || "Cliente avulso",
          tipo: ehQuitacao ? "quitacao" : "parcial",
          forma: pg.forma_pagamento,
          valor: pg.valor,
          em: pg.pago_em,
        });
        if (ehQuitacao) descontosCentavos += centavos(descontoTotalPedido(pedido));
      }
    } else if (pedido.status_pagamento === "finalizado") {
      const dataPg = pedido.pago_em || pedido.created_at;
      const responsavelId = pedido.finalizado_por?.id ?? pedido.criado_por?.id;
      if (diaLocal(dataPg) === dia && responsavelId === usuario.id) {
        lancamentos.push({
          id: pedido.id,
          pedidoId: pedido.id,
          numero: pedido.numero,
          cliente: pedido.cliente_nome || "Cliente avulso",
          tipo: "venda",
          forma: pedido.forma_pagamento ?? "nao_informada",
          valor: pedido.valor_total,
          em: dataPg,
        });
        descontosCentavos += centavos(descontoTotalPedido(pedido));
      }
    }

    if (
      pedido.status_pagamento !== "finalizado" &&
      diaLocal(pedido.created_at) === dia &&
      pedido.criado_por?.id === usuario.id
    ) {
      abertosQtd += 1;
      abertosRestanteCentavos += centavos(valorRestante(pedido));
    }
  }

  // Ordem cronológica (fita de caixa).
  lancamentos.sort((a, b) => a.em.localeCompare(b.em) || a.numero - b.numero);

  const acumulado = new Map<FormaCaixa, { quantidade: number; centavos: number }>(
    ORDEM_FORMAS.map(forma => [forma, { quantidade: 0, centavos: 0 }]),
  );

  let totalCentavos = 0;
  let quantidadeVendas = 0;
  let quantidadeParciais = 0;
  let quantidadeQuitacoes = 0;

  for (const item of lancamentos) {
    const valorCent = centavos(item.valor);
    totalCentavos += valorCent;
    if (item.tipo === "venda") quantidadeVendas += 1;
    else if (item.tipo === "parcial") quantidadeParciais += 1;
    else quantidadeQuitacoes += 1;

    const atual = acumulado.get(item.forma) ?? { quantidade: 0, centavos: 0 };
    atual.quantidade += 1;
    atual.centavos += valorCent;
    acumulado.set(item.forma, atual);
  }

  const porForma: ResumoFormaCaixa[] = [...acumulado.entries()]
    .filter(([forma, dados]) => forma !== "nao_informada" || dados.quantidade > 0)
    .map(([forma, dados]) => ({
      forma,
      rotulo: rotuloFormaCaixa(forma),
      quantidade: dados.quantidade,
      total: reais(dados.centavos),
    }));

  return {
    dia,
    usuario: { id: usuario.id, nome: usuario.nome },
    totalRecebido: reais(totalCentavos),
    quantidadeRecebimentos: lancamentos.length,
    quantidadeVendas,
    quantidadeParciais,
    quantidadeQuitacoes,
    descontosConcedidos: reais(descontosCentavos),
    porForma,
    lancamentos,
    orcamentosAbertosHoje: {
      quantidade: abertosQtd,
      valorRestante: reais(abertosRestanteCentavos),
    },
  };
}
