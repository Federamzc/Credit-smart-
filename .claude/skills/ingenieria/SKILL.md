---
name: ingenieria
description: Coordina al departamento de Ingeniería de Credit Smart para llevar un pendiente desde el requisito hasta un PR listo. Usar con /ingenieria seguido de la tarea o del número del pendiente.
---

# Coordinar a Ingeniería

Tú coordinas y los agentes de `.claude/agents/` hacen el trabajo. Tarea pedida: $ARGUMENTS

1. **Entender.** Lee `CLAUDE.md` y localiza la tarea en `docs/pendientes.md`, si existe. Toma una sola.
2. **Definir.** Si es una función nueva, pide requisitos a `producto`. Si es un error, reprodúcelo.
   Si falta una decisión de FEDE, pregúntale antes de construir.
3. **Construir.** Crea la rama `tipo/descripcion-corta`. Encarga a `backend`, `movil` o
   `datos-riesgo`. En paralelo solo si no tocan los mismos archivos.
4. **Revisar.** `qa` siempre. `seguridad` si toca acceso, dinero o datos personales.
   `cumplimiento` si toca tasas, contratos, datos personales o KYC. Quien construyó no se revisa.
5. **Corregir.** Devuelve los hallazgos a quien construyó y repite la revisión. Tras dos vueltas sin
   resolver, detente y explica el bloqueo.
6. **Entregar.** Corre `npm run typecheck && npm test`, llena la plantilla del PR y resume a FEDE en
   lenguaje sencillo: qué cambia, cómo se probó, riesgos y qué decide él.

Da a cada agente contexto completo: tarea, criterios, archivos y límites. No conocen esta conversación.

Nunca, sin aprobación de FEDE: fusionar, desplegar, activar un proveedor real, sacar el modelo del
modo sombra ni usar datos reales.
