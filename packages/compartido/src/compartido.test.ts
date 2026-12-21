import { describe, expect, it } from "vitest";
import {
  aproximarUbicacion,
  colonesACentimos,
  esCedulaFisicaValida,
  esquemaRegistro,
  formatearColones,
  normalizarTelefonoCR,
} from "./index.ts";

describe("identificación", () => {
  it("valida cédula física con o sin guiones", () => {
    expect(esCedulaFisicaValida("1-0234-0567")).toBe(true);
    expect(esCedulaFisicaValida("012340567")).toBe(false);
    expect(esCedulaFisicaValida("12345")).toBe(false);
  });
  it("normaliza teléfonos móviles", () => {
    expect(normalizarTelefonoCR("+506 8888-0000")).toBe("88880000");
    expect(normalizarTelefonoCR("2222-0000")).toBeNull();
  });
});

describe("dinero", () => {
  it("convierte y formatea colones", () => {
    expect(colonesACentimos(150000)).toBe(15_000_000n);
    expect(formatearColones(15_000_050n)).toBe("₡150 000,50");
  });
});

describe("ubicación", () => {
  it("redondea a ~1 km", () => {
    expect(aproximarUbicacion(9.934712, -84.087654)).toEqual({ latitud: 9.93, longitud: -84.09 });
  });
});

describe("registro", () => {
  const base = {
    tipoIdentificacion: "cedula_fisica" as const,
    identificacion: "1-0234-0567",
    nombre: "Persona",
    apellidos: "Sintética Prueba",
    fechaNacimiento: "1990-01-01",
    telefono: "8888 0000",
  };
  it("exige términos y privacidad", () => {
    const r = esquemaRegistro.safeParse({
      ...base,
      consentimientos: [{ tipo: "terminos_condiciones", versionDocumento: "v1", otorgado: true }],
    });
    expect(r.success).toBe(false);
  });
  it("acepta un registro completo", () => {
    const r = esquemaRegistro.safeParse({
      ...base,
      consentimientos: [
        { tipo: "terminos_condiciones", versionDocumento: "v1", otorgado: true },
        { tipo: "politica_privacidad", versionDocumento: "v1", otorgado: true },
        { tipo: "ubicacion_aproximada", versionDocumento: "v1", otorgado: false },
      ],
    });
    expect(r.success).toBe(true);
  });
});
