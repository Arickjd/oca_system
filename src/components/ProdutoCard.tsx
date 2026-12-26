"use client";

import { useEffect, useRef } from "react";
import { useCart } from "@/lib/cart";
import { formatBRL } from "@/lib/format";
import { imagemDoProduto } from "@/lib/imagensProduto";
import { saldoProduto, situacaoDoSaldo } from "@/lib/estoque";
import type { Produto } from "@/lib/types";
import { RentabilidadeProduto } from "./RentabilidadeProduto";

function Stepper({
  qtd,
  onChange,
}: {
  qtd: number;
  onChange: (q: number) => void;
}) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 select-none">
      <button
        type="button"
        aria-label="Diminuir"
        onClick={() => onChange(qtd - 1)}
        className="grid h-9 w-10 place-items-center text-lg font-bold text-slate-700 transition hover:bg-slate-200/70 active:scale-90 rounded-l-lg"
      >
        −
      </button>
      <input
        aria-label="Quantidade de pacotes"
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        value={qtd}
        onChange={(e) => {
          const valor = Number(e.target.value);
          if (Number.isFinite(valor) && valor >= 0) onChange(Math.trunc(valor));
        }}
        className="w-14 bg-transparent text-center text-sm font-bold tabular-nums text-slate-900 outline-none"
      />
      <button
        type="button"
        aria-label="Aumentar"
        onClick={() => onChange(qtd + 1)}
        className="grid h-9 w-10 place-items-center text-lg font-bold text-slate-900 transition hover:bg-slate-200/70 active:scale-90 rounded-r-lg"
      >
        +
      </button>
    </div>
  );
}

function WholesaleControl({
  label,
  preco,
  qtd,
  onAdd,
  onChange,
}: {
  label: string;
  preco: number;
  qtd: number;
  onAdd: () => void;
  onChange: (q: number) => void;
}) {
  return (
    <div className="mt-2.5 flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
          {label}
        </p>
        <p className="text-sm font-bold tabular-nums text-slate-900">
          {formatBRL(preco)}
        </p>
      </div>
      {qtd === 0 ? (
        <button
          type="button"
          onClick={onAdd}
          className="rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98]"
        >
          Adicionar
        </button>
      ) : (
        <Stepper qtd={qtd} onChange={onChange} />
      )}
    </div>
  );
}

export function ProdutoCard({
  produto,
  focado = false,
  onFocar,
}: {
  produto: Produto;
  focado?: boolean;
  onFocar?: () => void;
}) {
  const { quantidadeDe, adicionar, definirQuantidade } = useCart();
  const cardRef = useRef<HTMLDivElement>(null);
  const qtdPack = quantidadeDe(produto.id);
  // Saldo informativo: nunca bloqueia a venda (a baixa ocorre na efetivação).
  const saldo = saldoProduto(produto);
  const situacao = situacaoDoSaldo(saldo);

  useEffect(() => {
    if (!focado) return;
    cardRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focado]);

  const addPacote = () =>
    adicionar({
      produto_id: produto.id,
      nome: produto.nome,
      preco_unitario: produto.preco_pack,
      preco_original: produto.preco_pack,
      pack_quantidade: produto.pack_quantidade,
      imagem_url: imagemDoProduto(produto),
      quantidade: 1,
    });

  return (
    <div
      ref={cardRef}
      data-focado={focado ? "true" : undefined}
      onClick={onFocar}
      className={`scroll-mt-44 scroll-mb-24 flex flex-col justify-between gap-2 rounded-2xl border p-3.5 transition duration-150 ${
        focado
          ? "border-amber-500 bg-amber-50/45 shadow-md ring-2 ring-amber-500 ring-offset-2"
          : qtdPack > 0
            ? "border-slate-900 bg-white shadow-xs ring-1 ring-slate-900/10"
            : "border-slate-200 bg-white shadow-xs hover:border-slate-300"
      }`}
    >
      <div className="flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imagemDoProduto(produto)}
          alt=""
          className="h-14 w-14 shrink-0 rounded-xl bg-slate-100 object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="line-clamp-2 text-sm font-semibold leading-tight text-slate-900">
              {produto.nome}
            </h3>
            {qtdPack > 0 && (
              <span
                key={qtdPack}
                className="anim-pop shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold tabular-nums text-white"
              >
                {qtdPack}×
              </span>
            )}
          </div>
          {produto.descricao && (
            <p className="mt-0.5 whitespace-pre-wrap break-words text-xs text-slate-500">
              {produto.descricao}
            </p>
          )}
          {situacao !== "nao-controlado" && (
            <p
              className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                situacao === "negativo" || situacao === "zerado"
                  ? "bg-red-50 text-red-700"
                  : situacao === "baixo"
                    ? "bg-amber-50 text-amber-800"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              Estoque: {saldo} un
              {situacao === "negativo"
                ? " · negativo"
                : situacao === "zerado"
                  ? " · zerado"
                  : situacao === "baixo"
                    ? " · baixo"
                    : ""}
            </p>
          )}
        </div>
      </div>

      <div>
        <RentabilidadeProduto venda={produto.preco_pack} custo={produto.custo_pack} />
        <WholesaleControl
          label={`Pacote · ${produto.pack_quantidade} ${produto.pack_quantidade === 1 ? "un" : "un"}`}
          preco={produto.preco_pack}
          qtd={qtdPack}
          onAdd={addPacote}
          onChange={(q) => definirQuantidade(produto.id, q)}
        />
        {focado && (
          <p className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-amber-100/90 px-2.5 py-1 text-[11px] font-semibold text-amber-950">
            <span>Selecionado</span>
            <span>{qtdPack > 0 ? "Enter +1 · Backspace −1" : "Enter para adicionar"}</span>
          </p>
        )}
      </div>
    </div>
  );
}
