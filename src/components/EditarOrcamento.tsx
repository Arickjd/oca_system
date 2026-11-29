"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Cliente, Pedido, Produto } from "@/lib/types";
import { formatBRL } from "@/lib/format";
import { produtoCombina } from "@/lib/busca";
import { CampoNomeCliente } from "@/components/CampoNomeCliente";
import { useFeedback } from "@/components/FeedbackToast";

type Linha = { chave: string; id?: string; produto_id: string; produto_nome: string; modo: "pacote" | "unidade"; pack_quantidade: string; quantidade: string; preco_unitario: string; preco_original: number; custo_unitario: number | null };
const campo = "mt-1 w-full min-w-0 rounded-xl border border-slate-300 bg-white p-2.5 text-sm outline-none transition focus:border-slate-900";

export function EditarOrcamento({ pedido, produtos, retorno, clienteVinculado }: { pedido: Pedido; produtos: Produto[]; retorno: string; clienteVinculado?: Cliente | null }) {
  const router = useRouter();
  const { avisar } = useFeedback();
  const venda = pedido.status_pagamento === "finalizado";
  const [cliente, setCliente] = useState(pedido.cliente_nome);
  const [telefone, setTelefone] = useState(pedido.telefone);
  const [observacao, setObservacao] = useState(pedido.observacao);
  const [clienteSelecionado, setClienteSelecionado] = useState<Cliente | null>(clienteVinculado ?? null);
  const [itens, setItens] = useState<Linha[]>(pedido.itens.map(it => ({ chave: it.id, id: it.id, produto_id: it.produto_id,
    produto_nome: it.produto_nome, modo: it.modo, pack_quantidade: String(it.pack_quantidade ?? 1), quantidade: String(it.quantidade), preco_unitario: String(it.preco_unitario), preco_original: it.preco_original ?? it.preco_unitario,
    custo_unitario: typeof it.custo_unitario === "number" ? it.custo_unitario : null })));
  const [busca, setBusca] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const encontrados = busca.trim().length >= 2 ? produtos.filter(p => produtoCombina(p, busca.trim())).slice(0, 12) : [];
  const total = itens.reduce((s, it) => s + Math.round(Number(it.preco_unitario) * Number(it.quantidade) * 100), 0) / 100;
  function alterar(chave: string, patch: Partial<Linha>) { setItens(lista => lista.map(it => it.chave === chave ? { ...it, ...patch } : it)); }
  function adicionar(p: Produto) {
    setItens(lista => [...lista, { chave: crypto.randomUUID(), produto_id: p.id, produto_nome: p.nome, modo: "pacote", pack_quantidade: String(p.pack_quantidade), quantidade: "1", preco_unitario: String(p.preco_pack), preco_original: p.preco_pack,
      custo_unitario: typeof p.custo_pack === "number" && p.custo_pack > 0 ? p.custo_pack : null }]);
    setBusca("");
  }
  async function salvar(e: FormEvent) {
    e.preventDefault();
    if (!itens.length) { setErro("Inclua pelo menos um produto."); return; }
    setSalvando(true); setErro("");
    try {
      const res = await fetch(`/api/pedidos/${encodeURIComponent(pedido.id)}`, { method: "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revisao: pedido.revisao ?? 0, cliente_id: clienteSelecionado?.id ?? "", cliente_nome: cliente, telefone, observacao,
          itens: itens.map(it => ({ id: it.id, produto_id: it.produto_id, produto_nome: it.produto_nome, modo: it.modo,
            pack_quantidade: Number(it.pack_quantidade), quantidade: Number(it.quantidade), preco_unitario: Number(it.preco_unitario) })) }) });
      if (!res.ok) { const data = await res.json().catch(() => ({})); throw new Error(data.error || "Não foi possível salvar."); }
      avisar(`${venda ? "Venda" : "Orçamento"} #${pedido.numero} atualizado.`);
      router.push(retorno); router.refresh();
    } catch (error) { setErro(error instanceof Error ? error.message : "Falha ao salvar."); setSalvando(false); }
  }
  return <form onSubmit={salvar} className="flex flex-col gap-5 pb-6">
    <div><Link href={retorno} className="text-sm underline">{venda ? "Voltar às vendas" : "Voltar aos orçamentos"}</Link><h1 className="mt-3 text-2xl font-bold">Editar {venda ? "venda" : "orçamento"} #{pedido.numero}</h1>
      <p className="mt-2 text-sm text-slate-500">O catálogo, o número e a data original serão preservados.</p></div>
    <fieldset disabled={salvando} className="flex flex-col gap-5">
      <section className="rounded-2xl border bg-white p-4"><h2 className="font-semibold">Dados do cliente</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2"><div className="text-sm"><label htmlFor="editar-cliente-nome">Nome</label><CampoNomeCliente id="editar-cliente-nome" valor={cliente} cliente={clienteSelecionado}
          onChange={(valor) => { setCliente(valor); if (clienteSelecionado) setClienteSelecionado(null); }}
          onSelecionar={(selecionado) => { setCliente(selecionado.nome); setClienteSelecionado(selecionado); if (selecionado.telefone) setTelefone(selecionado.telefone); }}
          onDesvincular={() => setClienteSelecionado(null)} inputClassName={campo} /></div>
        <label className="text-sm">Telefone<input type="tel" value={telefone} onChange={e => setTelefone(e.target.value)} className={campo} /></label></div>
        <label className="mt-3 block text-sm">Observação<textarea rows={2} value={observacao} onChange={e => setObservacao(e.target.value)} className={campo} /></label>
      </section>
      <section className="rounded-2xl border bg-white p-4"><h2 className="font-semibold">Adicionar produtos</h2>
        <label className="mt-2 block text-sm">Buscar no catálogo<input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Digite pelo menos 2 caracteres" className={campo} /></label>
        <ul className="mt-2 max-h-64 overflow-auto divide-y">{encontrados.map(p => <li key={p.id}><button type="button" onClick={() => adicionar(p)} className="flex w-full items-center justify-between gap-3 rounded-lg p-3 text-left hover:bg-slate-50"><span className="min-w-0 break-words text-sm">{p.nome}<span className="block text-xs text-slate-500">{p.pack_quantidade} itens/pacote · {formatBRL(p.preco_pack)}</span></span><span className="text-sm font-semibold">+ Adicionar</span></button></li>)}</ul>
        {busca.trim().length >= 2 && !encontrados.length && <p className="text-sm text-slate-500">Nenhum produto encontrado.</p>}
      </section>
      <section className="flex flex-col gap-3"><h2 className="font-semibold">Produtos {venda ? "da venda" : "do orçamento"} · {itens.length}</h2>
        {itens.map((it, index) => <article key={it.chave} className="rounded-2xl border bg-white p-4">
          <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-semibold">Item {index + 1} · {it.modo === "pacote" ? "Pacote" : "Unidade"}{it.modo === "pacote" ? ` · ${Number(it.pack_quantidade) || 1} itens/pacote` : ""}</h3><button type="button" onClick={() => setItens(lista => lista.filter(i => i.chave !== it.chave))} className="rounded-lg px-3 py-2 text-sm text-red-700" aria-label={`Remover ${it.produto_nome}`}>Remover</button></div>
          <label className="block text-sm">Produto<input required value={it.produto_nome} onChange={e => alterar(it.chave, { produto_nome: e.target.value })} className={campo} /></label>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <label className="min-w-0 text-sm">Quantidade<input required type="number" min="1" step="1" value={it.quantidade} onChange={e => alterar(it.chave, { quantidade: e.target.value })} className={campo} /></label>
            <label className="min-w-0 text-sm">Valor da venda (R$)/{it.modo === "pacote" ? "pacote" : "unidade"}<input required type="number" min="0" step="0.01" inputMode="decimal" value={it.preco_unitario} onChange={e => alterar(it.chave, { preco_unitario: e.target.value })} className={campo} /></label>
            <div className="min-w-0 text-sm">
              <span className="block text-slate-600">Valor de compra</span>
              <p title="Custo registrado no orçamento. Não pode ser alterado." className="mt-1 flex min-h-11 items-center rounded-xl border border-slate-200 bg-slate-100 px-2.5 font-semibold tabular-nums text-slate-700">
                {it.custo_unitario === null ? "---" : formatBRL(it.custo_unitario)}
                <span className="ml-1 text-xs font-normal text-slate-500">/{it.modo === "pacote" ? "pacote" : "unidade"}</span>
              </p>
            </div>
          </div>
          {it.preco_unitario !== "" && Math.round((it.preco_original - Number(it.preco_unitario)) * 100) > 0 && <p className="mt-3 text-xs font-medium text-emerald-800">Desconto aplicado</p>}
          <p className="mt-3 text-right text-sm">Subtotal: <strong>{formatBRL(Number(it.preco_unitario) * Number(it.quantidade))}</strong></p>
        </article>)}
        {!itens.length && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Adicione um produto para salvar o orçamento.</p>}
      </section>
    </fieldset>
    {erro && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{erro}</p>}
    <div className="sticky bottom-3 rounded-2xl border bg-white p-4 shadow-lg"><div className="mb-3 flex justify-between"><span>Total atualizado</span><strong className="text-xl">{formatBRL(total)}</strong></div>
      <button disabled={salvando || !itens.length} className="w-full rounded-xl bg-slate-900 p-3 font-semibold text-white disabled:opacity-50">{salvando ? "Salvando…" : "Salvar alterações"}</button>
    </div>
  </form>;
}
