import type { ContextoEvaluacion, Decision } from "./politica.ts";

/**
 * Credit score alternativo — VERSIÓN PLACEHOLDER, SIN CALIBRAR.
 * Tarjeta de puntuación aditiva solo para tener el flujo de punta a punta. Los pesos NO
 * tienen validez estadística: el equipo de datos y riesgo debe reemplazarlos por un modelo
 * entrenado con datos sintéticos/pilotos, con pruebas de sesgo y explicabilidad.
 *
 * Restricciones de diseño:
 * - Solo usa señales con consentimiento vigente; si no hay consentimiento, la señal es neutra.
 * - No usa sexo, etnia, religión, nacionalidad ni otros atributos protegidos.
 * - La ubicación solo entra como "consentida sí/no", nunca como zona geográfica
 *   (evitar discriminación por zona hasta que riesgo y cumplimiento lo revisen).
 */
export const VERSION_MODELO = "alt-v0-placeholder";

export interface ResultadoModelo {
  version: string;
  puntaje: number; // 300–850
  banda: "A" | "B" | "C" | "D" | "E";
  decision: Decision;
  contribuciones: Record<string, number>;
}

export function puntuarModeloAlternativo(c: ContextoEvaluacion): ResultadoModelo {
  const contribuciones: Record<string, number> = {
    base: 500,
    historial_pagos: Math.min(c.creditosPagados, 5) * 30,
    atraso_historico: c.diasMaxAtrasoHistorico > 0 ? -Math.min(c.diasMaxAtrasoHistorico, 60) * 2 : 20,
    antiguedad_cuenta: Math.min(Math.floor(c.antiguedadCuentaDias / 30), 12) * 5,
    kyc: c.estadoKyc === "aprobado" ? 40 : 0,
    dispositivo_informado: c.sistemaOperativo ? 10 : 0,
    ubicacion_consentida: c.ubicacionConsentida ? 10 : 0,
    relacion_monto_plazo: Number(c.montoCentimos / 100n) / Math.max(c.plazoDias, 1) > 5_000 ? -30 : 0,
  };
  const bruto = Object.values(contribuciones).reduce((a, b) => a + b, 0);
  const puntaje = Math.max(300, Math.min(850, Math.round(bruto)));
  const banda = puntaje >= 720 ? "A" : puntaje >= 650 ? "B" : puntaje >= 580 ? "C" : puntaje >= 500 ? "D" : "E";
  const decision: Decision = banda === "A" || banda === "B" ? "aprobar" : banda === "C" ? "revision_manual" : "rechazar";
  return { version: VERSION_MODELO, puntaje, banda, decision, contribuciones };
}
