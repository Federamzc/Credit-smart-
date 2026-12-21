import { z } from "zod";
import { esIdentificacionValida, normalizarTelefonoCR } from "./identificacion.ts";
import { aproximarCoordenada } from "./ubicacion.ts";

export const TIPOS_CONSENTIMIENTO = [
  "terminos_condiciones",
  "politica_privacidad",
  "datos_dispositivo",
  "ubicacion_aproximada",
  "consulta_buro",
] as const;
export type TipoConsentimiento = (typeof TIPOS_CONSENTIMIENTO)[number];

/** Consentimientos sin los cuales no se puede crear la cuenta. */
export const CONSENTIMIENTOS_OBLIGATORIOS: TipoConsentimiento[] = [
  "terminos_condiciones",
  "politica_privacidad",
];

export const esquemaConsentimiento = z.object({
  tipo: z.enum(TIPOS_CONSENTIMIENTO),
  versionDocumento: z.string().min(1),
  otorgado: z.boolean(),
});

export const esquemaRegistro = z
  .object({
    tipoIdentificacion: z.enum(["cedula_fisica", "dimex"]),
    identificacion: z.string(),
    nombre: z.string().min(1).max(100),
    apellidos: z.string().min(1).max(150),
    fechaNacimiento: z.string().date(),
    telefono: z.string().transform((v, ctx) => {
      const n = normalizarTelefonoCR(v);
      if (!n) ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Teléfono inválido" });
      return n ?? "";
    }),
    correo: z.string().email().optional(),
    consentimientos: z.array(esquemaConsentimiento).min(1),
  })
  .superRefine((d, ctx) => {
    if (!esIdentificacionValida(d.tipoIdentificacion, d.identificacion)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["identificacion"], message: "Identificación inválida" });
    }
    for (const tipo of CONSENTIMIENTOS_OBLIGATORIOS) {
      if (!d.consentimientos.some((c) => c.tipo === tipo && c.otorgado)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["consentimientos"], message: `Falta consentimiento: ${tipo}` });
      }
    }
  });
export type DatosRegistro = z.infer<typeof esquemaRegistro>;

const coordenadaAproximada = z
  .number()
  .refine((v) => aproximarCoordenada(v) === v, {
    message: "La coordenada debe venir redondeada desde el dispositivo",
  });

export const esquemaDatosDispositivo = z.object({
  sistemaOperativo: z.enum(["android", "ios", "otro"]),
  versionSistema: z.string().max(30).optional(),
  marca: z.string().max(50).optional(),
  modelo: z.string().max(80).optional(),
});

export const esquemaUbicacion = z.object({
  latitud: coordenadaAproximada,
  longitud: coordenadaAproximada,
  provincia: z.string().max(30).optional(),
  canton: z.string().max(60).optional(),
});

export const esquemaSolicitud = z.object({
  montoColones: z.number().int().min(10_000).max(500_000),
  plazoDias: z.number().int().refine((v) => [15, 30, 60, 90].includes(v), "Plazo no ofrecido"),
  proposito: z.enum(["capital_trabajo", "emergencia", "educacion", "salud", "hogar", "otro"]),
});
export type DatosSolicitud = z.infer<typeof esquemaSolicitud>;
