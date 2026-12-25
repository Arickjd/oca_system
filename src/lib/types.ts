// Estruturas de dados do sistema (conforme especificação, seção 6)

export interface Categoria {
  id: string;
  nome: string;
  ativo: boolean;
  created_at: string;
}

export interface Produto {
  id: string;
  codigo?: string;
  nome: string;
  descricao: string;
  preco_pack: number; // preço do fardo/atacado
  custo_pack?: number | null; // custo por pacote; zero/ausente = desconhecido
  excluido_em?: string;
  estoque_atual?: number; // saldo em unidades; ausente = estoque não controlado
  pack_quantidade: number; // qtd de unidades no pacote (ex: 6)
  unidade: string; // unidade de venda: un, caixa, fardo...
  imagem_url: string;
  categoria_id: string;
  ativo: boolean;
  created_at: string;
}

export type ModoVenda = "unidade" | "pacote";

export interface ItemPedido {
  id: string;
  produto_id: string;
  produto_nome: string;
  modo: ModoVenda;
  pack_quantidade?: number;
  quantidade: number;
  preco_unitario: number; // preço registrado no pedido (pedidos antigos podem ser unitários)
  preco_original?: number; // preço de referência congelado para esta venda
  desconto_unitario?: number; // diferença positiva entre preço original e negociado
  subtotal: number;
  custo_unitario?: number | null; // snapshot interno na finalização
}

export type PedidoStatus = "novo" | "em_separacao" | "concluido" | "cancelado";
export type FormaPagamento = "pix" | "cartao" | "dinheiro";
export type StatusPagamento = "pendente" | "parcial" | "finalizado";

// Cada entrada é um recebimento registrado antes da quitação do orçamento.
export interface PagamentoParcial {
  id: string;
  valor: number;
  forma_pagamento: FormaPagamento;
  pago_em: string; // ISO
  registrado_por?: { id: string; nome: string };
}

import type { CorCliente } from "./corCliente";

export interface Cliente {
  id: string;
  nome: string;
  telefone: string;
  documento?: string;
  cor?: CorCliente;
  observacao?: string;
  criado_por?: { id: string; nome: string };
  created_at: string;
  updated_at?: string;
  excluido_em?: string;
}

export interface Pedido {
  id: string;
  numero: number;
  cliente_id?: string;
  cliente_nome: string;
  telefone: string;
  observacao: string;
  criado_por?: { id: string; nome: string };
  itens: ItemPedido[];
  valor_total: number;
  lucro_bruto?: number | null; // desconhecido quando falta algum custo
  status: PedidoStatus;
  status_pagamento?: StatusPagamento;
  forma_pagamento?: FormaPagamento;
  finalizado_por?: Pedido["criado_por"];
  pago_em?: string;
  pagamentos?: PagamentoParcial[]; // recebimentos parciais, na ordem em que entraram
  valor_pago?: number; // espelho da soma de pagamentos, para consultas rápidas
  previsao_recebimento?: string | null; // YYYY-MM-DD: lembrete para receber o restante
  revisao?: number;
  updated_at?: string;
  excluido_em?: string;
  created_at: string;
}

export interface Config {
  distribuidora_nome: string;
  distribuidora_contato: string; // exibição, ex: (89) 99427-0756
  whatsapp: string; // só dígitos, formato internacional para wa.me
  endereco: string;
  pack_padrao: number;
}

// Item do carrinho (lado do cliente)
export interface CartItem {
  produto_id: string;
  nome: string;
  preco_unitario: number;
  preco_original?: number;
  pack_quantidade: number;
  imagem_url: string;
  quantidade: number;
}
