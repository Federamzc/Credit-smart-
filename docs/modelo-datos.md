# Modelo de datos inicial

Fuente de verdad: `apps/backend/src/db/migraciones/001_inicial.sql`.

| Tabla | Para qué | Notas |
|---|---|---|
| `clientes` | Persona registrada | Única por identificación y teléfono |
| `consentimientos` | Historial de otorgamientos/revocaciones | Inmutable; vista `consentimientos_vigentes_v` da el último estado |
| `datos_dispositivo` | Tipo de teléfono (SO, marca, modelo) | Exige `consentimiento_id` |
| `ubicaciones_aproximadas` | Ubicación ~1 km + provincia/cantón | `NUMERIC(5,2)/(6,2)` impide precisión mayor |
| `verificaciones_kyc` | Resultado del proveedor KYC | Sin imágenes en la base |
| `solicitudes_credito` | Monto, plazo, propósito, estado | |
| `evaluaciones_credito` | Política vs. modelo sombra | `decision_politica`, `decision_modelo`, `decision_final`, `variables` |
| `creditos` | Crédito aprobado | Tasa en puntos básicos |
| `cuotas` | Cronograma de pago | Se crean al desembolsar |
| `cuentas_cliente` | IBAN para desembolso / débito | `CR` + 20 dígitos |
| `desembolsos` | Transferencias SINPE | `clave_idempotencia` única |
| `mandatos_debito` | Autorizaciones de débito directo | |
| `cobros` | Débitos / pagos SINPE Móvil | `clave_idempotencia` única |
| `codigos_otp` | Códigos de inicio de sesión | Solo HMAC; 5 min de vigencia, 5 intentos, 5 códigos por hora |
| `sesiones` | Tokens de sesión | Solo HMAC; sin `cliente_id` = pre-registro |
| `usuarios_internos` | Personal del panel | Roles: analista, cumplimiento, operaciones, admin |
| `eventos_auditoria` | Bitácora solo de inserción | |

## Convenciones

- Montos en céntimos de colón (`BIGINT`, sufijo `_centimos`).
- Fechas `TIMESTAMPTZ` en UTC; se muestran en hora de Costa Rica (UTC−6).
- Nombres de tablas y columnas en español, `snake_case`.
- Nuevas migraciones: `NNN_descripcion.sql`, nunca editar una ya aplicada.
