/**
 * Contrato con el banco socio para SINPE y débitos directos.
 * En esta fase solo existe la implementación simulada. La implementación real se agrega
 * cuando haya contrato y especificación técnica del banco, y requiere aprobación de FEDE.
 */
export type EstadoOperacion = "pendiente" | "enviada" | "exitosa" | "fallida" | "revertida";

export interface ResultadoOperacion {
  referenciaBanco: string;
  estado: EstadoOperacion;
  detalleError?: string;
}

export interface SolicitudTransferenciaSinpe {
  claveIdempotencia: string;
  ibanDestino: string;          // CR + 20 dígitos
  montoCentimos: bigint;
  descripcion: string;          // visible al cliente en su estado de cuenta
}

export interface SolicitudMandato {
  ibanCliente: string;
  identificacionCliente: string;
  referenciaInterna: string;
}

export interface SolicitudDebito {
  claveIdempotencia: string;
  referenciaMandato: string;
  montoCentimos: bigint;
  descripcion: string;
}

export interface BancoSocio {
  /** Desembolso al cliente vía SINPE (transferencia a IBAN). */
  enviarTransferenciaSinpe(s: SolicitudTransferenciaSinpe): Promise<ResultadoOperacion>;
  /** Consulta el estado de una operación previa. */
  consultarOperacion(referenciaBanco: string): Promise<ResultadoOperacion>;
  /** Registra la autorización del cliente para débitos directos. */
  registrarMandatoDebito(s: SolicitudMandato): Promise<{ referenciaMandato: string; estado: "pendiente" | "activo" | "rechazado" }>;
  /** Cobro por débito directo contra un mandato activo. */
  ejecutarDebitoDirecto(s: SolicitudDebito): Promise<ResultadoOperacion>;
}
