# Cumplimiento — puntos a validar

> Lista de trabajo para el agente de cumplimiento y asesoría legal. **No es opinión legal.**
> Cada punto debe confirmarse con la normativa vigente antes de salir a producción.

## Marco a revisar

- **Protección de datos personales** — Ley 8968 y su reglamento; PRODHAB.
  - ¿Debe inscribirse la base de datos ante PRODHAB?
  - Consentimiento informado, expreso y por escrito para datos del dispositivo y ubicación.
  - Derechos de acceso, rectificación y supresión: definir el proceso y plazos.
  - Política de retención y borrado de datos de solicitudes rechazadas.
- **Prevención de legitimación de capitales** — Ley 7786 / 8204 y normativa SUGEF.
  - Determinar si la actividad requiere inscripción ante SUGEF y qué obligaciones aplican.
  - Debida diligencia del cliente (KYC), listas de sanciones y PEP, reporte de operaciones sospechosas.
- **Tasa máxima (usura)** — Ley 9859; el BCCR publica la tasa máxima periódicamente.
  - `TASA_ANUAL_PB_PROVISIONAL` (36 %) es un marcador: validar contra la tasa vigente para microcrédito.
- **Protección al consumidor** — Ley 7472: información clara de costo total, cargos y cronograma.
- **Contrato con el banco socio**: responsabilidades sobre SINPE, débitos directos y KYC.

## Decisiones de diseño ya tomadas

- Consentimientos opcionales desactivados por defecto y revocables.
- Ubicación solo aproximada (~1 km), solo en primer plano, sin permisos de ubicación precisa.
- La app bloquea permisos de contactos, SMS y registro de llamadas.
- El modelo no usa atributos protegidos ni zona geográfica como variable.
- El puntaje del modelo sombra no se muestra al cliente.
- Bitácora de auditoría de solo inserción.

## Pendientes

- [ ] Textos legales definitivos (términos, privacidad, cada consentimiento) y su versión.
- [ ] Proceso de explicación de rechazo al cliente.
- [ ] Matriz de riesgo LC/FT y política de KYC por nivel de monto.
- [ ] Evaluación de impacto de privacidad del uso de señales alternativas.
