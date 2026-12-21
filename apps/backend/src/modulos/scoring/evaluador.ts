import { puntuarModeloAlternativo, type ResultadoModelo } from "./modelo-alternativo.ts";
import { evaluarPolitica, type ContextoEvaluacion, type Decision, type ResultadoPolitica } from "./politica.ts";

export type ModoScoring = "sombra" | "activo";

export interface ResultadoEvaluacion {
  modo: ModoScoring;
  politica: ResultadoPolitica;
  modelo: ResultadoModelo;
  decisionFinal: Decision;
}

/**
 * Modo sombra: decide la política; el modelo solo se registra para comparar.
 * Modo activo (requiere aprobación de FEDE): la política sigue siendo un piso — si rechaza,
 * se rechaza; si aprueba, decide el modelo.
 */
export function evaluarSolicitud(contexto: ContextoEvaluacion, modo: ModoScoring): ResultadoEvaluacion {
  const politica = evaluarPolitica(contexto);
  const modelo = puntuarModeloAlternativo(contexto);
  let decisionFinal: Decision = politica.decision;
  if (modo === "activo" && politica.decision === "aprobar") {
    decisionFinal = modelo.decision;
  }
  return { modo, politica, modelo, decisionFinal };
}
