import { randomUUID } from "node:crypto";

/**
 * Proveedor de verificación de identidad (KYC). En esta fase solo hay uno simulado.
 * Pendiente (cumplimiento): elegir proveedor real, validar contra padrón/TSE según
 * normativa vigente y definir listas de sanciones/PEP a consultar.
 */
export interface ResultadoKyc {
  referenciaExterna: string;
  estado: "aprobado" | "rechazado" | "revision_manual";
  motivo?: string;
  detalle: Record<string, unknown>;
}

export interface EntradaKyc {
  tipoIdentificacion: "cedula_fisica" | "dimex";
  identificacion: string;
  nombre: string;
  apellidos: string;
  fechaNacimiento: string;
}

export interface ProveedorKyc {
  verificar(entrada: EntradaKyc): Promise<ResultadoKyc>;
}

/**
 * Reglas simuladas: identificación terminada en "9" → revisión manual; en "0" → rechazada.
 */
export class ProveedorKycSimulado implements ProveedorKyc {
  async verificar(e: EntradaKyc): Promise<ResultadoKyc> {
    const ultimo = e.identificacion.at(-1);
    const referenciaExterna = `SIM-KYC-${randomUUID()}`;
    if (ultimo === "0") {
      return { referenciaExterna, estado: "rechazado", motivo: "Identidad no coincide (simulado)", detalle: { simulado: true } };
    }
    if (ultimo === "9") {
      return { referenciaExterna, estado: "revision_manual", motivo: "Coincidencia parcial (simulado)", detalle: { simulado: true } };
    }
    return { referenciaExterna, estado: "aprobado", detalle: { simulado: true, prueba_vida: "ok" } };
  }
}
