# Informe del trabajo nocturno (R0 sin AWS, R1 y R2)

Rama: `noche/r1-r2` (4 commits locales sobre `main`). **No se hizo `git push`**: lo pediste así y manda sobre
`NOCHE.md`, que decía "push después de cada commit". Corrió en tu Mac con Node 22.22.2.
No se usó AWS ni Bedrock, no se abrió ningún `.env`, no se instaló nada fuera del proyecto.

## 1. Qué quedó terminado y qué no

| Rebanada | Estado |
|---|---|
| **R0 sin AWS** | Terminado. `backend/server.js` (Node `http`, solo `127.0.0.1`, `/api/salud`), `scripts/dev.mjs` y `npm run dev` abre API y web. **Pendiente para el equipo:** la prueba de acceso a Bedrock. |
| **R1** | Terminado según su "Terminado" en PLAN: 40 carreras, 49 etiquetas, bordes de presupuesto, P10 sin rutas "con evidencia", rechazo de `presentar_rutas` inválido. |
| **R2** | Terminado en código y pruebas: chat → "Esto entendí" editable → 3 tarjetas, con "Modo de prueba sin IA". **Falta lo que PLAN pide como "Terminado": recorrerlo en el navegador** (ver punto 3). |
| R3 en adelante | No se tocó (agente real, "Cómo llego", hoja para casa, glosario, evaluación). |

## 2. Comandos que ejecuté y su resultado real

| Comando | Resultado |
|---|---|
| `node -v` | `v22.22.2` (cumple ≥ 22.12) |
| `npm ci` | Instaló todo. `found 0 vulnerabilities` |
| `npm test` al inicio | 1 archivo, 2 pruebas pasan |
| `npm test` al final | **14 archivos, 157 pruebas, todas pasan** (3 corridas seguidas sin fallos intermitentes) |
| `npm run build` | `✓ built`, 239 kB de JS (75 kB comprimido) |
| `npm run dev` | API en `127.0.0.1:8787` y Vite en `127.0.0.1:5173`; `/api/salud` responde por los dos puertos; Vite sirvió los 13 módulos de `src/` con 200; Ctrl+C cerró ambos procesos |
| `curl` a `/api/rutas` por el proxy | Sin confirmar: error "Primero confirma…". Confirmado (P03): 3 rutas con datos del CSV |

**Las pruebas sí pueden fallar.** Primero escribí las pruebas de R1 y vi que fallaban (faltaban los módulos). Luego rompí
el código a propósito y comprobé que se detectaba: sumar 1 al costo máximo (2 fallos), cambiar `<=` por `<` en el borde
del presupuesto (2), hacer que el presupuesto excluya carreras (3), aceptar menos de 3 rutas (1), quitar la puerta de
confirmación (1), disfrazar el texto de prueba como "IA" (1), insertar HTML crudo (2) y mostrar un porcentaje (1).
Después de cada alteración restauré el archivo y confirmé "sin diferencias".

Pruebas por archivo: api 25 · validacion 22 · interfaz 19 · coincidencias 15 · flujo 15 · simulado 10 · servidor 9 ·
catalogo 8 · cliente 8 · presupuesto 8 · rutas 7 · seguridad-ui 5 · perfiles 4 · datos 2.

## 3. Qué NO está comprobado

- **Nadie vio la pantalla.** No hay navegador ni `jsdom` en el proyecto. No se comprobó el ancho de 360 px, el teclado,
  el foco, el contraste ni el aspecto de la identidad. Hay que abrir `npm run dev` y mirarlo.
- **React no se ejecutó en un DOM.** Se probó: el texto de cada pantalla (renderizado en servidor), el estado del flujo
  (función pura) y el flujo completo del cliente contra el servidor HTTP real (`cliente.test.js`). No se ejecutaron los hooks
  (`useEffect`, `useReducer`) ni el foco en el título al cambiar de pantalla.
- **Bedrock y AWS:** nada. `MODO_IA=bedrock` hoy da un error claro: llega en R3.
- **Datos personales:** no hay detector de nombre, DNI o teléfono. Solo se avisa en pantalla y no se guarda nada
  (los registros no incluyen texto del estudiante; hay prueba). Pendiente para R3/R5.
- **Caso adverso "Quiero estudiar Astronomía"** y los demás de `PRUEBAS.md`: el modelo simulado no los atiende; son para el modelo real.
- Los subagentes revisores (`revisor-experiencia`, `revisor-seguridad`…) **no se ejecutaron**.
- El texto del simulado y de la interfaz **no pasó por revisión humana** de "lo entiende alguien de 16 años".
- `.env` no se lee: el backend usa solo variables de entorno del proceso (`MODO_IA`, `PUERTO`).

## 4. Decisiones y dudas para el equipo

