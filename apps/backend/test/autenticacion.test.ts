import { describe, expect, it } from "vitest";
import { generarCodigo, hmac } from "../src/modulos/autenticacion/servicio.ts";
import { esTelefonoDePrueba } from "../src/modulos/autenticacion/sms.ts";

const base = { OTP_SECRETO: "s".repeat(32), SMS_PROVEEDOR: "simulado" as const, SESION_HORAS: 24, OTP_CODIGO_PRUEBA: "246810" };

describe("códigos OTP", () => {
  it("en desarrollo genera códigos aleatorios de 6 dígitos", () => {
    const c = generarCodigo({ ...base, NODE_ENV: "development" }, "88880000");
    expect(c).toMatch(/^\d{6}$/);
  });

  it("en producción con SMS simulado solo acepta teléfonos de prueba y usa el código fijo", () => {
    const prod = { ...base, NODE_ENV: "production" as const };
    expect(generarCodigo(prod, "80000001")).toBe("246810");
    expect(() => generarCodigo(prod, "88880000")).toThrow(/números de prueba/);
  });

  it("identifica el rango de teléfonos de prueba", () => {
    expect(esTelefonoDePrueba("80001234")).toBe(true);
    expect(esTelefonoDePrueba("80101234")).toBe(false);
  });

  it("el hash depende del secreto y no revela el código", () => {
    const a = hmac("a".repeat(32), "80000001:123456");
    expect(a).not.toContain("123456");
    expect(a).not.toBe(hmac("b".repeat(32), "80000001:123456"));
  });
});
