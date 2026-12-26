const assert = require("node:assert/strict");
const { criarLoader } = require("./load-ts.cjs");

const carregar = criarLoader(process.cwd());
const { resolverAtalhoTeclado } = carregar("src/lib/atalhosTeclado.ts");
const {
  OPCOES_PAGAMENTO_RAPIDO,
  proximoIndiceGrade,
  proximoIndiceLista,
  proximoIndicePagamento,
  indicePagamentoPorTecla,
} = carregar("src/lib/navegacaoVendaRapida.ts");

assert.equal(resolverAtalhoTeclado({ key: "F1" })?.destino, "/home");
assert.equal(resolverAtalhoTeclado({ key: "f1" })?.destino, "/home");
assert.equal(resolverAtalhoTeclado({ key: "F2" })?.destino, "/produtos?modo=venda");
assert.equal(resolverAtalhoTeclado({ key: "f2" })?.destino, "/produtos?modo=venda");
assert.equal(resolverAtalhoTeclado({ key: "F9" })?.destino, "/clientes");
assert.equal(resolverAtalhoTeclado({ key: "f9" })?.destino, "/clientes");

assert.equal(resolverAtalhoTeclado({ key: "F1", repeat: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F1", ctrlKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F2", repeat: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F2", ctrlKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F9", altKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F9", shiftKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F2", metaKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F5" }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F12" }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "Escape" }), undefined);

// Navegação na grade de produtos (2 colunas, 5 itens: [0,1], [2,3], [4]).
assert.equal(proximoIndiceGrade(-1, "ArrowDown", 5, 2), 0, "seta para baixo da busca vai para o primeiro card");
assert.equal(proximoIndiceGrade(0, "ArrowRight", 5, 2), 1);
assert.equal(proximoIndiceGrade(1, "ArrowLeft", 5, 2), 0);
assert.equal(proximoIndiceGrade(0, "ArrowDown", 5, 2), 2);
assert.equal(proximoIndiceGrade(3, "ArrowDown", 5, 2), 4, "desce para última linha incompleta");
assert.equal(proximoIndiceGrade(4, "ArrowDown", 5, 2), 4, "permanece no último item");
assert.equal(proximoIndiceGrade(2, "ArrowUp", 5, 2), 0);
assert.equal(proximoIndiceGrade(0, "ArrowUp", 5, 2), -1, "seta para cima na primeira linha volta para a busca");
assert.equal(proximoIndiceGrade(1, "ArrowUp", 5, 2), -1, "seta para cima na primeira linha (col 2) volta para a busca");
assert.equal(proximoIndiceGrade(-1, "ArrowDown", 0, 2), -1, "lista vazia mantém -1");

// Navegação em 1 coluna (mobile).
assert.equal(proximoIndiceGrade(0, "ArrowDown", 3, 1), 1);
assert.equal(proximoIndiceGrade(1, "ArrowUp", 3, 1), 0);
assert.equal(proximoIndiceGrade(0, "ArrowUp", 3, 1), -1);

// Seleção de forma de pagamento no modal rápido.
assert.deepEqual(OPCOES_PAGAMENTO_RAPIDO.map(o => o.valor), ["pix", "cartao", "dinheiro"]);
assert.equal(proximoIndicePagamento(0, "ArrowRight"), 1);
assert.equal(proximoIndicePagamento(2, "ArrowRight"), 0, "cicla do último para o primeiro");
assert.equal(proximoIndicePagamento(0, "ArrowLeft"), 2, "cicla do primeiro para o último");
assert.equal(indicePagamentoPorTecla("1"), 0);
assert.equal(indicePagamentoPorTecla("2"), 1);
assert.equal(indicePagamentoPorTecla("3"), 2);
assert.equal(indicePagamentoPorTecla("4"), -1);

// Navegação nas ações pós-conclusão (0: Imprimir cupom, 1: Sair).
assert.equal(proximoIndiceLista(0, "ArrowRight", 2), 1);
assert.equal(proximoIndiceLista(1, "ArrowRight", 2), 0);
assert.equal(proximoIndiceLista(0, "ArrowLeft", 2), 1);
assert.equal(proximoIndiceLista(1, "ArrowLeft", 2), 0);

console.log("OK: atalhos de teclado F2/F9 e navegação da venda rápida validados.");
