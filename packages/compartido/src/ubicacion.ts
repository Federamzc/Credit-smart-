/**
 * Ubicación aproximada: nunca se guarda ni se envía la coordenada exacta.
 * Redondear a 2 decimales ≈ 1,1 km de precisión.
 */
export const DECIMALES_UBICACION = 2;

export function aproximarCoordenada(valor: number): number {
  const factor = 10 ** DECIMALES_UBICACION;
  return Math.round(valor * factor) / factor;
}

export interface UbicacionAproximada {
  latitud: number;
  longitud: number;
}

export function aproximarUbicacion(latitud: number, longitud: number): UbicacionAproximada {
  return { latitud: aproximarCoordenada(latitud), longitud: aproximarCoordenada(longitud) };
}

/** Caja aproximada del territorio continental e insular de Costa Rica. */
export function estaEnCostaRica({ latitud, longitud }: UbicacionAproximada): boolean {
  return latitud >= 5.4 && latitud <= 11.3 && longitud >= -87.2 && longitud <= -82.5;
}
