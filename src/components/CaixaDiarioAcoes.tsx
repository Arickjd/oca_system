"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { dataCurta } from "@/lib/periodoOrcamentos";

export function CaixaDiarioAcoes({
  dia,
  usuarioId,
  usuarioNome,
}: {
  dia: string;
  usuarioId: string;
  usuarioNome: string;
}) {
  const router = useRouter();
  const [preparando, setPreparando] = useState(false);
  const [erro, setErro] = useState("");
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [compartilhando, setCompartilhando] = useState(false);
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    const controle = new AbortController();
    setCarregando(true);
    setArquivo(null);
    setErro("");
    setMensagem("");
    fetch(`/api/relatorios/caixa-diario?data=${encodeURIComponent(dia)}`, {
      signal: controle.signal,
      cache: "no-store",
    })
      .then(async res => {
        if (!res.ok) throw new Error("Não foi possível preparar o PDF do cupom.");
        const blob = await res.blob();
        if (!blob.type.includes("application/pdf")) throw new Error("O arquivo recebido não é um PDF.");
        if (!controle.signal.aborted) {
          setArquivo(new File([blob], `caixa-${usuarioId}-${dia}.pdf`, { type: "application/pdf" }));
        }
      })
      .catch(error => {
        if (!controle.signal.aborted) {
          setErro(error instanceof Error ? error.message : "Falha ao preparar o cupom.");
        }
      })
      .finally(() => {
        if (!controle.signal.aborted) setCarregando(false);
      });
    return () => controle.abort();
  }, [dia, usuarioId]);

  async function imprimir(ajustarAoConteudo = false) {
    setPreparando(true);
    setErro("");
    try {
      await document.fonts.ready;
      const cupom = document.getElementById("cupom-conteudo");
      if (!cupom) throw new Error("Não foi possível preparar o cupom.");
      await Promise.all([...cupom.querySelectorAll("img")].map(img => img.decode().catch(() => undefined)));
      const altura = ajustarAoConteudo
        ? Math.min(3276, Math.max(80, Math.ceil((cupom.getBoundingClientRect().height * 25.4) / 96) + 2))
        : 297;
      let estilo = document.getElementById("cupom-tamanho-pagina");
      if (!estilo) {
        estilo = document.createElement("style");
        estilo.id = "cupom-tamanho-pagina";
        document.head.appendChild(estilo);
      }
      estilo.textContent = `@page { size: 72mm ${altura}mm; margin: 0; }`;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.print();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível abrir a impressão.");
    } finally {
      setPreparando(false);
    }
  }

  function baixar() {
    if (!arquivo) return;
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement("a");
    link.href = url;
    link.download = arquivo.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    setMensagem("Cupom em PDF baixado.");
  }

  async function compartilhar() {
    if (!arquivo || compartilhando) return;
    if (navigator.share && navigator.canShare?.({ files: [arquivo] })) {
      setCompartilhando(true);
      setMensagem("");
      try {
        await navigator.share({
          files: [arquivo],
          title: `Caixa ${usuarioNome} - ${dataCurta(dia)}`,
        });
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError")) {
          setMensagem("Não foi possível compartilhar. Use o botão Baixar cupom (PDF).");
        }
      } finally {
        setCompartilhando(false);
      }
    } else {
      baixar();
    }
  }

  return (
    <section className="no-print mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/relatorios" className="text-sm font-medium text-slate-600 underline hover:text-slate-900">
          ← Voltar aos relatórios
        </Link>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          Data:
          <input
            type="date"
            value={dia}
            onChange={event => {
              if (event.target.value) {
                router.push(`/relatorios/caixa-diario?data=${encodeURIComponent(event.target.value)}`);
              }
            }}
            className="min-h-9 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 outline-none focus:border-slate-900"
          />
        </label>
      </div>

      <h2 className="mt-3 text-lg font-bold text-slate-900">
        Resumo de caixa · {usuarioNome} ({dataCurta(dia)})
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        Formato de cupom térmico <strong>80 mm</strong>. Na impressão, use papel <strong>80 × 297 mm</strong>, margens Nenhuma e escala 100% — ou baixe o PDF para salvar e enviar.
      </p>

      <button
        type="button"
        disabled={preparando}
        onClick={() => imprimir()}
        className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
      >
        {preparando ? "Preparando…" : "Imprimir cupom"}
      </button>
      <button
        type="button"
        disabled={preparando}
        onClick={() => imprimir(true)}
        className="mt-2 w-full text-center text-xs text-slate-500 underline hover:text-slate-800 disabled:opacity-50"
      >
        Imprimir ajustado ao conteúdo (sem sobra)
      </button>

      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={!arquivo}
          onClick={baixar}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:border-slate-900 hover:bg-slate-50 disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
          </svg>
          {carregando ? "Preparando PDF…" : "Baixar cupom (PDF)"}
        </button>
        <button
          type="button"
          disabled={!arquivo || compartilhando}
          onClick={compartilhar}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4">
            <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v13" />
          </svg>
          {carregando ? "Preparando…" : compartilhando ? "Compartilhando…" : "Compartilhar"}
        </button>
      </div>

      {mensagem && <p role="status" className="mt-2 text-xs text-slate-500">{mensagem}</p>}
      {erro && <p role="alert" className="mt-2 text-sm text-red-700">{erro}</p>}
    </section>
  );
}