**Decisiones (las más simples y reversibles):**
1. **Preferencia → tipo.** Las palabras "técnico" o "corta" cuentan como programa técnico y "universidad" como universitaria; si dice ambas o ninguna, no se decide por él o ella. "Cerca de casa" o "pública" no se interpretan porque no hay datos. (`tipoPreferido`)
2. **"Con evidencia" = al menos 1 interés exacto.** Con 0 no hay rutas: el servidor pregunta más (así sale P10). Con menos de 3 exactas se completa hasta 5 candidatas "para explorar", por cursos con A o AD o por misma área. Una carrera sin notas conocidas cuenta como neutra al ordenar.
3. **Agregué `cumplePreferencia` (true/false/null) a la Ruta.** Así "no es el tipo que preferías" lo pone el código y no depende de que el modelo se acuerde. Cambia el contrato de ARQUITECTURA: **confirmar**.
4. **Interfaz del modelo por tareas, no por Converse:** `conversar({mensajes, perfil})` y `presentarRutas({perfil, candidatas})`. El bucle con herramientas irá dentro de `bedrock.js` en R3. Si prefieren que `bedrock.js` sea solo un envoltorio de Converse, hay que mover el bucle a `agente/`.
5. **API extra:** `GET /api/inicio` (49 etiquetas, 10 perfiles ficticios y el modo) y un campo `modo` en las respuestas. Necesarios para el botón de ejemplo y las etiquetas editables.
6. El historial debe terminar en un mensaje del estudiante; el navegador manda los últimos 20.
7. Lo que el estudiante dice con otras palabras (`interesesLibres`) no cuenta para buscar rutas; la pantalla lo avisa.
8. El indicador de pasos muestra los 4 del diseño; "Cómo llego" y "En casa" dicen "todavía no disponible" para lectores de pantalla.
9. El simulado presenta las 3 primeras candidatas. Los textos de `siguientePaso` y `preguntasParaCasa` ya existen pero la pantalla no los muestra (son de R4).

**Dudas:**
- ¿Bastan 3 rutas o mejor 4 o 5, ya que hay candidatas de sobra?
- Datos personales: si alguien escribe su DNI, el navegador seguirá reenviándolo en el historial. Hay que decidir si el servidor lo bloquea y el navegador borra ese mensaje.
- `ESTADO.md` decía "La Mac no admite Claude Code local"; esta noche corrió aquí sin problema. Revisen esa decisión.
- `package.json` ya trae `@aws-sdk/client-bedrock-runtime`, sin uso todavía.

## 5. Pasos para probarlo a mano
```
git checkout noche/r1-r2
npm ci
npm test
npm run dev          # abre http://127.0.0.1:5173
```
1. Debe verse la banda "Modo de prueba sin IA" en todas las pantallas.
2. **Empezar** → responder con las sugerencias o escribiendo (6 preguntas) → llega a "Esto entendí".
3. Quitar una etiqueta, agregar un interés, cambiar el presupuesto → **Sí, es correcto** → 3 tarjetas. Revisar que no haya porcentajes ni números de posición y que los datos coincidan con `data/carreras.csv`.
4. **Ninguna me convence** vuelve al chat. Probar también un perfil de ejemplo: P10 debe terminar en una pregunta, no en rutas.
5. Error honesto: `npm run dev:web` solo (sin API) y pulsar Empezar o recargar → "No pude conectar" con "Intentar de nuevo".
6. Celular: DevTools a 360 px, navegar con Tab, ver que el foco se nota y los botones son cómodos.

## 6. Cinco puntos que el equipo debe entender para defender el código
1. **El código pone los hechos, el modelo solo explica.** `armarRutas` copia nombre, duración, costo, requisitos y salidas del CSV; `validarPresentarRutas` solo deja pasar IDs que sean candidatas; `diferenciasConCatalogo` es la última barrera. (`backend/dominio/rutas.js`, `validacion.js`)
2. **No hay ranking ni exclusión.** Las candidatas se ordenan por intereses, preferencia y notas, sin puntaje a la vista; las notas y el presupuesto informan pero no sacan rutas. (`backend/dominio/coincidencias.js`)
3. **La confirmación tiene tres cerraduras:** el reductor ignora rutas si el perfil no está confirmado, `/api/rutas` responde 400, y el chat siempre devuelve `confirmado: false` aunque el modelo lo intente. (`src/flujo.js`, `manejadores.js`)
4. **Nada que venga de fuera se da por bueno:** el historial (solo dos roles, 1000 caracteres, 20 mensajes), el perfil y hasta la salida del modelo se validan. Si la IA falla hay un 502 con mensaje honesto, sin detalles internos, y los registros no guardan conversaciones. (`validacion.js`, `server.js`)
5. **El modo simulado es honesto y reemplazable.** `simulado.js` y el futuro `bedrock.js` comparten interfaz; la pantalla dice "Modo de prueba sin IA" y rotula el texto "Texto de prueba (sin IA)". React escapa el texto y una prueba vigila que `src/` no use HTML crudo, `localStorage` ni claves. (`backend/modelo/`, `tests/seguridad-ui.test.js`)
