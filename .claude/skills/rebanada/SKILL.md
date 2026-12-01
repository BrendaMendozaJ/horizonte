---
name: rebanada
description: Construye una rebanada del plan (planificar, aprobar, implementar, verificar).
argument-hint: "[R0..R6]"
disable-model-invocation: true
---
Trabaja SOLO la rebanada $ARGUMENTS de `docs/PLAN.md`.
1. Lee `docs/ESTADO.md`, la rebanada y las secciones relacionadas de ESPEC y ARQUITECTURA.
2. Revisa el código existente.
3. Presenta un plan corto: archivos, pasos, cómo se va a comprobar, riesgos y qué queda fuera.
   Explica en lenguaje simple cualquier concepto nuevo. **Detente y espera aprobación.**
4. Implementa en pasos pequeños. En lógica, escribe primero la prueba y comprueba que falla.
5. Ejecuta pruebas y build. Muestra los resultados reales.
6. Da los pasos para que una persona lo pruebe a mano.
7. Actualiza `docs/ESTADO.md` (incluye la tabla de uso de agentes) y propone el mensaje de commit.
No empieces la siguiente rebanada.
