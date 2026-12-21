/**
 * Todo monto se maneja en céntimos de colón (enteros) para evitar errores de punto flotante.
 */
export type Centimos = bigint;

export function colonesACentimos(colones: number): Centimos {
  if (!Number.isFinite(colones)) throw new Error("Monto inválido");
  return BigInt(Math.round(colones * 100));
}

export function formatearColones(centimos: Centimos): string {
  const negativo = centimos < 0n;
  const abs = negativo ? -centimos : centimos;
  const enteros = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const dec = (abs % 100n).toString().padStart(2, "0");
  return `${negativo ? "-" : ""}₡${enteros},${dec}`;
}
