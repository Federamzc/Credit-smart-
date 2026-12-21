# Arquitectura — fase de validación

## Decisión: monolito modular

Un solo servicio TypeScript (Fastify) con PostgreSQL sirve la API de la app y el panel
interno. Cada dominio vive en `apps/backend/src/modulos/<dominio>` y se comunica con los
demás por funciones, no por red. Se separará en servicios solo si una métrica lo justifica.

```
App móvil (Expo/React Native) ──HTTPS──▶  Monolito (Fastify)
                                          ├── registro + consentimientos
                                          ├── kyc ──────────▶ ProveedorKyc (simulado)
                                          ├── solicitudes ──▶ scoring (política + modelo sombra)
                                          ├── desembolsos ──▶ BancoSocio.enviarTransferenciaSinpe (simulado)
                                          ├── cobros ───────▶ BancoSocio.ejecutarDebitoDirecto (simulado)
                                          └── panel (/panel, HTML del servidor)
                                                 │
                                                 ▼
                                            PostgreSQL
```

## Flujo del producto mínimo

0. **Inicio de sesión**: el cliente pide un código por SMS y lo verifica; recibe un token de
   sesión. Si el teléfono no tiene cuenta, la sesión es de pre-registro y solo permite registrarse.
1. **Registro**: datos básicos + consentimientos (términos y privacidad obligatorios;
   tipo de teléfono y ubicación aproximada opcionales). Todo consentimiento se guarda con
   versión del texto, fecha y canal; revocar crea una fila nueva.
2. **Señales alternativas**: si hay consentimiento, la app envía marca/modelo/SO y la
   ubicación redondeada a 2 decimales. El backend vuelve a validar el consentimiento y el
   redondeo; la base de datos no admite más de 2 decimales.
3. **KYC**: verificación con el proveedor (hoy simulado). El cliente pasa a `activo` si se aprueba.
4. **Solicitud**: se evalúa al momento. La **política de reglas** decide; el **modelo
   alternativo** calcula puntaje y decisión en **modo sombra** y ambos se guardan en
   `evaluaciones_credito` para comparar.
5. **Desembolso**: desde el panel, vía SINPE (banco socio simulado), idempotente.
   Al confirmarse se genera el cronograma de cuotas.
6. **Cobro**: débito directo contra un mandato activo; SINPE Móvil entrante queda pendiente.
7. **Auditoría**: cada decisión y operación escribe en `eventos_auditoria`.

## Barreras técnicas de la fase

- `BANCO_SOCIO_MODO=real` hace fallar el arranque.
- `SCORING_MODO=activo` con `NODE_ENV=production` hace fallar el arranque (requiere aprobación de FEDE).
- Con SMS simulado fuera de desarrollo solo inician sesión teléfonos de prueba (8000-XXXX).
- Los logs ocultan cuerpos de solicitud y encabezados de identidad.
