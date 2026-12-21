/**
 * Migrador mínimo: aplica en orden los archivos .sql de ./migraciones que no se hayan aplicado.
 * Uso: npm run migrar -w @credito/backend  (requiere DATABASE_URL)
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crearDb } from "./cliente.ts";

const carpeta = join(fileURLToPath(new URL(".", import.meta.url)), "migraciones");

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Falta DATABASE_URL");
  const db = crearDb(url);
  try {
    await db.query(
      "CREATE TABLE IF NOT EXISTS migraciones_aplicadas (nombre TEXT PRIMARY KEY, aplicada_en TIMESTAMPTZ NOT NULL DEFAULT now())",
    );
    const aplicadas = new Set(
      (await db.query<{ nombre: string }>("SELECT nombre FROM migraciones_aplicadas")).rows.map((r) => r.nombre),
    );
    const archivos = (await readdir(carpeta)).filter((a) => a.endsWith(".sql")).sort();
    for (const archivo of archivos) {
      if (aplicadas.has(archivo)) continue;
      const sql = await readFile(join(carpeta, archivo), "utf8");
      await db.query("BEGIN");
      try {
        await db.query(sql);
        await db.query("INSERT INTO migraciones_aplicadas (nombre) VALUES ($1)", [archivo]);
        await db.query("COMMIT");
        console.log(`✔ ${archivo}`);
      } catch (e) {
        await db.query("ROLLBACK");
        throw e;
      }
    }
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
