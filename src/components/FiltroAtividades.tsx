"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  CATEGORIAS_AUDITORIA,
  montarUrlAtividades,
  type CategoriaAuditoria,
  type PeriodoAuditoria,
} from "@/lib/auditoria";
import { USUARIOS, type Usuario } from "@/lib/usuarios";
import { AvatarUsuario } from "./AvatarUsuario";

export interface EstadoFiltroAtividades {
  usuario?: string;
  categoria?: CategoriaAuditoria;
  periodo: PeriodoAuditoria;
}

const opcoesPeriodo: { tipo: "todos" | "hoje" | "semana" | "mes"; rotulo: string }[] = [
  { tipo: "todos", rotulo: "Todo o período" },
  { tipo: "hoje", rotulo: "Hoje" },
  { tipo: "semana", rotulo: "Últimos 7 dias" },
  { tipo: "mes", rotulo: "Este mês" },
];

export function FiltroAtividades({
  estado,
  porUsuario,
  totalGeral,
  hoje,
}: {
  estado: EstadoFiltroAtividades;
  porUsuario: Record<string, number>;
  totalGeral: number;
  hoje: string;
}) {
  const router = useRouter();
  const [mostrarDatas, setMostrarDatas] = useState(estado.periodo.tipo === "personalizado");
  const [inicio, setInicio] = useState(estado.periodo.inicio ?? hoje);
  const [fim, setFim] = useState(estado.periodo.fim ?? hoje);
  const [erroData, setErroData] = useState("");

  const base = {
    usuario: estado.usuario,
    categoria: estado.categoria,
    periodo: estado.periodo.tipo,
    inicio: estado.periodo.inicio,
    fim: estado.periodo.fim,
  };

  const temFiltroAtivo = Boolean(
    estado.usuario || estado.categoria || estado.periodo.tipo !== "todos",
  );

  // Inclui os usuários cadastrados e eventuais IDs legados presentes no histórico.
  const idsConhecidos = new Set<string>(USUARIOS.map(u => u.id));
  const extras: Usuario[] = Object.keys(porUsuario)
    .filter(id => id && !idsConhecidos.has(id))
    .map(id => ({ id, nome: id, papel: "operador" } as unknown as Usuario));
  const usuariosLista: readonly Usuario[] = [...USUARIOS, ...extras];

  function aplicarDatas(event: FormEvent) {
    event.preventDefault();
    if (!inicio || !fim || inicio > fim) {
      setErroData("A data inicial deve ser anterior ou igual à final.");
      return;
    }
    setErroData("");
    router.push(montarUrlAtividades({ ...base, periodo: "personalizado", inicio, fim, pagina: 1 }));
  }

  return (
    <section aria-label="Filtros de atividades" className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      {/* Filtro principal: por usuário */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Filtrar por usuário</p>
          {temFiltroAtivo && (
            <Link
              href="/atividades"
              className="text-xs font-semibold text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
            >
              Limpar filtros
            </Link>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={montarUrlAtividades({ ...base, usuario: undefined, pagina: 1 })}
            aria-current={!estado.usuario ? "page" : undefined}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
              !estado.usuario
                ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
            }`}
          >
            <span>Todos</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                !estado.usuario ? "bg-white/20 text-white" : "bg-slate-200/80 text-slate-700"
              }`}
            >
              {totalGeral}
            </span>
          </Link>
          {usuariosLista.map(usuario => {
            const ativo = estado.usuario === usuario.id;
            const qtd = porUsuario[usuario.id] ?? 0;
            return (
              <Link
                key={usuario.id}
                href={montarUrlAtividades({ ...base, usuario: ativo ? undefined : usuario.id, pagina: 1 })}
                aria-current={ativo ? "page" : undefined}
                className={`inline-flex min-h-10 items-center gap-2 rounded-xl border py-1 pl-1.5 pr-3 text-xs font-semibold transition sm:text-sm ${
                  ativo
                    ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <AvatarUsuario usuario={usuario} ativo={ativo} />
                <span>{usuario.nome}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                    ativo ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {qtd}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Tipo de atividade */}
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Tipo de atividade</p>
        <div className="flex flex-wrap gap-1.5">
          <Link
            href={montarUrlAtividades({ ...base, categoria: undefined, pagina: 1 })}
            aria-current={!estado.categoria ? "page" : undefined}
            className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              !estado.categoria
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            Todas
          </Link>
          {CATEGORIAS_AUDITORIA.map(cat => {
            const ativa = estado.categoria === cat.id;
            const exclusoes = cat.id === "exclusoes";
            return (
              <Link
                key={cat.id}
                href={montarUrlAtividades({ ...base, categoria: ativa ? undefined : cat.id, pagina: 1 })}
                aria-current={ativa ? "page" : undefined}
                className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  ativa
                    ? exclusoes
                      ? "border-red-700 bg-red-700 text-white"
                      : "border-slate-900 bg-slate-900 text-white"
                    : exclusoes
                      ? "border-red-200 bg-red-50/70 text-red-800 hover:bg-red-100"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {cat.rotulo}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Período */}
      <div>
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Período</p>
        <div className="flex flex-wrap gap-1.5">
          {opcoesPeriodo.map(opcao => {
            const ativo = estado.periodo.tipo === opcao.tipo && !mostrarDatas;
            return (
              <Link
                key={opcao.tipo}
                href={montarUrlAtividades({ ...base, periodo: opcao.tipo, inicio: undefined, fim: undefined, pagina: 1 })}
                onClick={() => setMostrarDatas(false)}
                aria-current={ativo ? "page" : undefined}
                className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  ativo
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {opcao.rotulo}
              </Link>
            );
          })}
          <button
            type="button"
            aria-expanded={mostrarDatas}
            onClick={() => { setMostrarDatas(v => !v); setErroData(""); }}
            className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
              mostrarDatas || estado.periodo.tipo === "personalizado"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            Personalizado
          </button>
        </div>

        {mostrarDatas && (
          <form onSubmit={aplicarDatas} className="mt-3 flex flex-wrap items-end gap-2.5 border-t border-slate-100 pt-3">
            <label className="text-xs font-medium text-slate-600">
              Início
              <input
                type="date"
                value={inicio}
                onChange={event => setInicio(event.target.value)}
                required
                className="mt-1 block min-h-10 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </label>
            <label className="text-xs font-medium text-slate-600">
              Fim
              <input
                type="date"
                value={fim}
                onChange={event => setFim(event.target.value)}
                required
                className="mt-1 block min-h-10 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-slate-900"
              />
            </label>
            <button
              type="submit"
              className="inline-flex min-h-10 items-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Aplicar
            </button>
            {erroData && <p role="alert" className="w-full text-xs text-red-700">{erroData}</p>}
          </form>
        )}
      </div>
    </section>
  );
}
