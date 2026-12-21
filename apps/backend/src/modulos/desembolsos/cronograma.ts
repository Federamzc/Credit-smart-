/**
 * Cronograma de pagos: cuotas quincenales con interés simple sobre saldo.
 * PROVISIONAL: la tasa debe quedar por debajo de la tasa máxima vigente publicada por el
 * BCCR (Ley 9859, usura). Cumplimiento valida el cálculo antes de producción.
 */
export const TASA_ANUAL_PB_PROVISIONAL = 3600; // 36,00 % anual — placeholder
const DIAS_POR_CUOTA = 15;

export interface CuotaCalculada {
  numero: number;
  fechaVencimiento: string; // YYYY-MM-DD
  principalCentimos: bigint;
  interesCentimos: bigint;
}

export function calcularCronograma(
  principalCentimos: bigint,
  plazoDias: number,
  tasaAnualPb: number,
  fechaDesembolso: Date,
): CuotaCalculada[] {
  const numeroCuotas = Math.max(1, Math.round(plazoDias / DIAS_POR_CUOTA));
  const principalBase = principalCentimos / BigInt(numeroCuotas);
  let saldo = principalCentimos;
  const cuotas: CuotaCalculada[] = [];
  for (let i = 1; i <= numeroCuotas; i++) {
    const principal = i === numeroCuotas ? saldo : principalBase;
    // interés = saldo * tasa * días / (365 * 10000), redondeado hacia abajo
    const interes = (saldo * BigInt(tasaAnualPb) * BigInt(DIAS_POR_CUOTA)) / (365n * 10_000n);
    const fecha = new Date(fechaDesembolso);
    fecha.setUTCDate(fecha.getUTCDate() + DIAS_POR_CUOTA * i);
    cuotas.push({
      numero: i,
      fechaVencimiento: fecha.toISOString().slice(0, 10),
      principalCentimos: principal,
      interesCentimos: interes,
    });
    saldo -= principal;
  }
  return cuotas;
}
