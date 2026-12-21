import type { Entorno } from "./config/entorno.ts";
import type { Db } from "./db/cliente.ts";
import type { BancoSocio } from "./integraciones/banco-socio/index.ts";
import type { ProveedorSms } from "./modulos/autenticacion/sms.ts";
import type { ProveedorKyc } from "./modulos/kyc/proveedor.ts";

/** Dependencias compartidas del monolito, inyectadas en cada módulo. */
export interface Contexto {
  entorno: Entorno;
  db: Db;
  banco: BancoSocio;
  kyc: ProveedorKyc;
  sms: ProveedorSms;
}
