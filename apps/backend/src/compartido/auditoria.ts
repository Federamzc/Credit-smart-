import type pg from "pg";

export interface EventoAuditoria {
  actorTipo: "cliente" | "interno" | "sistema";
  actorId?: string | null;
  accion: string;
  entidad: string;
  entidadId?: string | null;
  datos?: Record<string, unknown>;
}

type Ejecutor = Pick<pg.Pool, "query"> | Pick<pg.PoolClient, "query">;

export async function registrarAuditoria(db: Ejecutor, e: EventoAuditoria): Promise<void> {
  await db.query(
    `INSERT INTO eventos_auditoria (actor_tipo, actor_id, accion, entidad, entidad_id, datos)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [e.actorTipo, e.actorId ?? null, e.accion, e.entidad, e.entidadId ?? null, JSON.stringify(e.datos ?? {})],
  );
}
