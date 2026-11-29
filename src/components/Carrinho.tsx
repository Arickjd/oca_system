"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SalvarProduto } from "@/components/SalvarProduto";
import { CampoNomeCliente } from "@/components/CampoNomeCliente";
import { useFeedback } from "@/components/FeedbackToast";
import { useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/format";
import { imagemDoProduto } from "@/lib/imagensProduto";
import { RentabilidadeProduto } from "./RentabilidadeProduto";
import type { Cliente, FormaPagamento, Produto } from "@/lib/types";

const FORMAS: { valor: FormaPagamento; nome: string }[] = [
  { valor: "pix", nome: "Pix" },
  { valor: "cartao", nome: "Cartão" },
  { valor: "dinheiro", nome: "Dinheiro" },
];

export default function Carrinho({
  produtos,
  modoVendaInicial = false,
}: {
  produtos: Pick<Produto, "id" | "custo_pack" | "preco_pack">[];
  modoVendaInicial?: boolean;
}) {
  const router = useRouter();
  const { avisar } = useFeedback();
  const {
    itens,
    totalValor,
    totalItens,
    atualizarItem,
    definirQuantidade,
    remover,
    limpar,
    carregado,
  } = useCart();

  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [observacao, setObservacao] = useState("");
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(null);
  const [modoFechamento, setModoFechamento] = useState<"orcamento" | "venda">(
    modoVendaInicial ? "venda" : "orcamento"
  );
  const [formaPagamento, setFormaPagamento] = useState<FormaPagamento>("pix");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function finalizar() {
    setEnviando(true);
    setErro(null);
    try {
      const res = await fetch("/api/pedidos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cliente_id: clienteSelecionado?.id,
          cliente_nome: nome,
          telefone,
          observacao,
          ...(modoFechamento === "venda" ? { forma_pagamento: formaPagamento } : {}),
          itens: itens.map((i) => ({
            produto_id: i.produto_id,
            produto_nome: i.nome,
            modo: "pacote",
            pack_quantidade: i.pack_quantidade,
            quantidade: i.quantidade,
            preco_unitario: i.preco_unitario,
          })),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || "Falha ao registrar o pedido.");
      }
      const pedido = await res.json();
      limpar();
      avisar(
        modoFechamento === "venda"
          ? `Venda #${pedido.numero} concluída com sucesso.`
          : `Orçamento #${pedido.numero} gerado com sucesso.`
      );
      router.push(`/orcamento/${pedido.id}`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Erro inesperado.");
      setEnviando(false);
    }
  }

  if (!carregado) {
    return <div className="py-16 text-center text-sm text-slate-400">Carregando…</div>;
  }

  if (itens.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-slate-100 text-slate-400">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            className="h-8 w-8"
          >
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
        </div>
        <div>
          <p className="font-semibold text-slate-800">Seu carrinho está vazio</p>
          <p className="mt-1 text-sm text-slate-500">Adicione produtos do catálogo para montar o pedido.</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href={modoVendaInicial ? "/produtos?modo=venda" : "/categorias"}
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            {modoVendaInicial ? "Escolher produtos" : "Ver catálogo"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-xl font-bold text-slate-900">
          {modoFechamento === "venda" ? "Venda direta" : "Pedido no atacado"}{" "}
          <span className="text-base font-normal text-slate-400">
            ({totalItens} {totalItens === 1 ? "pacote" : "pacotes"})
          </span>
        </h1>
        <Link
          href={modoFechamento === "venda" ? "/produtos?modo=venda" : "/produtos"}
          className="text-sm font-semibold text-slate-700 underline hover:text-slate-900"
        >
          + Adicionar itens
        </Link>
      </div>

      <div className="flex flex-col gap-2.5">
        {itens.map((item) => {
          const subtotal = item.preco_unitario * item.quantidade;
          const original =
            produtos.find((p) => p.id === item.produto_id)?.preco_pack ??
            item.preco_original ??
            item.preco_unitario;
          const temDesconto = Math.round((original - item.preco_unitario) * 100) > 0;
          return (
            <SalvarProduto key={item.produto_id} item={item}>
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
                <div className="flex items-start gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagemDoProduto(item)}
                    alt=""
                    className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 object-cover"
                  />
                  <label className="min-w-0 flex-1">
                    <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      Produto · {item.pack_quantidade} un/pacote
                    </span>
                    <input
                      value={item.nome}
                      onChange={(event) =>
                        atualizarItem(item.produto_id, { nome: event.target.value })
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-900 outline-none transition focus:border-slate-900"
                    />
                  </label>
                  <button
                    type="button"
                    aria-label="Remover"
                    onClick={() => remover(item.produto_id)}
                    className="shrink-0 rounded-lg p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="h-4 w-4"
                    >
                      <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                    </svg>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-slate-500">
                      Valor por pacote
                    </span>
                    <div className="flex items-center rounded-xl border border-slate-200 bg-white transition focus-within:border-slate-900">
                      <span className="pl-3 text-sm text-slate-400">R$</span>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={item.preco_unitario}
                        onChange={(event) =>
                          atualizarItem(item.produto_id, {
                            preco_unitario: Number(event.target.value),
                          })
                        }
                        className="w-full min-w-0 bg-transparent px-2 py-2 text-sm font-semibold tabular-nums text-slate-900 outline-none"
                      />
                    </div>
                  </label>

                  <div className="flex items-end justify-between gap-3 sm:contents">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-slate-500">
                        Quantidade
                      </span>
                      <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50">
                        <button
                          type="button"
                          aria-label="Diminuir"
                          onClick={() =>
                            definirQuantidade(item.produto_id, item.quantidade - 1)
                          }
                          className="grid h-9 w-9 place-items-center text-lg font-bold text-slate-700 transition hover:bg-slate-200/70 active:scale-90 rounded-l-xl"
                        >
                          −
                        </button>
                        <input
                          aria-label="Quantidade de pacotes"
                          type="number"
                          inputMode="numeric"
                          min="1"
                          step="1"
                          value={item.quantidade}
                          onChange={(event) =>
                            atualizarItem(item.produto_id, {
                              quantidade: Number(event.target.value),
                            })
                          }
                          className="w-12 bg-transparent text-center text-sm font-bold tabular-nums text-slate-900 outline-none"
                        />
                        <button
                          type="button"
                          aria-label="Aumentar"
                          onClick={() =>
                            definirQuantidade(item.produto_id, item.quantidade + 1)
                          }
                          className="grid h-9 w-9 place-items-center text-lg font-bold text-slate-900 transition hover:bg-slate-200/70 active:scale-90 rounded-r-xl"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs text-slate-500">Subtotal</p>
                      <span className="text-base font-bold tabular-nums text-slate-900">
                        {formatBRL(subtotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {(temDesconto || produtos.find((p) => p.id === item.produto_id)?.custo_pack) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {temDesconto && (
                      <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                        Desconto aplicado
                      </span>
                    )}
                    <RentabilidadeProduto
                      venda={item.preco_unitario}
                      custo={produtos.find((p) => p.id === item.produto_id)?.custo_pack}
                    />
                  </div>
                )}
              </div>
            </SalvarProduto>
          );
        })}
      </div>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Dados do cliente</h2>
          <p className="text-xs text-slate-500">
            Opcional. Selecione um cliente cadastrado ou digite apenas o nome.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <label htmlFor="cliente-nome" className="text-xs font-medium text-slate-600">
              Nome
            </label>
            <CampoNomeCliente
              id="cliente-nome"
              valor={nome}
              cliente={clienteSelecionado}
              onChange={(valor) => {
                setNome(valor);
                if (clienteSelecionado) setClienteSelecionado(null);
              }}
              onSelecionar={(cliente) => {
                setNome(cliente.nome);
                setClienteSelecionado(cliente);
                if (cliente.telefone) setTelefone(cliente.telefone);
              }}
              onDesvincular={() => setClienteSelecionado(null)}
              disabled={enviando}
            />
          </div>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Telefone</span>
            <input
              id="cliente-telefone"
              value={telefone}
              onChange={(event) => setTelefone(event.target.value)}
              inputMode="tel"
              placeholder="(00) 00000-0000"
              className="rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-900"
            />
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-slate-600">Observação</span>
          <textarea
            id="cliente-observacao"
            value={observacao}
            onChange={(event) => setObservacao(event.target.value)}
            rows={2}
            placeholder="Ex: entregar pela manhã"
            className="resize-none rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none transition focus:border-slate-900"
          />
        </label>
      </section>

      {/* Tipo de fechamento: Orçamento (pendente) ou Venda direta (recebimento imediato). */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-600">Total do pedido</span>
          <span className="text-2xl font-bold tabular-nums text-slate-900">
            {formatBRL(totalValor)}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1" role="tablist" aria-label="Tipo de registro">
          <button
            type="button"
            role="tab"
            aria-selected={modoFechamento === "orcamento"}
            onClick={() => setModoFechamento("orcamento")}
            className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              modoFechamento === "orcamento"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Gerar orçamento
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={modoFechamento === "venda"}
            onClick={() => setModoFechamento("venda")}
            className={`min-h-10 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
              modoFechamento === "venda"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Venda direta
          </button>
        </div>

        {modoFechamento === "venda" && (
          <div className="anim-dropdown flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
            <span className="text-xs font-semibold text-slate-700">
              Forma de pagamento recebida agora
            </span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Forma de pagamento da venda direta">
              {FORMAS.map((opcao) => (
                <button
                  key={opcao.valor}
                  type="button"
                  aria-pressed={formaPagamento === opcao.valor}
                  onClick={() => setFormaPagamento(opcao.valor)}
                  className={`min-h-10 rounded-xl border px-3 py-2 text-sm font-semibold transition active:scale-[0.98] ${
                    formaPagamento === opcao.valor
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"
                  }`}
                >
                  {opcao.nome}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500">
              A venda será finalizada imediatamente e o estoque controlado será baixado.
            </p>
          </div>
        )}

        {erro && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {erro}
          </p>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button
            type="button"
            disabled={enviando}
            onClick={finalizar}
            className="min-h-12 rounded-xl bg-slate-900 px-5 py-3 text-center text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60"
          >
            {enviando
              ? modoFechamento === "venda"
                ? "Finalizando venda…"
                : "Gerando orçamento…"
              : modoFechamento === "venda"
                ? `Finalizar venda · ${FORMAS.find((f) => f.valor === formaPagamento)?.nome}`
                : "Finalizar e gerar orçamento"}
          </button>
          <Link
            href={modoFechamento === "venda" ? "/produtos?modo=venda" : "/produtos"}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-center text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Continuar adicionando produtos
          </Link>
        </div>
      </section>
    </div>
  );
}
