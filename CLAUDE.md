# CLAUDE.md — Reglas del repositorio

App fintech de crédito para Costa Rica. Fase actual: **validación**. Todo el producto, la
documentación y los mensajes al cliente van **en español**.

## Límites obligatorios (no negociables)

1. **Nada a producción sin aprobación de FEDE.** Ningún agente ni persona despliega,
   activa integraciones reales, cambia configuración de producción ni pasa el credit score
   de modo sombra a modo activo sin aprobación explícita y por escrito de FEDE.
2. **Sin datos reales de clientes.** Solo datos sintéticos (ver `datos/sinteticos/`).
   No copiar, importar ni pegar cédulas, nombres, teléfonos, cuentas IBAN, ubicaciones u
   otra información de personas reales en el código, pruebas, fixtures, logs, issues o PRs.
3. **Sin secretos en el código.** Claves, tokens, contraseñas y credenciales del banco socio
   viven solo en variables de entorno o en el gestor de secretos. `.env` nunca se versiona;
   solo `.env.example` con valores ficticios.
4. **Cada cambio en su rama con pull request.** Nada se empuja directo a `main`. Un cambio =
   una rama (`tipo/descripcion-corta`, p. ej. `feat/kyc-proveedor`) + un PR con la plantilla
   de `.github/pull_request_template.md`. No se hace merge sin revisión.

## Reglas de producto que el código debe respetar

- **Consentimiento primero.** El tipo de teléfono y la ubicación aproximada solo se
  capturan después de un consentimiento explícito, específico y revocable, registrado en la
  tabla `consentimientos` con la versión del texto aceptado. Si se revoca, se deja de capturar.
- **Ubicación aproximada, nunca exacta.** Coordenadas redondeadas a 2 decimales (~1 km)
  en el dispositivo *antes* de enviarse, más provincia/cantón. Nunca guardar GPS preciso.
- **Credit score en modo sombra.** El modelo alternativo calcula y registra su puntaje,
  pero la decisión la toma la política de reglas. Cambiar `SCORING_MODO` a `activo`
  requiere aprobación de FEDE (regla 1).
- **Banco socio simulado.** SINPE y débitos directos se usan solo a través de la interfaz
  `BancoSocio` (`apps/backend/src/integraciones/banco-socio/`). La implementación real no
  existe todavía; no conectar con APIs bancarias reales.
- **Dinero en enteros.** Montos en céntimos de colón (`bigint` / `*_centimos`). Nunca `float`.
- **Auditoría.** Toda decisión de crédito, cambio de estado y acción del panel interno
  escribe en `eventos_auditoria`.
- **Idempotencia.** Desembolsos y cobros llevan `clave_idempotencia` única.
- **Autenticación con OTP.** Códigos y tokens se guardan solo como HMAC, nunca en claro ni en
  logs. Con SMS simulado fuera de desarrollo solo entran teléfonos de prueba (8000-XXXX).
  Activar un proveedor de SMS real requiere aprobación de FEDE.

## Comandos

```bash
npm install                 # instala workspaces
docker compose up -d db     # PostgreSQL local
npm run migrar -w @credito/backend
npm run dev -w @credito/backend
npm run typecheck           # todos los workspaces con TypeScript
npm test                    # pruebas
```

## Estructura

- `apps/backend` — monolito TypeScript (Fastify + PostgreSQL): API + panel interno (`/panel`).
- `apps/movil` — app React Native (Expo).
- `packages/compartido` — tipos, esquemas y validaciones comunes (cédula, montos, etc.).
- `docs/` — arquitectura, modelo de datos, cumplimiento.
- `datos/sinteticos/` — generadores de datos ficticios.

## Equipo de Ingeniería

Los agentes viven en `.claude/agents/`: `producto`, `backend`, `movil`, `qa`, `seguridad`,
`datos-riesgo` y `cumplimiento`. `/ingenieria <tarea>` los coordina de requisito a PR.
Quien construye no aprueba su propio cambio.
