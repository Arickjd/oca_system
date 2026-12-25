import type { Config } from "@/lib/types";
import type { FormaCaixa, ResumoCaixaDiario } from "@/lib/caixaDiario";
import { formatBRL, formatData } from "@/lib/format";
import { dataCurta } from "@/lib/periodoOrcamentos";
import styles from "./CaixaDiarioCupom.module.css";

function formaCurta(forma: FormaCaixa): string {
  if (forma === "dinheiro") return "Din";
  if (forma === "pix") return "Pix";
  if (forma === "cartao") return "Car";
  return "---";
}

export function CaixaDiarioCupom({
  resumo,
  config,
  emitidoEm,
}: {
  resumo: ResumoCaixaDiario;
  config: Config;
  emitidoEm: string;
}) {
  const rotuloQtd =
    resumo.quantidadeRecebimentos === 1
      ? "1 recebimento"
      : `${resumo.quantidadeRecebimentos} recebimentos`;

  return (
    <article
      id="cupom-conteudo"
      className={styles.cupom}
      aria-label="Prévia do cupom de resumo diário de caixa (80 mm)"
    >
      <header className={styles.cabecalho}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt={config.distribuidora_nome} className={styles.logo} />
        {config.endereco && <p className={styles.endereco}>{config.endereco}</p>}
        <h1 className={styles.faixaTitulo}>RESUMO DIÁRIO DE CAIXA</h1>
      </header>

      <section className={styles.meta} aria-label="Identificação do fechamento">
        <div className={styles.metaLinha}>
          <span className={styles.metaRotulo}>Operador</span>
          <strong>{resumo.usuario.nome}</strong>
        </div>
        <div className={styles.metaLinha}>
          <span className={styles.metaRotulo}>Data ref.</span>
          <strong>{dataCurta(resumo.dia)}</strong>
        </div>
        <div className={styles.metaLinha}>
          <span className={styles.metaRotulo}>Emitido</span>
          <span>{formatData(emitidoEm)}</span>
        </div>
      </section>

      <section className={styles.secaoSemBorda} aria-label="Entradas por forma de pagamento">
        <h2 className={styles.tituloSecao}>Entradas por forma</h2>
        <div className={styles.formasLista}>
          {resumo.porForma.map(item => (
            <div key={item.forma} className={styles.linha}>
              <span>
                {item.rotulo} ({item.quantidade})
              </span>
              <strong>{formatBRL(item.total)}</strong>
            </div>
          ))}
        </div>

        <div className={styles.caixaTotal} aria-label="Total recebido no caixa">
          <p className={styles.totalRotulo}>Total recebido</p>
          <div className={styles.totalValor}>
            <span className={styles.totalSub}>{rotuloQtd}</span>
            <strong>{formatBRL(resumo.totalRecebido)}</strong>
          </div>
        </div>

        {(resumo.quantidadeVendas > 0 ||
          resumo.quantidadeParciais > 0 ||
          resumo.quantidadeQuitacoes > 0 ||
          resumo.descontosConcedidos > 0) && (
          <div className={styles.resumoLista} aria-label="Detalhamento da movimentação">
            {resumo.quantidadeVendas > 0 && (
              <div className={`${styles.linha} ${styles.linhaSecundaria}`}>
                <span>Vendas integrais</span>
                <span>{resumo.quantidadeVendas}</span>
              </div>
            )}
            {resumo.quantidadeParciais > 0 && (
              <div className={`${styles.linha} ${styles.linhaSecundaria}`}>
                <span>Recebimentos parciais</span>
                <span>{resumo.quantidadeParciais}</span>
              </div>
            )}
            {resumo.quantidadeQuitacoes > 0 && (
              <div className={`${styles.linha} ${styles.linhaSecundaria}`}>
                <span>Quitações de parciais</span>
                <span>{resumo.quantidadeQuitacoes}</span>
              </div>
            )}
            {resumo.descontosConcedidos > 0 && (
              <div className={`${styles.linha} ${styles.linhaSecundaria}`}>
                <span>Descontos concedidos</span>
                <span>-{formatBRL(resumo.descontosConcedidos)}</span>
              </div>
            )}
          </div>
        )}

        {resumo.orcamentosAbertosHoje.quantidade > 0 && (
          <div className={styles.avisoAberto} aria-label="Orçamentos em aberto do dia">
            <p className={styles.avisoTitulo}>Em aberto hoje (não recebido)</p>
            <div className={styles.linha}>
              <span>
                {resumo.orcamentosAbertosHoje.quantidade}{" "}
                {resumo.orcamentosAbertosHoje.quantidade === 1 ? "orçamento" : "orçamentos"}
              </span>
              <strong>{formatBRL(resumo.orcamentosAbertosHoje.valorRestante)}</strong>
            </div>
          </div>
        )}
      </section>

      <section className={styles.secao} aria-label="Lançamentos do dia">
        <h2 className={styles.tituloSecao}>Lançamentos do dia</h2>
        {!resumo.lancamentos.length ? (
          <p className={styles.vazio}>Nenhum recebimento registrado neste dia.</p>
        ) : (
          <>
            <ol className={styles.itens}>
              {resumo.lancamentos.map(item => (
                <li key={item.id} className={styles.item}>
                  <span className={styles.itemDesc}>
                    #{item.numero} {item.cliente}
                  </span>
                  <span className={styles.itemForma}>
                    {formaCurta(item.forma)}{item.tipo !== "venda" ? "*" : ""}
                  </span>
                  <strong className={styles.itemValor}>{formatBRL(item.valor)}</strong>
                </li>
              ))}
            </ol>
            {(resumo.quantidadeParciais > 0 || resumo.quantidadeQuitacoes > 0) && (
              <p className={styles.legendaParcial}>* recebimento parcial ou quitação</p>
            )}
          </>
        )}
      </section>

      <footer className={styles.rodape}>
        <div className={styles.assinaturaLinha} aria-hidden="true" />
        <p className={styles.assinaturaNome}>Conferência: {resumo.usuario.nome}</p>
        <p className={styles.rodapeNota}>Documento interno de conferência</p>
      </footer>
    </article>
  );
}
