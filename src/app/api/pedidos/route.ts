import { verificarAcessoApi, obterSessao } from "@/lib/auth-servidor";
import { NextRequest, NextResponse } from "next/server";
import { getCliente, getPedidos, createPedido, finalizarPagamento, registrarAuditoria, type NovoItem } from "@/lib/db";
import { formatBRL } from "@/lib/format";
import { formasPagamento } from "@/lib/periodoOrcamentos";
import { alvoDoPedido } from "@/lib/auditoria";
import { revalidarHistorico } from "@/lib/revalidarHistorico";
import type { FormaPagamento } from "@/lib/types";

export const dynamic = "force-dynamic";

const FORMAS_VALIDAS: FormaPagamento[] = ["pix", "cartao", "dinheiro"];

// O responsável pelo orçamento vem da sessão, nunca de um nome enviado pelo cliente.
export async function GET() {
  const negado = await verificarAcessoApi(); if (negado) return negado;
  const pedidos = await getPedidos();
  return NextResponse.json(pedidos);
}

export async function POST(req: NextRequest) {
  const negado = await verificarAcessoApi(); if (negado) return negado;
  const sessao = await obterSessao();
  if (!sessao) return NextResponse.json({ error: "Entre novamente." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const itensRaw = Array.isArray(body?.itens) ? body.itens : [];

  const formaDireta: FormaPagamento | undefined =
    body?.forma_pagamento === undefined || body?.forma_pagamento === null || body?.forma_pagamento === ""
      ? undefined
      : FORMAS_VALIDAS.includes(body.forma_pagamento as FormaPagamento)
        ? (body.forma_pagamento as FormaPagamento)
        : undefined;

  if (body?.forma_pagamento !== undefined && body?.forma_pagamento !== null && body?.forma_pagamento !== "" && !formaDireta) {
    return NextResponse.json({ error: "Selecione Pix, cartão ou dinheiro para finalizar a venda direta." }, { status: 400 });
  }

  if (["cliente_id", "cliente_nome", "telefone", "observacao"].some(key => body?.[key] !== undefined && typeof body[key] !== "string") ||
      itensRaw.some((it: Record<string, unknown>) => !it ||
        typeof it.produto_id !== "string" || !it.produto_id.trim() ||
        typeof it.produto_nome !== "string" || !it.produto_nome.trim() ||
        typeof it.quantidade !== "number" || !Number.isSafeInteger(it.quantidade) || it.quantidade < 1 ||
        typeof it.pack_quantidade !== "number" || !Number.isSafeInteger(it.pack_quantidade) || it.pack_quantidade < 1 ||
        typeof it.preco_unitario !== "number" || !Number.isFinite(it.preco_unitario) || it.preco_unitario < 0 ||
        !Number.isSafeInteger(Math.round(it.preco_unitario * it.quantidade * 100)))) {
    return NextResponse.json({ error: "Revise os itens: nome obrigatório, preço válido e quantidades inteiras positivas." }, { status: 400 });
  }

  const itens: NovoItem[] = itensRaw
    .map((it: Record<string, unknown>) => ({
      produto_id: String(it?.produto_id ?? ""),
      produto_nome: String(it?.produto_nome ?? "Produto"),
      modo: "pacote" as const,
      pack_quantidade: Math.max(
        1,
        Math.trunc(Number(it?.pack_quantidade) || 1)
      ),
      quantidade: Math.max(1, Number(it?.quantidade) || 1),
      preco_unitario: Number(it?.preco_unitario) || 0,
    }))
    .filter((it: NovoItem) => it.preco_unitario >= 0);

  if (itens.length === 0) {
    return NextResponse.json(
      { error: "O pedido precisa ter pelo menos um item." },
      { status: 400 }
    );
  }

  try {
    const clienteId = typeof body?.cliente_id === "string" ? body.cliente_id.trim() : "";
    const cliente = clienteId ? await getCliente(clienteId) : undefined;
    if (clienteId && !cliente) {
      return NextResponse.json({ error: "O cliente selecionado não existe mais. Escolha outro ou digite apenas o nome." }, { status: 400 });
    }
    const quem = { id: sessao.usuario.id, nome: sessao.usuario.nome };
    const criado = await createPedido({
      cliente_id: clienteId || undefined,
      cliente_nome: typeof body?.cliente_nome === "string" && body.cliente_nome.trim() ? body.cliente_nome : cliente?.nome,
      telefone: typeof body?.telefone === "string" && body.telefone.trim() ? body.telefone : cliente?.telefone,
      observacao: body?.observacao,
      criado_por: quem,
      itens,
    });

    if (formaDireta) {
      const finalizado = (await finalizarPagamento(criado.id, formaDireta, criado.revisao ?? 0, quem)) ?? criado;
      await registrarAuditoria({
        usuario: quem,
        acao: "pagamento.total",
        titulo: "Venda direta registrada",
        alvo: alvoDoPedido(finalizado),
        resumo: `${formatBRL(finalizado.valor_total)} via ${formasPagamento[formaDireta]} · ${finalizado.itens.length} produto(s)`,
        detalhes: [
          { rotulo: "Cliente", valor: finalizado.cliente_nome || "não informado" },
          { rotulo: "Produtos", valor: String(finalizado.itens.length) },
          { rotulo: "Total", valor: formatBRL(finalizado.valor_total) },
          { rotulo: "Forma", valor: formasPagamento[formaDireta] },
          { rotulo: "Registrado por", valor: sessao.usuario.nome },
        ],
      });
      revalidarHistorico();
      return NextResponse.json(finalizado, { status: 201 });
    }

    await registrarAuditoria({
      usuario: quem,
      acao: "pedido.criado",
      titulo: "Orçamento criado",
      alvo: alvoDoPedido(criado),
      resumo: `${formatBRL(criado.valor_total)} · ${criado.itens.length} produto(s)`,
      detalhes: [
        { rotulo: "Cliente", valor: criado.cliente_nome || "não informado" },
        { rotulo: "Produtos", valor: String(criado.itens.length) },
        { rotulo: "Total", valor: formatBRL(criado.valor_total) },
        { rotulo: "Criado por", valor: sessao.usuario.nome },
      ],
    });

    revalidarHistorico();
    return NextResponse.json(criado, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Não foi possível registrar o orçamento. Tente novamente." }, { status: 500 });
  }
}
