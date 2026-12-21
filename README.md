# Credit Smart

App de crédito para Costa Rica. **Fase 1: validación.** Todo en español.

> Antes de contribuir lee [`CLAUDE.md`](CLAUDE.md): nada a producción sin aprobación de FEDE,
> sin datos reales de clientes, sin secretos en el código, cada cambio en su rama con PR.

## Producto mínimo

| Etapa | Estado en este esqueleto |
|---|---|
| Inicio de sesión con código por SMS (OTP) | ✅ API + pantallas; SMS **simulado** |
| Registro con consentimiento (tipo de teléfono, ubicación aproximada) | ✅ API + pantallas |
| KYC | ✅ con proveedor **simulado** |
| Solicitud de crédito | ✅ API + pantalla |
| Evaluación con credit score alternativo | ✅ política decide; modelo en **modo sombra** (pesos placeholder) |
| Desembolso vía banco socio (SINPE) | ✅ interfaz + implementación **simulada** |
| Cobro (débito directo / SINPE Móvil) | ✅ débito directo simulado; SINPE Móvil entrante pendiente |
| Panel interno | ✅ lista de solicitudes, política vs. modelo, botón de desembolso |

## Estructura

```
apps/
  backend/                 Monolito TypeScript (Fastify + PostgreSQL) — API + panel interno
    src/db/migraciones/    Modelo de datos (SQL)
    src/modulos/           registro · kyc · solicitudes · scoring · desembolsos · cobros · panel
    src/integraciones/     banco-socio (interfaz BancoSocio + simulado)
    test/
  movil/                   App React Native (Expo)
packages/compartido/       Validaciones y esquemas comunes (cédula, teléfono, montos, ubicación)
datos/sinteticos/          Generador de datos ficticios
docs/                      arquitectura · modelo-datos · cumplimiento
```

## Arranque local

```bash
cp .env.example .env              # ajustar PANEL_TOKEN local
npm install
docker compose up -d db
set -a && . ./.env && set +a
npm run migrar -w @credito/backend
npm run dev -w @credito/backend   # API en :3000, panel en /panel (usuario cualquiera, clave PANEL_TOKEN)
npm run typecheck && npm test

cd apps/movil && npm install && npm run inicio   # app móvil (Expo)
```

## Siguientes pasos por agente

Cada tarea va en su propia rama y PR. Nada se despliega sin aprobación de FEDE.

### Backend
1. Proveedor de SMS real (con aprobación de FEDE) y límite de intentos por IP además de por teléfono.
2. SSO y roles para el panel (`usuarios_internos`), con `actor_id` real en auditoría.
3. Cobro: proceso programado de cuotas vencidas, reintentos, mora y registro de pagos SINPE Móvil entrantes (webhook simulado + conciliación).
4. Endpoints de revocación y consulta de consentimientos; detener captura al revocar.
5. Pruebas de integración contra PostgreSQL en CI (servicio `postgres` en GitHub Actions).
6. Definir con el banco socio la especificación real de `BancoSocio` (sin implementarla hasta aprobación).

### Móvil
1. Navegación (react-navigation), retomar la sesión guardada al abrir la app y cerrar sesión.
2. Validación de formularios con `@credito/compartido`, reenvío de código y mensajes de error claros.
3. Pantalla de perfil para ver y revocar consentimientos.
4. Integrar el SDK del proveedor KYC (documento + prueba de vida) cuando se elija.
5. Pantallas de crédito activo, cronograma y pago; registro de cuenta IBAN y mandato de débito.
6. Accesibilidad y pruebas en dispositivos Android de gama baja (mayoría del mercado objetivo).

