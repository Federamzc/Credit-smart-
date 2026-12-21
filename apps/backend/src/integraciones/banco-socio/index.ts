import type { Entorno } from "../../config/entorno.ts";
import { BancoSocioSimulado } from "./simulado.ts";
import type { BancoSocio } from "./tipos.ts";

export type { BancoSocio } from "./tipos.ts";

export function crearBancoSocio(entorno: Pick<Entorno, "BANCO_SOCIO_MODO">): BancoSocio {
  if (entorno.BANCO_SOCIO_MODO !== "simulado") {
    throw new Error("Solo el banco socio simulado está disponible en la fase de validación.");
  }
  return new BancoSocioSimulado();
}
