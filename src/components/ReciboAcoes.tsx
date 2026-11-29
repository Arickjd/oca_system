"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { CupomConteudo } from "./CupomConteudo";
import { useFeedback } from "./FeedbackToast";
import { gerarCupomImagem } from "@/lib/cupomImagem";
import type { Config, Pedido } from "@/lib/types";

export function ReciboAcoes({ pedido, config, podeEditar = false }: { pedido: Pedido; config: Config; podeEditar?: boolean }) {
  const { avisar } = useFeedback();
  const pedidoId = pedido.id;
  const numero = pedido.numero;
  const ehVenda = pedido.status_pagamento === "finalizado";
  const shareTitle = `${config.distribuidora_nome} — ${ehVenda ? "Venda" : "Orçamento"} #${numero}`;

  const [arquivoPdf, setArquivoPdf] = useState<File | null>(null);
  const [arquivoCupom, setArquivoCupom] = useState<File | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [carregandoPdf, setCarregandoPdf] = useState(true);
  const [carregandoCupom, setCarregandoCupom] = useState(true);
  const [compartilhando, setCompartilhando] = useState<"pdf" | "cupom" | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const [preparandoCupom, setPreparandoCupom] = useState(false);
  const [portalPronto, setPortalPronto] = useState(false);

  useEffect(() => { setPortalPronto(true); }, []);

  // Prepara o PDF A4 e a imagem PNG do cupom antecipadamente para permitir
  // o compartilhamento direto no gesto do clique (Web Share API).
  useEffect(() => {
    const controller = new AbortController();
    let cancelado = false;
    setCarregandoPdf(true);
    setCarregandoCupom(true);
    setArquivoPdf(null);
    setArquivoCupom(null);
    setMensagem("");

    fetch("/api/pedidos/" + encodeURIComponent(pedidoId) + "/pdf", { signal: controller.signal, cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw new Error("Não foi possível gerar o PDF. Tente novamente.");
        const blob = await res.blob();
        if (!blob.type.includes("application/pdf")) throw new Error("O arquivo recebido não é um PDF.");
        if (!controller.signal.aborted) setArquivoPdf(new File([blob], "oca" + numero + ".pdf", { type: "application/pdf" }));
      })
      .catch(error => { if (!controller.signal.aborted) setMensagem(error.message || "Falha ao gerar PDF."); })
      .finally(() => { if (!controller.signal.aborted) setCarregandoPdf(false); });

    gerarCupomImagem(pedido, config)
      .then(imagem => { if (!cancelado) setArquivoCupom(imagem); })
      .catch(error => { if (!cancelado) setMensagem(error instanceof Error ? error.message : "Falha ao preparar a imagem do cupom."); })
      .finally(() => { if (!cancelado) setCarregandoCupom(false); });

    return () => { cancelado = true; controller.abort(); };
  }, [pedidoId, numero, pedido, config, tentativa]);

  // Imprime o cupom na própria página: o conteúdo fica em um portal oculto,
  // visível apenas durante a impressão (regra em globals.css).
  async function imprimirCupom() {
    setPreparandoCupom(true);
    setMensagem("");
    document.documentElement.classList.add("imprimindo-cupom");
    try {
      await document.fonts.ready;
      const cupom = document.getElementById("cupom-conteudo");
      if (!cupom) throw new Error("Não foi possível preparar o cupom.");
      await Promise.all([...cupom.querySelectorAll("img")].map(img => img.decode().catch(() => undefined)));
      let estilo = document.getElementById("cupom-tamanho-pagina");
      if (!estilo) {
        estilo = document.createElement("style");
        estilo.id = "cupom-tamanho-pagina";
        document.head.appendChild(estilo);
      }
      estilo.textContent = "@page { size: 72mm 297mm; margin: 0; }";
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.print();
    } catch (error) {
      setMensagem(error instanceof Error ? error.message : "Não foi possível imprimir o cupom.");
    } finally {
      document.documentElement.classList.remove("imprimindo-cupom");
      document.getElementById("cupom-tamanho-pagina")?.remove();
      setPreparandoCupom(false);
    }
  }

  function baixarArquivo(file: File, rotulo: string) {
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url; link.download = file.name;
    document.body.appendChild(link); link.click(); link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    avisar(`${rotulo} (${file.name}) baixado.`);
  }

  async function compartilharArquivo(tipo: "pdf" | "cupom") {
    const file = tipo === "cupom" ? arquivoCupom : arquivoPdf;
    if (!file || compartilhando) return;
    const titulo = tipo === "cupom" ? `Cupom #${numero} — ${config.distribuidora_nome}` : shareTitle;
    const rotulo = tipo === "cupom" ? "Imagem do cupom" : "PDF";

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      setCompartilhando(tipo); setMensagem("");
      try {
        await navigator.share({ files: [file], title: titulo });
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError"))
          setMensagem(`Não foi possível compartilhar. Baixe a ${rotulo.toLowerCase()} e envie no WhatsApp.`);
      } finally { setCompartilhando(null); }
    } else {
      baixarArquivo(file, rotulo);
      setMensagem(
        tipo === "cupom"
          ? "Imagem do cupom baixada. Envie o arquivo PNG direto na conversa do WhatsApp."
          : "PDF baixado. Abra o WhatsApp e anexe o arquivo como documento na conversa."
      );
    }
  }

  const btn = "flex-1 min-w-[125px] inline-flex items-center justify-center rounded-xl px-3.5 py-2.5 text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50";
  const falhouAlgum = (!carregandoPdf && !arquivoPdf) || (!carregandoCupom && !arquivoCupom);

  return (
    <>
      <div className="no-print flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={preparandoCupom} onClick={imprimirCupom} className={btn + " bg-slate-900 text-white hover:bg-slate-800"}>
            {preparandoCupom ? "Preparando cupom…" : "Imprimir cupom"}
          </button>
          <button
            type="button"
            disabled={!arquivoCupom || compartilhando !== null}
            onClick={() => compartilharArquivo("cupom")}
            className={btn + " border border-slate-300 bg-white text-slate-900 hover:border-slate-900 hover:bg-slate-50"}
          >
            {carregandoCupom ? "Preparando cupom…" : compartilhando === "cupom" ? "Enviando cupom…" : "Enviar cupom"}
          </button>
          <button
            type="button"
            disabled={!arquivoPdf || compartilhando !== null}
            onClick={() => compartilharArquivo("pdf")}
            className={btn + " bg-emerald-700 text-white hover:bg-emerald-800"}
          >
            {carregandoPdf ? "Preparando PDF…" : compartilhando === "pdf" ? "Compartilhando…" : "Enviar PDF (WhatsApp)"}
          </button>
          {podeEditar && (
            <Link
              href={`/orcamento/${pedido.id}/editar?retorno=${encodeURIComponent(`/orcamento/${pedido.id}`)}`}
              className={btn + " border border-slate-300 bg-white text-slate-900 hover:border-slate-900 hover:bg-slate-50"}
            >
              Editar
            </Link>
          )}
          <Link href="/produtos" className={btn + " border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"}>
            Novo pedido
          </Link>
        </div>
        {mensagem && <p className="text-xs text-slate-600" role="status">{mensagem}</p>}
        {falhouAlgum && (
          <button type="button" onClick={() => setTentativa(n => n + 1)} className="self-start text-sm font-medium underline">
            Tentar gerar arquivos novamente
          </button>
        )}
      </div>

      {preparandoCupom && (
        <div className="no-print anim-overlay fixed inset-0 z-[70] grid place-items-center bg-slate-950/35 p-4" role="status" aria-live="polite">
          <div className="anim-modal flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-xl">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" aria-hidden="true" />
            <span className="text-sm font-medium text-slate-800">Preparando cupom…</span>
          </div>
        </div>
      )}

      {portalPronto && createPortal(
        <div id="cupom-print-root" className="hidden">
          <CupomConteudo pedido={pedido} config={config} />
        </div>,
        document.body
      )}
    </>
  );
}
