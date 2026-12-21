import { describe, expect, it } from "vitest";
import { cargarEntorno } from "../src/config/entorno.ts";
import { BancoSocioSimulado } from "../src/integraciones/banco-socio/simulado.ts";
import { calcularCronograma } from "../src/modulos/desembolsos/cronograma.ts";

const IBAN_FICTICIO = "CR05015202001026284066";

describe("banco socio simulado", () => {
  it("es idempotente por clave", async () => {
    const b = new BancoSocioSimulado();
    const s = { claveIdempotencia: "d1", ibanDestino: IBAN_FICTICIO, montoCentimos: 100n, descripcion: "x" };
    const a = await b.enviarTransferenciaSinpe(s);
    const c = await b.enviarTransferenciaSinpe(s);
    expect(a.estado).toBe("exitosa");
    expect(c.referenciaBanco).toBe(a.referenciaBanco);
  });

  it("simula cuenta inexistente y fondos insuficientes", async () => {
    const b = new BancoSocioSimulado();
    const t = await b.enviarTransferenciaSinpe({ claveIdempotencia: "d2", ibanDestino: "CR05015202001026280000", montoCentimos: 100n, descripcion: "x" });
    expect(t.estado).toBe("fallida");
    const m = await b.registrarMandatoDebito({ ibanCliente: IBAN_FICTICIO, identificacionCliente: "102340567", referenciaInterna: "r" });
    const d = await b.ejecutarDebitoDirecto({ claveIdempotencia: "c1", referenciaMandato: m.referenciaMandato, montoCentimos: 1099n, descripcion: "x" });
    expect(d.estado).toBe("fallida");
  });
});

describe("cronograma", () => {
  it("la suma del principal de las cuotas es igual al monto", () => {
    const cuotas = calcularCronograma(10_000_001n, 60, 3600, new Date("2026-01-01T00:00:00Z"));
    expect(cuotas).toHaveLength(4);
    expect(cuotas.reduce((a, q) => a + q.principalCentimos, 0n)).toBe(10_000_001n);
    expect(cuotas[0]!.fechaVencimiento).toBe("2026-01-16");
  });
});

describe("entorno", () => {
  const base = { DATABASE_URL: "postgres://u:p@localhost/db", PANEL_TOKEN: "x".repeat(32), OTP_SECRETO: "s".repeat(32) };
  it("bloquea el banco socio real", () => {
    expect(() => cargarEntorno({ ...base, BANCO_SOCIO_MODO: "real" })).toThrow();
  });
  it("bloquea scoring activo en producción", () => {
    expect(() => cargarEntorno({ ...base, NODE_ENV: "production", OTP_CODIGO_PRUEBA: "123456", SCORING_MODO: "activo" })).toThrow(/FEDE/);
  });
  it("exige OTP_CODIGO_PRUEBA con SMS simulado en producción", () => {
    expect(() => cargarEntorno({ ...base, NODE_ENV: "production" })).toThrow(/OTP_CODIGO_PRUEBA/);
    expect(cargarEntorno({ ...base, NODE_ENV: "production", OTP_CODIGO_PRUEBA: "123456" }).SMS_PROVEEDOR).toBe("simulado");
  });
  it("por defecto el scoring está en modo sombra", () => {
    expect(cargarEntorno(base).SCORING_MODO).toBe("sombra");
  });
});
