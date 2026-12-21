import pg from "pg";

export type Db = pg.Pool;

export function crearDb(url: string, max = 10): Db {
  return new pg.Pool({ connectionString: url, max });
}

/** Ejecuta `fn` dentro de una transacción. */
export async function enTransaccion<T>(db: Db, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const conexion = await db.connect();
  try {
    await conexion.query("BEGIN");
    const r = await fn(conexion);
    await conexion.query("COMMIT");
    return r;
  } catch (e) {
    await conexion.query("ROLLBACK");
    throw e;
  } finally {
    conexion.release();
  }
}
