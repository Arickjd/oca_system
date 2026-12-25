"use client";

import Link from "next/link";
import { useState } from "react";
import type { ResumoCaixaDiario } from "@/lib/caixaDiario";
import { formatBRL } from "@/lib/format";
import { dataCurta } from "@/lib/periodoOrcamentos";

export function RelatorioCaixaDiario({ resumo }: { resumo: ResumoCaixaDiario }) {
  const [baixando, setBaixando] = useState(false);
  const [erro, setErro] = useState("");

  async function baixar() {
    setBaixando(true);
    setErro("");
    try {
      const res = await fetch(`/api/relatorios/caixa-diario?data=${encodeURIComponent(resumo.dia)}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível gerar o resumo do caixa.");
      }
      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `caixa-${resumo.usuario.id}-${resumo.dia}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Falha ao baixar o resumo do caixa.");
    } finally {
      setBaixando(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900">Resumo diário do caixa</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Caixa de <strong className="font-semibold text-slate-700">{resumo.usuario.nome}</strong> em{" "}
            <strong className="font-semibold text-slate-700">{dataCurta(resumo.dia)}</strong>.
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-medium text-slate-500">Total recebido</p>
          <strong className="text-lg font-bold tabular-nums text-slate-900">
            {formatBRL(resumo.totalRecebido)}
          </strong>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {resumo.porForma.slice(0, 3).map(item => (
          <div key={item.forma} className="rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2">
            <p className="text-[11px] font-medium text-slate-500">
              {item.rotulo} ({item.quantidade})
            </p>
            <strong className="mt-0.5 block text-xs font-bold tabular-nums text-slate-900 sm:text-sm">
              {formatBRL(item.total)}
            </strong>
          </div>
        ))}
      </div>

      <p className="mt-2.5 text-xs text-slate-500">
        {resumo.quantidadeRecebimentos}{" "}
        {resumo.quantidadeRecebimentos === 1 ? "recebimento registrado" : "recebimentos registrados"} por{" "}
        {resumo.usuario.nome} neste dia
        {resumo.orcamentosAbertosHoje.quantidade > 0
          ? ` · ${resumo.orcamentosAbertosHoje.quantidade} ${resumo.orcamentosAbertosHoje.quantidade === 1 ? "orçamento aberto" : "orçamentos abertos"} (${formatBRL(resumo.orcamentosAbertosHoje.valorRestante)})`
          : "."}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={`/relatorios/caixa-diario?data=${encodeURIComponent(resumo.dia)}`}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98]"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
            <rect x="6" y="14" width="12" height="8" />
          </svg>
          Imprimir cupom
        </Link>
        <button
          type="button"
          disabled={baixando}
          onClick={baixar}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          {baixando ? "Gerando PDF…" : "Baixar cupom (PDF)"}
        </button>
      </div>
      {erro && <p role="alert" className="mt-2 text-sm text-red-700">{erro}</p>}
    </section>
  );
}
