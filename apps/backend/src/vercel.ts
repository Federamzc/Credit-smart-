/**
 * Punto de entrada para Vercel (función serverless de Node).
 * Reutiliza la misma app Fastify del monolito; se inicializa una vez por instancia.
 * Lo empaqueta `scripts/construir-vercel.mjs` en `.vercel/output` (Build Output API v3).
 */
import type { IncomingMessage, ServerResponse } from "node:http";
import type { FastifyInstance } from "fastify";
import { construirApp } from "./app.ts";
import { cargarEntorno } from "./config/entorno.ts";
import { crearDb } from "./db/cliente.ts";
import { crearBancoSocio } from "./integraciones/banco-socio/index.ts";
import { ProveedorSmsSimulado } from "./modulos/autenticacion/sms.ts";
import { ProveedorKycSimulado } from "./modulos/kyc/proveedor.ts";

let appLista: Promise<FastifyInstance> | undefined;

function obtenerApp(): Promise<FastifyInstance> {
  if (!appLista) {
    appLista = (async () => {
      const entorno = cargarEntorno();
      const app = construirApp({
        entorno,
        db: crearDb(entorno.DATABASE_URL, entorno.DB_POOL_MAX),
        banco: crearBancoSocio(entorno),
        kyc: new ProveedorKycSimulado(),
        sms: new ProveedorSmsSimulado(),
      });
      await app.ready();
      return app;
    })().catch((e) => {
      appLista = undefined; // reintentar en la próxima invocación
      throw e;
    });
  }
  return appLista;
}

export default async function manejador(req: IncomingMessage, res: ServerResponse) {
  try {
    const app = await obtenerApp();
    app.server.emit("request", req, res);
  } catch (e) {
    console.error("No se pudo iniciar la app:", (e as Error).message);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ error: "configuracion_invalida" }));
  }
}
