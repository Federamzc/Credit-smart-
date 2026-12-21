import { construirApp } from "./app.ts";
import { cargarEntorno } from "./config/entorno.ts";
import { crearDb } from "./db/cliente.ts";
import { crearBancoSocio } from "./integraciones/banco-socio/index.ts";
import { ProveedorKycSimulado } from "./modulos/kyc/proveedor.ts";

const entorno = cargarEntorno();
const app = construirApp({
  entorno,
  db: crearDb(entorno.DATABASE_URL, entorno.DB_POOL_MAX),
  banco: crearBancoSocio(entorno),
  kyc: new ProveedorKycSimulado(),
});

app.listen({ port: entorno.PUERTO, host: "0.0.0.0" }).catch((e) => {
  app.log.error(e);
  process.exit(1);
});
