/**
 * Política de crédito por reglas. Es la que DECIDE mientras el modelo alternativo está en modo sombra.
 * Los parámetros son provisionales: los define y aprueba el equipo de datos y riesgo.
 */
export type Decision = "aprobar" | "rechazar" | "revision_manual";

export interface ContextoEvaluacion {
  edadAnios: number;
  estadoKyc: "pendiente" | "aprobado" | "rechazado" | "revision_manual";
  montoCentimos: bigint;
  plazoDias: number;
  creditosPagados: number;
  tieneMoraActiva: boolean;
  diasMaxAtrasoHistorico: number;
  // Señales alternativas (solo si hay consentimiento vigente; si no, null)
  sistemaOperativo: "android" | "ios" | "otro" | null;
  ubicacionConsentida: boolean;
  antiguedadCuentaDias: number;
}

export interface ResultadoPolitica {
  decision: Decision;
  motivos: string[];
  montoMaximoCentimos: bigint;
}

export const PARAMETROS_POLITICA = {
  edadMinima: 18,
  edadMaxima: 75,
  montoPrimerCreditoCentimos: 10_000_000n,  // ₡100 000
  incrementoPorCreditoPagadoCentimos: 5_000_000n, // ₡50 000
  montoMaximoAbsolutoCentimos: 50_000_000n, // ₡500 000
  atrasoMaximoTolerado: 30,
} as const;

export function evaluarPolitica(c: ContextoEvaluacion): ResultadoPolitica {
  const p = PARAMETROS_POLITICA;
  const motivos: string[] = [];
  const limite = minBig(
    p.montoPrimerCreditoCentimos + p.incrementoPorCreditoPagadoCentimos * BigInt(c.creditosPagados),
    p.montoMaximoAbsolutoCentimos,
  );

  if (c.estadoKyc === "rechazado") motivos.push("kyc_rechazado");
  if (c.edadAnios < p.edadMinima) motivos.push("menor_de_edad");
  if (c.edadAnios > p.edadMaxima) motivos.push("fuera_de_rango_edad");
  if (c.tieneMoraActiva) motivos.push("mora_activa");
  if (c.diasMaxAtrasoHistorico > p.atrasoMaximoTolerado) motivos.push("historial_atraso_grave");
  if (motivos.length > 0) return { decision: "rechazar", motivos, montoMaximoCentimos: 0n };

  if (c.estadoKyc !== "aprobado") {
    return { decision: "revision_manual", motivos: ["kyc_no_concluido"], montoMaximoCentimos: limite };
  }
  if (c.montoCentimos > limite) {
    return { decision: "revision_manual", motivos: ["monto_supera_limite"], montoMaximoCentimos: limite };
  }
  return { decision: "aprobar", motivos: ["cumple_politica"], montoMaximoCentimos: limite };
}

function minBig(a: bigint, b: bigint) {
  return a < b ? a : b;
}
