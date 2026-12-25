const assert = require("node:assert/strict");
const { criarLoader } = require("./load-ts.cjs");

const { resolverAtalhoTeclado } = criarLoader(process.cwd())("src/lib/atalhosTeclado.ts");

assert.equal(resolverAtalhoTeclado({ key: "F2" })?.destino, "/produtos?modo=venda");
assert.equal(resolverAtalhoTeclado({ key: "f2" })?.destino, "/produtos?modo=venda");
assert.equal(resolverAtalhoTeclado({ key: "F9" })?.destino, "/clientes");
assert.equal(resolverAtalhoTeclado({ key: "f9" })?.destino, "/clientes");

assert.equal(resolverAtalhoTeclado({ key: "F2", repeat: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F2", ctrlKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F9", altKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F9", shiftKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F2", metaKey: true }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F5" }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "F12" }), undefined);
assert.equal(resolverAtalhoTeclado({ key: "Escape" }), undefined);

console.log("OK: atalhos de teclado F2 (venda direta) e F9 (clientes) validados.");
