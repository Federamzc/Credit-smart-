import { describe, expect, it } from "vitest";
import { evaluarSolicitud } from "../src/modulos/scoring/evaluador.ts";
import type { ContextoEvaluacion } from "../src/modulos/scoring/politica.ts";

const base: ContextoEvaluacion = {
  edadAnios: 30,
  estadoKyc: "aprobado",
  montoCentimos: 5_000_000n,
  plazoDias: 30,
  creditosPagados: 0,
  tieneMoraActiva: false,
  diasMaxAtrasoHistorico: 0,
  sistemaOperativo: "android",
  ubicacionConsentida: true,
  antiguedadCuentaDias: 0,
};

describe("evaluación en modo sombra", () => {
  it("decide la política aunque el modelo opine distinto", () => {
    const r = evaluarSolicitud({ ...base, estadoKyc: "aprobado" }, "sombra");
    expect(r.politica.decision).toBe("aprobar");
    expect(r.decisionFinal).toBe("aprobar");
    expect(r.modelo.puntaje).toBeGreaterThanOrEqual(300);
  });

  it("rechaza menores de edad", () => {
    expect(evaluarSolicitud({ ...base, edadAnios: 17 }, "sombra").decisionFinal).toBe("rechazar");
  });

  it("manda a revisión si el monto supera el límite del primer crédito", () => {
    const r = evaluarSolicitud({ ...base, montoCentimos: 20_000_000n }, "sombra");
    expect(r.decisionFinal).toBe("revision_manual");
  });

  it("sin consentimiento, las señales alternativas no suman", () => {
    const con = evaluarSolicitud(base, "sombra").modelo.puntaje;
    const sin = evaluarSolicitud({ ...base, sistemaOperativo: null, ubicacionConsentida: false }, "sombra").modelo.puntaje;
    expect(sin).toBeLessThan(con);
  });
});

describe("modo activo", () => {
  it("la política sigue siendo un piso", () => {
    const r = evaluarSolicitud({ ...base, tieneMoraActiva: true }, "activo");
    expect(r.decisionFinal).toBe("rechazar");
  });
});
