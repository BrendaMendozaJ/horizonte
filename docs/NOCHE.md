# Trabajo nocturno sin supervisión

Estas instrucciones solo valen cuando el mensaje del equipo pide seguirlas.

## Qué está aprobado
Trabajar **sin esperar aprobación** en: R0 (solo la parte sin AWS), R1 y R2. **Nada más.** Al terminar R2, para.

## Límites
- Trabaja en una rama que no sea `main`. Si la sesión ya creó una, usa esa; si estás en `main`, crea
  `noche/r1-r2`. Nunca hagas push a `main`, ni merge, ni abras o unas pull requests, ni fuerces un push.
- No uses AWS ni Bedrock, no llames a ningún modelo desde la app, no pidas ni crees credenciales,
  no despliegues nada y no cambies la visibilidad ni la configuración del repo.
- No instales ni agregues dependencias (`npm install`, `npx`): ya están en `package.json`. Usa `npm ci`.
  Si falta algo, anótalo en el informe y sigue sin ello.
- No modifiques `.devcontainer/`, `.claude/`, `CLAUDE.md`, `data/`, `docs/RETO.md` ni `docs/ESPEC.md`.
  Si ves una contradicción, anótala en el informe.
- Si algo se bloquea o se te niega, no busques otra forma de hacerlo. Anótalo.

## Pasos
1. Lee `CLAUDE.md` y `docs/` (RETO, ESPEC, ARQUITECTURA, PLAN, DISENO, PRUEBAS, ESTADO).
2. Comprueba la base: `npm ci`, `npm test`, `npm run build`. Si falla y no puedes arreglarlo, informa y para.
3. **R0 sin AWS:** esqueleto del backend (Node `http`, solo en `127.0.0.1`, con `/api/salud`) y
   `scripts/dev.mjs`, sin librerías nuevas, para que `npm run dev` abra backend y web.
   La prueba de acceso a Bedrock queda pendiente para el equipo.
4. **R1:** leer el CSV, coincidencias, presupuesto y validación. Escribe primero las pruebas y mira que fallen.
   Cubre lo que pide el "Terminado" de R1 en PLAN.
5. **R2:** flujo vertical en modo simulado: chat, confirmación "Esto entendí" y al menos 3 tarjetas.
   - `backend/modelo/simulado.js` es determinista y tiene la misma interfaz que tendrá `bedrock.js`.
   - La pantalla dice "Modo de prueba sin IA" y los textos que en el producto escribirá la IA se rotulan
     "Texto de prueba (sin IA)". Nada debe parecer una respuesta real de IA.
   - Respeta los contratos de ARQUITECTURA y la identidad de DISENO.
   - Prueba el flujo completo con pruebas automáticas contra la API. Si no puedes ver la pantalla, dilo.

## Mientras trabajas
- Commits pequeños cuando las pruebas pasen, y push a tu rama después de cada uno.
- No hagas preguntas que te dejen esperando. Ante una duda, toma la opción más simple y reversible
  y anótala. Si la duda cambia el producto o no se puede revertir, no lo hagas: déjalo anotado.
- Si algo falla dos veces con el mismo enfoque, anótalo y sigue con otra parte de R1 o R2.
  Si ya no queda nada que puedas hacer, escribe el informe y para.
- Nunca borres, saltes ni debilites una prueba para que pase.

## Al terminar (también si quedó incompleto)
Escribe `docs/INFORME_NOCHE.md`, actualiza `docs/ESTADO.md`, haz commit y push. El informe, en español y corto:
1. Qué quedó terminado y qué no.
2. Comandos que ejecutaste y su resultado real.
3. Qué **no** está comprobado.
4. Decisiones que tomaste y dudas para el equipo.
5. Pasos para probarlo a mano.
6. Cinco puntos del código que el equipo debe entender para defenderlo ante el jurado.