### Datos y riesgo
1. Reemplazar `alt-v0-placeholder` por un modelo entrenado (datos sintéticos / piloto), con versión y documentación.
2. Tablero de modo sombra: concordancia política vs. modelo, distribución de puntajes, y desempeño real cuando haya pagos.
3. Pruebas de sesgo y explicabilidad; confirmar que ninguna variable actúa como proxy de atributos protegidos.
4. Calibrar parámetros de política (límites, plazos, tasa) y criterios para salir de modo sombra — la activación la aprueba FEDE.
5. Ampliar el generador de datos sintéticos con historiales de pago.

### Cumplimiento
1. Revisar `docs/cumplimiento.md` con asesoría legal: Ley 8968/PRODHAB, Ley 7786/8204 y SUGEF, Ley 9859 (tasa máxima), Ley 7472.
2. Redactar textos legales y de consentimiento versionados (`VERSION_TEXTOS` en la app).
3. Definir política KYC/AML por monto, listas de sanciones y PEP, y retención de datos.
4. Validar el contrato y responsabilidades con el banco socio.

### QA
1. Plan de pruebas del flujo completo con los escenarios del simulado (IBAN `…0000` falla; débito con `…99` céntimos sin fondos; cédula `…0` KYC rechazado, `…9` revisión manual).
2. Pruebas E2E de la API (registro → solicitud → desembolso → cobro) y de la app (Detox o Maestro).
3. Pruebas de consentimiento: sin consentimiento no se guarda dispositivo ni ubicación; coordenadas no redondeadas se rechazan.
4. Revisar en cada PR la lista de verificación de `CLAUDE.md` (sin datos reales, sin secretos).

## Despliegue en Vercel (backend + panel)

> **Regla 1 de `CLAUDE.md`:** conectar o promover un despliegue a producción requiere la
> aprobación explícita de FEDE. La app móvil no se despliega en Vercel (se distribuye con Expo/EAS).

El monolito corre como **una sola función de Vercel**: `npm run build:vercel` empaqueta
`apps/backend/src/vercel.ts` con esbuild en `.vercel/output` (Build Output API v3) y todas las
rutas (`/salud`, `/v1/*`, `/panel`) llegan a esa función. `vercel.json` ya define la
instalación y el build.

Pasos (los hace una persona con acceso a Vercel):

1. **Base de datos:** crear un PostgreSQL gestionado (p. ej. Neon o Supabase desde el
   Marketplace de Vercel). Usar la URL **con pooler** y `sslmode=require`.
2. **Migraciones:** desde una máquina local, `DATABASE_URL=<url> npm run migrar -w @credito/backend`.
3. **Proyecto en Vercel:** *Add New → Project → Import* `Federamzc/Credit-smart-`, con
   **Root Directory = raíz del repo** (no `apps/backend`). Vercel toma `vercel.json`.
4. **Variables de entorno** (Settings → Environment Variables, nunca en el código):
   `DATABASE_URL`, `PANEL_TOKEN` (≥16 caracteres, p. ej. `openssl rand -hex 32`),
   `DB_POOL_MAX=2`, `SCORING_MODO=sombra`, `BANCO_SOCIO_MODO=simulado`, `KYC_PROVEEDOR=simulado`,
   `OTP_SECRETO` (≥32 caracteres), `SMS_PROVEEDOR=simulado` y `OTP_CODIGO_PRUEBA` (6 dígitos).
5. Desplegar y probar `https://<proyecto>.vercel.app/salud` y `/panel` (usuario cualquiera, clave `PANEL_TOKEN`).

Limitaciones actuales del despliegue:

- Vercel ejecuta con `NODE_ENV=production`: el scoring no puede pasar a modo activo y, mientras
  el SMS sea simulado, **solo pueden iniciar sesión teléfonos de prueba (8000-XXXX)** con el
  código `OTP_CODIGO_PRUEBA`. Cualquier otro número se rechaza, lo que evita datos reales.
- Para probar la app contra Vercel: poner la URL en `apps/movil/app.json` → `extra.apiUrl`.
- Banco socio y KYC siguen **simulados**; solo datos sintéticos.
- Cada PR genera un *Preview Deployment*; `main` genera el de producción.
