"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { FormaPagamento } from "@/lib/types";
import { formatBRL } from "@/lib/format";
import { useFeedback } from "./FeedbackToast";
import { PagamentoParcialForm } from "./PagamentoParcialForm";
import { ConfirmarPagamento } from "./ConfirmarPagamento";

const opcoes: { valor: FormaPagamento; nome: string }[] = [
  { valor: "pix", nome: "Pix" },
  { valor: "cartao", nome: "Cartão" },
  { valor: "dinheiro", nome: "Dinheiro" },
];

// Efetiva a venda direto na lista, sem abrir o orçamento. O toque pede confirmação.
// "Parcial" abre o formulário de recebimento parcial no próprio card.
export function EfetivarPagamento({ id, numero, revisao, restante, parcial = false }: {
  id: string; numero: number; revisao: number; restante: number; parcial?: boolean;
}) {
  const router = useRouter();
  const { avisar } = useFeedback();
  const [salvando, setSalvando] = useState<FormaPagamento | null>(null);
  const [erro, setErro] = useState("");
  const [abrirParcial, setAbrirParcial] = useState(false);
  const [confirmando, setConfirmando] = useState<FormaPagamento | null>(null);

  async function efetivar(forma: FormaPagamento) {
    if (salvando) return;
    setSalvando(forma); setErro("");
    try {
      const res = await fetch(`/api/pedidos/${encodeURIComponent(id)}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ forma_pagamento: forma, revisao }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível efetivar a venda. Tente novamente.");
      }
      const rotulo = opcoes.find(o => o.valor === forma)?.nome ?? forma;
      setConfirmando(null);
      avisar(
        parcial
          ? `Recebimento #${numero} quitado (${formatBRL(restante)} em ${rotulo}).`
          : `Venda #${numero} finalizada (${formatBRL(restante)} em ${rotulo}).`
      );
      router.refresh();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Falha ao efetivar a venda.");
      setSalvando(null);
      setConfirmando(null);
    }
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-2">
      <div role="group" aria-label={`Efetivar orçamento ${numero} com`} className="grid grid-cols-4 gap-1.5">
        {opcoes.map(opcao => (
          <button
            key={opcao.valor}
            type="button"
            disabled={salvando !== null}
            aria-label={`Efetivar orçamento ${numero} com ${opcao.nome}`}
            onClick={() => setConfirmando(opcao.valor)}
            className="min-h-9 rounded-lg border border-slate-300 bg-white px-1 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white active:scale-[0.98] disabled:opacity-60 sm:text-sm"
          >
            {salvando === opcao.valor ? "Salvando…" : opcao.nome}
          </button>
        ))}
        <button
          type="button"
          disabled={salvando !== null}
          aria-expanded={abrirParcial}
          onClick={() => setAbrirParcial(valor => !valor)}
          className={`min-h-9 rounded-lg border px-1 py-1.5 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-60 sm:text-sm ${
            abrirParcial
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-400 hover:bg-slate-100"
          }`}
        >
          Parcial
        </button>
      </div>
      {abrirParcial && <PagamentoParcialForm id={id} restante={restante} revisao={revisao} onFechar={() => setAbrirParcial(false)} />}
      {confirmando && (
        <ConfirmarPagamento
          forma={confirmando}
          valor={restante}
          parcial={parcial}
          ocupado={salvando !== null}
          onConfirmar={() => efetivar(confirmando)}
          onCancelar={() => { if (!salvando) setConfirmando(null); }}
        />
      )}
      {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
    </div>
  );
}
