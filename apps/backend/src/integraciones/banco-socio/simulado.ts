import { randomUUID } from "node:crypto";
import type {
  BancoSocio,
  ResultadoOperacion,
  SolicitudDebito,
  SolicitudMandato,
  SolicitudTransferenciaSinpe,
} from "./tipos.ts";

/**
 * Banco socio simulado, en memoria. Reglas deterministas para poder probar escenarios:
 * - IBAN que termina en "0000" → transferencia fallida (cuenta inexistente).
 * - Débito cuyo monto termina en 99 céntimos → fondos insuficientes.
 * - La misma clave de idempotencia devuelve el mismo resultado sin duplicar la operación.
 */
export class BancoSocioSimulado implements BancoSocio {
  private operaciones = new Map<string, ResultadoOperacion>();
  private porClave = new Map<string, string>();
  private mandatos = new Map<string, SolicitudMandato>();

  async enviarTransferenciaSinpe(s: SolicitudTransferenciaSinpe): Promise<ResultadoOperacion> {
    return this.idempotente(s.claveIdempotencia, () => {
      if (!/^CR\d{20}$/.test(s.ibanDestino)) {
        return { estado: "fallida", detalleError: "IBAN inválido" };
      }
      if (s.ibanDestino.endsWith("0000")) {
        return { estado: "fallida", detalleError: "Cuenta destino inexistente (simulado)" };
      }
      return { estado: "exitosa" };
    });
  }

  async consultarOperacion(referenciaBanco: string): Promise<ResultadoOperacion> {
    const op = this.operaciones.get(referenciaBanco);
    if (!op) return { referenciaBanco, estado: "fallida", detalleError: "Operación desconocida" };
    return op;
  }

  async registrarMandatoDebito(s: SolicitudMandato) {
    if (!/^CR\d{20}$/.test(s.ibanCliente)) {
      return { referenciaMandato: "", estado: "rechazado" as const };
    }
    const referenciaMandato = `SIM-MAN-${randomUUID()}`;
    this.mandatos.set(referenciaMandato, s);
    return { referenciaMandato, estado: "activo" as const };
  }

  async ejecutarDebitoDirecto(s: SolicitudDebito): Promise<ResultadoOperacion> {
    return this.idempotente(s.claveIdempotencia, () => {
      if (!this.mandatos.has(s.referenciaMandato)) {
        return { estado: "fallida", detalleError: "Mandato inexistente" };
      }
      if (s.montoCentimos % 100n === 99n) {
        return { estado: "fallida", detalleError: "Fondos insuficientes (simulado)" };
      }
      return { estado: "exitosa" };
    });
  }

  private idempotente(
    clave: string,
    ejecutar: () => Omit<ResultadoOperacion, "referenciaBanco">,
  ): ResultadoOperacion {
    const previa = this.porClave.get(clave);
    if (previa) return this.operaciones.get(previa)!;
    const resultado: ResultadoOperacion = { referenciaBanco: `SIM-${randomUUID()}`, ...ejecutar() };
    this.operaciones.set(resultado.referenciaBanco, resultado);
    this.porClave.set(clave, resultado.referenciaBanco);
    return resultado;
  }
}
