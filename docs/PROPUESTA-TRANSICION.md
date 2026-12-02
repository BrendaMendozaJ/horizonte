# Propuesta: transición animada de la portada al chat (punto 3)

Estado: **armada en local** (commit en cesar-branch, sin push ni despliegue). Código: `src/transicion.js`, reglas al final del bloque no-preference de `src/styles/app.css`, pruebas en `tests/transicion.test.js`.

## Idea
Al tocar «Empezar», Lucero no desaparece: «viaja» desde el centro de la portada hasta su lugar como avatar del primer mensaje,
mientras el cielo se encoge hasta ser la cabecera corta del chat. Así se siente un solo espacio, no un cambio de página.

## Cómo (sin librerías nuevas)
1. **View Transitions API** (`document.startViewTransition`) donde exista (Chrome/Edge/Android, la mayoría de celulares del público):
   - `view-transition-name: lucero` en la Mascota de la portada y en el Avatar del primer mensaje del chat.
   - `view-transition-name: cielo` en `.cielo.portada` y en `.cabecera`.
   - El navegador interpola posición y tamaño (solo transform/opacity): 350–450 ms, `cubic-bezier(0.22, 1, 0.36, 1)`.
2. **Respaldo** (Safari antiguo, Firefox): sin transición, el cambio actual. Nada se rompe.
3. Todo dentro de `@media (prefers-reduced-motion: no-preference)`; con «reducir movimiento», cambio instantáneo.
4. El primer mensaje de Lucero entra 120 ms después (aparece: opacity + translateY 8 px), para que el ojo siga a la estrella.

## Riesgos
- `startViewTransition` envuelve el `dispatch` de React: hay que llamarlo con `flushSync` para que la captura sea correcta.
- El foco debe seguir yendo al título del chat (accesibilidad) al terminar la transición.
- Probar en un Android de gama baja: si baja de 50 fps, acortar a 300 ms o quitar el encogido del cielo.

## Esfuerzo estimado
~2 h con pruebas (una prueba que verifique los `view-transition-name` y que todo esté dentro de no-preference).
