/**
 * Validaciones de identificación costarricense.
 * Cédula física: 9 dígitos (p. ej. 1-0234-0567 → 102340567), primer dígito 1–9.
 * DIMEX (residentes extranjeros): 11 o 12 dígitos.
 * Cumplimiento debe confirmar los formatos aceptados antes de producción.
 */
export type TipoIdentificacion = "cedula_fisica" | "dimex";

export function normalizarIdentificacion(valor: string): string {
  return valor.replace(/[\s-]/g, "");
}

export function esCedulaFisicaValida(valor: string): boolean {
  return /^[1-9]\d{8}$/.test(normalizarIdentificacion(valor));
}

export function esDimexValido(valor: string): boolean {
  return /^\d{11,12}$/.test(normalizarIdentificacion(valor));
}

export function esIdentificacionValida(tipo: TipoIdentificacion, valor: string): boolean {
  return tipo === "cedula_fisica" ? esCedulaFisicaValida(valor) : esDimexValido(valor);
}

/** Teléfono móvil CR: 8 dígitos que empiezan en 5, 6, 7 u 8; acepta prefijo +506. */
export function normalizarTelefonoCR(valor: string): string | null {
  const digitos = valor.replace(/\D/g, "").replace(/^506(?=\d{8}$)/, "");
  return /^[5-8]\d{7}$/.test(digitos) ? digitos : null;
}
