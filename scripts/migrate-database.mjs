import { readFile } from "node:fs/promises";
import path from "node:path";
import { Pool } from "pg";
import { schema, importQueries } from "./database-schema.mjs";

function poolConfig(connectionString) {
  const envSsl = process.env.DATABASE_SSL?.trim().toLowerCase();
  let usarSsl = false;
  let urlLimpa = connectionString;
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get("sslmode")?.toLowerCase();
    const hostExternoSsl = /(neon\.tech|supabase\.co|amazonaws\.com|render\.com)$/i.test(parsed.hostname);
    if (envSsl === "false" || envSsl === "0" || sslMode === "disable") usarSsl = false;
    else if (envSsl === "true" || envSsl === "1" || hostExternoSsl || (sslMode && sslMode !== "disable")) usarSsl = true;
    if (usarSsl && sslMode && process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "true") {
      parsed.searchParams.delete("sslmode");
      urlLimpa = parsed.toString();
    }
  } catch {
    usarSsl = envSsl === "true" || envSsl === "1";
  }
  return {
    connectionString: urlLimpa,
    ...(usarSsl ? { ssl: { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED === "true" } } : {}),
  };
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL ausente");
  const pool = new Pool(poolConfig(process.env.DATABASE_URL));
  const registros = [];
  for (const colecao of ["categorias", "produtos", "pedidos"]) {
    const dados = JSON.parse(await readFile(path.join(process.cwd(), "data", colecao + ".json"), "utf8"));
    if (!Array.isArray(dados)) throw new Error("Arquivo inválido");
    const ids = new Set();
    for (const item of dados) {
      if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id)) throw new Error("ID inválido ou duplicado");
      if (colecao === "pedidos" && (!Number.isSafeInteger(item.numero) || item.numero < 1)) throw new Error("Número inválido");
      ids.add(item.id);
      registros.push({ colecao, id: item.id, dados: item });
    }
  }
  try {
    const dados = JSON.parse(await readFile("data/config.json", "utf8"));
    registros.push({ colecao: "config", id: "principal", dados });
  } catch (error) { if (error.code !== "ENOENT") throw error; }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const query of schema) await client.query(query);
    for (const [query, params] of importQueries(registros)) await client.query(query, params);
    await client.query("COMMIT");
    console.log("Banco preparado. Importação concluída sem sobrescrever registros existentes.");
    const res = await client.query("SELECT colecao, COUNT(*) AS total FROM oca_registros GROUP BY colecao ORDER BY colecao");
    for (const row of res.rows) console.log(row.colecao + ": " + row.total);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("Migração falhou. Verifique DATABASE_URL, conexão, permissões e os JSONs (IDs/números duplicados). Nenhuma importação parcial foi aplicada.");
  if (error?.message) console.error("Detalhe:", error.message);
  process.exitCode = 1;
});
