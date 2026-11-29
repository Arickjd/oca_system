"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Produto, Categoria } from "@/lib/types";
import { formatBRL } from "@/lib/format";
import { IMAGEM_PADRAO, IMAGENS_PRODUTO, imagemDoProduto, urlDoIcone } from "@/lib/imagensProduto";
import { normalizarBusca, produtoCombina } from "@/lib/busca";
import { RentabilidadeProduto } from "./RentabilidadeProduto";
import { useFeedback } from "./FeedbackToast";
import { useCart } from "@/lib/cart";

const vazio = { id: "", nome: "", descricao: "", preco_pack: "", custo_pack: "", pack_quantidade: "6", categoria_id: "", imagem_url: "" };
const campo = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-slate-900";

export function CadastroProdutos({ produtos, categorias: categoriasRecebidas }: { produtos: Produto[]; categorias: Categoria[] }) {
  const router = useRouter();
  const { avisar } = useFeedback();
  const { remover } = useCart();
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<string | null>(null);
  const [form, setForm] = useState(vazio);
  const [aberto, setAberto] = useState(false);
  const [mostrarIcones, setMostrarIcones] = useState(false);
  const [confirmarExcluirProduto, setConfirmarExcluirProduto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [selecionadoDoCatalogo, setSelecionadoDoCatalogo] = useState(false);
  const [novasCategorias, setNovasCategorias] = useState<Categoria[]>([]);
  const categorias = [...categoriasRecebidas, ...novasCategorias.filter(n => !categoriasRecebidas.some(c => c.id === n.id))];
  const iconeAtual = form.imagem_url ? IMAGENS_PRODUTO.find(icone => urlDoIcone(icone.arquivo) === form.imagem_url)?.rotulo ?? "Ícone escolhido" : "Padrão";
  // Cadastro novo já entra em "Outros" quando nenhuma categoria for escolhida.
  const categoriaOutros = categorias.find(c => c.nome.localeCompare("Outros", "pt-BR", { sensitivity: "base" }) === 0);
  const [editandoCategorias, setEditandoCategorias] = useState(false);
  const [nomeCategoria, setNomeCategoria] = useState("");
  const [salvandoCategoria, setSalvandoCategoria] = useState(false);
  const [erroCategoria, setErroCategoria] = useState("");
  const [confirmarExclusao, setConfirmarExclusao] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);

  async function salvarCategoria(e: FormEvent) {
    e.preventDefault();
    setSalvandoCategoria(true); setErroCategoria("");
    try {
      const res = await fetch("/api/categorias", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: nomeCategoria }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar a categoria.");
      setNovasCategorias(prev => [...prev.filter(c => c.id !== data.id), data]);
      if (aberto) setForm(prev => ({ ...prev, categoria_id: data.id }));
      setNomeCategoria("");
      avisar(`Categoria "${data.nome}" adicionada.`);
      router.refresh();
    } catch (error) { setErroCategoria(error instanceof Error ? error.message : "Falha ao salvar a categoria."); }
    finally { setSalvandoCategoria(false); }
  }

  async function removerCategoria(id: string) {
    setExcluindo(id); setErroCategoria("");
    try {
      const res = await fetch(`/api/categorias/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Não foi possível excluir a categoria.");
      }
      setConfirmarExclusao(null);
      setNovasCategorias(prev => prev.filter(c => c.id !== id));
      if (form.categoria_id === id) setForm(prev => ({ ...prev, categoria_id: categoriaOutros?.id ?? "" }));
      avisar("Categoria excluída. Produtos movidos para Outros.");
      router.refresh();
    } catch (error) { setErroCategoria(error instanceof Error ? error.message : "Falha ao excluir a categoria."); }
    finally { setExcluindo(null); }
  }

  const nomeBusca = normalizarBusca(form.nome);
  const sugestoes = !form.id && nomeBusca.length >= 2
    ? produtos.filter(p => !p.excluido_em && produtoCombina(p, form.nome))
      .sort((a, b) => {
        const prioridade = (p: Produto) => {
          const alvo = normalizarBusca(p.nome);
          return alvo === nomeBusca ? 0 : alvo.startsWith(nomeBusca) ? 1 : 2;
        };
        return prioridade(a) - prioridade(b) || a.nome.localeCompare(b.nome, "pt-BR");
      }).slice(0, 6)
    : [];
  const lista = produtos.filter(p => produtoCombina(p, busca) &&
    (categoria === null || p.categoria_id === categoria));

  function abrir(p?: Produto) {
    setSelecionadoDoCatalogo(false);
    setConfirmarExcluirProduto(false);
    setForm(p ? { id: p.id, nome: p.nome, descricao: p.descricao ?? "", preco_pack: String(p.preco_pack), custo_pack: p.custo_pack ? String(p.custo_pack) : "", pack_quantidade: String(p.pack_quantidade), categoria_id: p.categoria_id, imagem_url: p.imagem_url ?? "" } : { ...vazio, categoria_id: categoriaOutros?.id ?? "" });
    setErro(""); setAberto(true); setMostrarIcones(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function excluir() {
    if (!form.id) return;
    setSalvando(true); setErro("");
    try {
      const res = await fetch(`/api/produtos/${encodeURIComponent(form.id)}`, { method: "DELETE" });
      if (!res.ok && res.status !== 404) throw new Error("Não foi possível excluir o produto. Tente novamente.");
      remover(form.id);
      setAberto(false);
      setConfirmarExcluirProduto(false);
      avisar(`Produto "${form.nome}" excluído do catálogo.`);
      router.refresh();
    } catch (error) { setErro(error instanceof Error ? error.message : "Falha ao excluir."); }
    finally { setSalvando(false); }
  }

  async function salvar(e: FormEvent) {
    e.preventDefault(); setSalvando(true); setErro("");
    try {
      const editando = Boolean(form.id);
      const res = await fetch(editando ? "/api/produtos/" + encodeURIComponent(form.id) : "/api/produtos", {
        method: editando ? "PUT" : "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: form.nome, descricao: form.descricao, preco_pack: Number(form.preco_pack), custo_pack: form.custo_pack === "" ? null : Number(form.custo_pack), pack_quantidade: Number(form.pack_quantidade), categoria_id: form.categoria_id, imagem_url: form.imagem_url }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Não foi possível salvar.");
      avisar(editando ? "Produto atualizado no catálogo." : "Produto cadastrado no catálogo.");
      setAberto(false); router.refresh();
    } catch (error) { setErro(error instanceof Error ? error.message : "Falha ao salvar."); }
    finally { setSalvando(false); }
  }

  return (
    <section className="flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-slate-900 text-white shadow-xs">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M4 7h16M4 12h16M4 17h10M8 5v4m8 1v4m-8 1v4" />
            </svg>
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Catálogo</p>
            <h1 className="text-2xl font-bold leading-tight text-slate-900">Gerenciar produtos</h1>
            <p className="mt-0.5 text-sm text-slate-500">Cadastre itens, ajuste preços e organize categorias.</p>
          </div>
        </div>
        <Link href="/home" className="text-sm font-medium text-slate-600 underline hover:text-slate-900">
          Painel inicial
        </Link>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          disabled={salvando || salvandoCategoria}
          onClick={() => abrir()}
          className="min-h-11 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
        >
          + Novo produto
        </button>
        <button
          type="button"
          disabled={salvando || salvandoCategoria}
          aria-expanded={editandoCategorias}
          aria-controls="editar-categorias"
          onClick={() => { setEditandoCategorias(v => !v); setErroCategoria(""); setConfirmarExclusao(null); }}
          className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50"
        >
          {editandoCategorias ? "Fechar categorias" : "Editar categorias"}
        </button>
      </div>

      {editandoCategorias && (
        <section id="editar-categorias" className="anim-dropdown flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-bold text-slate-900">Categorias</h2>
              <p className="mt-0.5 text-xs text-slate-500">Excluir uma categoria move os produtos dela para Outros.</p>
            </div>
            <button type="button" onClick={() => { setEditandoCategorias(false); setConfirmarExclusao(null); setErroCategoria(""); }} className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              Fechar
            </button>
          </div>
          <ul className="divide-y divide-slate-100">
            {categorias.map(c => {
              const quantidade = produtos.filter(p => p.categoria_id === c.id).length;
              const padrao = c.nome.localeCompare("Outros", "pt-BR", { sensitivity: "base" }) === 0;
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-slate-900">{c.nome}</p>
                    <p className="text-xs text-slate-500">{quantidade} produto(s)</p>
                  </div>
                  {padrao ? (
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Padrão</span>
                  ) : confirmarExclusao === c.id ? (
                    <div className="anim-dropdown flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-700">Mover {quantidade} para Outros?</span>
                      <button type="button" disabled={excluindo === c.id} onClick={() => removerCategoria(c.id)} className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">
                        {excluindo === c.id ? "Excluindo…" : "Excluir"}
                      </button>
                      <button type="button" disabled={excluindo === c.id} onClick={() => setConfirmarExclusao(null)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700">
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => { setConfirmarExclusao(c.id); setErroCategoria(""); }} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700">
                      Excluir
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          <form onSubmit={salvarCategoria} className="flex flex-col gap-2 border-t border-slate-100 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Nova categoria</h3>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input required maxLength={100} aria-label="Nome da nova categoria" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-900" placeholder="Ex.: Descartáveis" value={nomeCategoria} onChange={e => setNomeCategoria(e.target.value)} />
              <button disabled={!nomeCategoria.trim() || salvandoCategoria} className="shrink-0 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">
                {salvandoCategoria ? "Salvando…" : "Adicionar"}
              </button>
            </div>
            {erroCategoria && <p role="alert" className="text-sm text-red-700">{erroCategoria}</p>}
          </form>
        </section>
      )}

      {aberto && (
        <form onSubmit={salvar} className="anim-dropdown flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900">{form.id ? "Editar produto" : "Novo produto"}</h2>
            {form.id && !confirmarExcluirProduto && (
              <button
                type="button"
                disabled={salvando}
                onClick={() => setConfirmarExcluirProduto(true)}
                className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
              >
                Excluir produto
              </button>
            )}
          </div>

          {form.id && confirmarExcluirProduto && (
            <div className="anim-dropdown rounded-xl border border-red-200 bg-red-50 p-3 text-sm">
              <p className="text-red-900">
                Excluir <strong>{form.nome}</strong> do catálogo? Orçamentos anteriores serão preservados.
              </p>
              <div className="mt-2.5 flex gap-2">
                <button type="button" disabled={salvando} onClick={excluir} className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50">
                  {salvando ? "Excluindo…" : "Confirmar exclusão"}
                </button>
                <button type="button" disabled={salvando} onClick={() => setConfirmarExcluirProduto(false)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
                  Cancelar
                </button>
              </div>
            </div>
          )}

          <fieldset disabled={salvando} className="flex flex-col gap-3 text-sm">
            <label className="font-medium text-slate-700">
              Nome
              <input autoFocus required autoComplete="off" aria-describedby={!form.id ? "ajuda-produto-existente" : undefined} className={campo} value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} />
            </label>
            {!form.id && (
              <div className="-mt-1">
                <p id="ajuda-produto-existente" className="text-xs text-slate-500">
                  Digite ao menos 2 caracteres para verificar se o produto já está cadastrado.
                </p>
                {sugestoes.length > 0 && (
                  <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <p className="px-2 py-1 text-xs font-semibold text-slate-700" role="status">Produtos já cadastrados</p>
                    <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
                      {sugestoes.map(p => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => { abrir(p); setSelecionadoDoCatalogo(true); }}
                            className="flex w-full items-center gap-2 rounded-lg p-2.5 text-left transition hover:bg-white"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={imagemDoProduto(p)} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-slate-100 object-cover" />
                            <span className="min-w-0">
                              <span className="block font-medium text-slate-900">{p.nome}</span>
                              <span className="block text-xs text-slate-500">{formatBRL(p.preco_pack)} · {p.pack_quantidade} itens/pacote · {categorias.find(c => c.id === p.categoria_id)?.nome || "Outros"}</span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {nomeBusca.length >= 2 && sugestoes.length === 0 && (
                  <p role="status" className="mt-2 text-xs text-slate-500">Nenhum produto semelhante encontrado. Continue para cadastrar um novo.</p>
                )}
              </div>
            )}
            {selecionadoDoCatalogo && (
              <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                Produto existente selecionado. Ao salvar, você atualizará este registro.
              </p>
            )}
            <label className="font-medium text-slate-700">
              Descrição (opcional)
              <textarea rows={2} className={campo} placeholder="Detalhes do produto, material, tamanho…" value={form.descricao} onChange={e => setForm({ ...form, descricao: e.target.value })} />
            </label>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setMostrarIcones(valor => !valor)}
                aria-expanded={mostrarIcones}
                aria-controls="icones-produto"
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-3 py-2 text-left transition hover:border-slate-400"
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.imagem_url || IMAGEM_PADRAO} alt="" className="h-9 w-9 shrink-0 rounded-lg bg-slate-100 object-cover" />
                  <span className="min-w-0">
                    <span className="block text-xs text-slate-500">Ícone do produto</span>
                    <span className="block truncate text-sm font-medium text-slate-800">{iconeAtual}</span>
                  </span>
                </span>
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`h-4 w-4 shrink-0 text-slate-400 transition ${mostrarIcones ? "rotate-180" : ""}`}>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {mostrarIcones && (
                <div id="icones-produto" className="anim-dropdown grid grid-cols-4 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 sm:grid-cols-6">
                  {[{ arquivo: "padrao.png", rotulo: "Padrão" }, ...IMAGENS_PRODUTO].map(icone => {
                    const url = urlDoIcone(icone.arquivo);
                    const valor = icone.arquivo === "padrao.png" ? "" : url;
                    const ativo = form.imagem_url === valor;
                    return (
                      <button
                        key={icone.arquivo}
                        type="button"
                        aria-pressed={ativo}
                        title={icone.rotulo}
                        onClick={() => { setForm({ ...form, imagem_url: valor }); setMostrarIcones(false); }}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 transition ${ativo ? "border-slate-900 bg-white ring-2 ring-slate-900/20" : "border-slate-200 bg-white hover:border-slate-400"}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={url} alt="" className="aspect-square w-full rounded-lg bg-slate-100 object-cover" />
                        <span className="line-clamp-2 w-full text-center text-[10px] leading-tight text-slate-600">{icone.rotulo}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-medium text-slate-700">
                Preço de venda por pacote (R$)
                <input required type="number" min="0" step="0.01" inputMode="decimal" className={campo} value={form.preco_pack} onChange={e => setForm({ ...form, preco_pack: e.target.value })} />
              </label>
              <label className="font-medium text-slate-700">
                Compra por pacote (R$)
                <input type="number" min="0" step="0.01" inputMode="decimal" placeholder="---" className={campo} value={form.custo_pack} onChange={e => setForm({ ...form, custo_pack: e.target.value })} />
              </label>
            </div>
            <RentabilidadeProduto venda={Number(form.preco_pack)} custo={Number(form.custo_pack)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-medium text-slate-700">
                Itens por pacote
                <input required type="number" min="1" step="1" className={campo} value={form.pack_quantidade} onChange={e => setForm({ ...form, pack_quantidade: e.target.value })} />
              </label>
              <label className="font-medium text-slate-700">
                Categoria
                <select className={campo} value={form.categoria_id} onChange={e => setForm({ ...form, categoria_id: e.target.value })}>
                  {categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
                </select>
              </label>
            </div>
          </fieldset>
          {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            <button disabled={salvando} className="min-h-11 flex-1 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50">
              {salvando ? "Salvando…" : form.id ? "Salvar alterações" : "Cadastrar produto"}
            </button>
            <button disabled={salvando} type="button" onClick={() => setAberto(false)} className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
              Cancelar
            </button>
          </div>
        </form>
      )}

      <div className="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400">
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.3-4.3" />
        </svg>
        <input
          type="search"
          aria-label="Buscar produto"
          placeholder="Buscar produto ou código…"
          className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-10 py-2.5 text-sm outline-none transition focus:border-slate-900"
          value={busca}
          onChange={e => setBusca(e.target.value)}
        />
        {busca && (
          <button
            type="button"
            aria-label="Limpar busca"
            onClick={() => setBusca("")}
            className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-4 w-4">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[{ id: null, nome: "Todas" }, ...categorias].map(c => (
          <button
            key={c.id ?? "todas"}
            type="button"
            aria-pressed={categoria === c.id}
            onClick={() => setCategoria(c.id)}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
              categoria === c.id
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900"
            }`}
          >
            {c.nome}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <p role="status" className="text-xs font-medium text-slate-500">{lista.length} de {produtos.length} produto(s)</p>
        {(busca || categoria !== null) && (
          <button type="button" onClick={() => { setBusca(""); setCategoria(null); }} className="text-xs font-semibold text-slate-600 underline hover:text-slate-900">
            Limpar filtros
          </button>
        )}
      </div>

      {!lista.length ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
          Nenhum produto encontrado.
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {lista.map(p => (
            <article key={p.id} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition hover:border-slate-300">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagemDoProduto(p)} alt="" className="h-12 w-12 shrink-0 rounded-xl bg-slate-100 object-cover" />
              <div className="min-w-0 flex-1">
                <h2 className="break-words text-sm font-semibold text-slate-900">{p.nome}</h2>
                <p className="text-xs text-slate-500">
                  {categorias.find(c => c.id === p.categoria_id)?.nome || "Outros"} · {p.pack_quantidade} itens/pacote
                </p>
                <p className="mt-1 text-sm font-bold tabular-nums text-slate-900">{formatBRL(p.preco_pack)}</p>
                <RentabilidadeProduto venda={p.preco_pack} custo={p.custo_pack} />
              </div>
              <button
                disabled={salvando}
                aria-label={"Editar " + p.nome}
                onClick={() => abrir(p)}
                className="shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-900 hover:bg-slate-900 hover:text-white"
              >
                Editar
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
