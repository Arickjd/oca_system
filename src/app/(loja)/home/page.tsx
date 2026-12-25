import Link from "next/link";
import { cookies } from "next/headers";
import { exigirSessao } from "@/lib/auth-servidor";
import { getAuditoria, getPedidos } from "@/lib/db";
import { separarHistorico } from "@/lib/historicoOrcamentos";
import { totalAReceber } from "@/lib/pagamentos";
import { filtrarPeriodo, FUSO, resolverPeriodo, resumoPeriodo } from "@/lib/periodoOrcamentos";
import { AuditoriaLog } from "@/components/AuditoriaLog";
import { AvatarUsuario } from "@/components/AvatarUsuario";
import { MovimentoHoje } from "@/components/MovimentoHoje";

const atalhos = [
  {
    href: "/gerenciar-produtos",
    titulo: "Gerenciar produtos",
    descricao: "Catálogo, preços e categorias",
    icone: "M4 7h16M4 12h16M4 17h10M8 5v4m8 1v4m-8 1v4",
  },
  {
    href: "/gerenciar-estoque",
    titulo: "Gerenciar estoque",
    descricao: "Saldos, entradas e movimentações",
    icone: "M3 21V8l9-5 9 5v13M7 21v-9h10v9m-10-5h10M3 21h18",
  },
  {
    href: "/clientes",
    titulo: "Clientes",
    descricao: "Cadastro, busca e histórico",
    icone: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  },
];

export default async function HomePage() {
  const { usuario } = await exigirSessao();
  const admin = usuario.papel === "admin";
  const [eventos, todosPedidos, cookieStore] = await Promise.all([
    admin ? getAuditoria(50) : Promise.resolve([]),
    getPedidos(),
    cookies(),
  ]);
  const ocultoInicial = cookieStore.get(`oca_ocultar_movimento_${usuario.id}`)?.value === "1";
  const agora = new Date();
  const data = new Intl.DateTimeFormat("pt-BR", {
    timeZone: FUSO,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(agora);
  const hoje = resumoPeriodo(filtrarPeriodo(todosPedidos, resolverPeriodo({}, agora)));
  const { parciais } = separarHistorico(todosPedidos);
  const totalParciais = totalAReceber(parciais);

  const movimento = [
    {
      href: "/orcamentos",
      titulo: "Orçamentos pendentes",
      quantidade: hoje.pendentes,
      valor: hoje.pendente,
      ponto: "bg-amber-500",
      barra: "bg-amber-500",
    },
    {
      href: "/vendas",
      titulo: "Vendas finalizadas",
      quantidade: hoje.pagos,
      valor: hoje.recebido,
      ponto: "bg-emerald-600",
      barra: "bg-slate-900",
    },
  ];

  return (
    <div className="space-y-6 pb-6 pt-1 sm:space-y-7 sm:pt-3">
      <section
        aria-labelledby="painel-home"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3.5 lg:flex-1">
            <AvatarUsuario usuario={usuario} tom="selecionado" tamanho="lg" />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 first-letter:uppercase">
                {data}
              </p>
              <h1 id="painel-home" className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.7rem]">
                Olá, {usuario.nome}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-slate-500">Painel de operações</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center lg:shrink-0 lg:justify-end">
            <Link
              href="/categorias"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 shadow-xs transition hover:border-slate-900 hover:bg-slate-50 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:px-5"
            >
              Montar pedido <span aria-hidden="true">→</span>
            </Link>
            <Link
              href="/produtos?modo=venda"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:px-5"
            >
              Venda direta <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      <MovimentoHoje
        usuarioId={usuario.id}
        ocultoInicial={ocultoInicial}
        itens={movimento}
        parciaisQuantidade={parciais.length}
        parciaisTotal={totalParciais}
      />

      <section aria-labelledby="atalhos-home">
        <h2 id="atalhos-home" className="mb-3 text-base font-bold text-slate-900">
          Atalhos de gestão
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-3 sm:gap-3">
          {atalhos.map(({ href, titulo, descricao, icone }) => (
            <Link
              key={href}
              href={href}
              className="group flex min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:flex-col sm:items-start sm:p-4"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700 transition group-hover:bg-slate-900 group-hover:text-white">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
                  <path d={icone} />
                </svg>
              </span>
              <span className="min-w-0 flex-1 sm:w-full">
                <span className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">
                  {titulo}
                  <span aria-hidden="true" className="hidden text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-700 sm:inline">
                    →
                  </span>
                </span>
                <span className="mt-0.5 block text-xs text-slate-500">{descricao}</span>
              </span>
              <span aria-hidden="true" className="text-slate-400 transition-transform group-hover:translate-x-0.5 sm:hidden">
                →
              </span>
            </Link>
          ))}
        </div>
      </section>

      {admin && (
        <section aria-label="Registro de atividades">
          <AuditoriaLog
            eventos={eventos}
            mostrarCategoria
            acao={
              <Link
                href="/atividades"
                className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-xs transition hover:border-slate-900 hover:bg-slate-900 hover:text-white active:scale-[0.98]"
              >
                Ver todos <span aria-hidden="true">→</span>
              </Link>
            }
            rodape={
              <Link
                href="/atividades"
                className="flex items-center justify-center gap-1.5 py-1 text-xs font-semibold text-slate-700 transition hover:text-slate-950"
              >
                Consultar todos os registros e filtros <span aria-hidden="true">→</span>
              </Link>
            }
          />
        </section>
      )}
    </div>
  );
}
