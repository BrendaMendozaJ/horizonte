# Horizonte

Orientador vocacional con IA para estudiantes peruanos de 4.° y 5.° de secundaria y sus familias,
pensado para quien no tiene en casa a alguien que conozca el proceso.
Es una **web adaptable**, pensada primero para celular.
Equipo Agent4good. HackCIS UNI 2026, track IA & Educación (Manantial).

**Entrega: miércoles 2 de diciembre de 2026, 4:00 p. m. (hora de Lima).**

## Antes de programar, lee
- `docs/ESTADO.md`: dónde estamos (léelo siempre primero)
- `docs/PLAN.md`: rebanadas y criterios de "terminado"
- `docs/ESPEC.md`: qué hace el producto
- `docs/ARQUITECTURA.md`: contratos, agente y seguridad
- `docs/RETO.md`: bases y rúbrica
- `docs/DISENO.md`: solo si tocas la interfaz
- `docs/PRUEBAS.md`: solo si pruebas o tocas el agente

## Reglas que no se rompen
1. **No inventar datos.** Nombre, tipo, duración, costo, requisitos y salidas salen de `data/carreras.csv`
   y los inserta el código. El modelo nunca los escribe.
2. **La herramienta orienta, no decide.** Sin ganador, sin porcentajes de afinidad, sin "tú deberías".
3. **Al menos 3 rutas**, cada una con requisitos, duración, salidas laborales y un porqué ligado a lo que dijo el estudiante.
4. **Salida laboral no es demanda.** No afirmar empleabilidad, sueldos, becas, fechas ni sedes: no están en los datos.
5. **Sin datos reales de menores.** Solo los perfiles ficticios de `data/perfiles.csv`. Sin login ni base de datos.
   No guardar conversaciones ni datos personales en logs.
6. **Sin secretos en el código ni en el repo.** Nada de credenciales en el frontend ni en variables `VITE_*`.
7. **Nada de respuestas falsas.** Si la IA falla, se muestra un error honesto. El modo simulado existe solo
   para desarrollo y la pantalla debe decir "Modo de prueba sin IA".
8. Interfaz y mensajes en **español claro**, para alguien de 16 años y su familia.

## Cómo trabajar
- Una rebanada a la vez (`/rebanada R1`). Primero un plan corto; espera aprobación antes de editar.
  Única excepción: el trabajo nocturno de `docs/NOCHE.md`, y solo cuando el mensaje del equipo lo pida.
- No agregues funciones, librerías ni servicios que no estén en el plan. Si crees que falta algo, propónlo.
- La lógica (datos, coincidencias, validación) lleva pruebas que puedan fallar.
- No digas que algo funciona sin haberlo ejecutado. Muestra el comando y el resultado.
- No hagas `git push`, despliegues ni comandos de AWS que creen o cambien recursos sin pedir permiso.
  En el trabajo nocturno solo está autorizado el push a tu rama de trabajo, nunca a `main`.
- El repo es **privado** por ahora. No cambies su visibilidad.
- Explica en español, en pocas líneas, qué hiciste y por qué: el equipo debe poder defender el código ante el jurado.
- Commits pequeños, con mensaje claro, cuando el equipo lo pida.

## Stack
React + Vite (JavaScript) · CSS con variables (`src/styles/tokens.css`) · Node.js para el backend ·
Amazon Bedrock con la API Converse · Vitest. Sin base de datos.

Comandos: `npm ci` · `npm test` · `npm run build` · `npm run dev` (hoy abre solo la web; en R0 se agrega el backend).
