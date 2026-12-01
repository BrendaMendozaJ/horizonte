# Informe del segundo turno nocturno (datos personales, R3 preparada, R4)

Rama: `noche/r3-r4`, creada sobre `noche/r1-r2`. Solo commits locales: **no hubo `git push` ni merge**.
Corrió en tu Mac con Node 22.22.2. No se usó AWS ni Bedrock, no se llamó a ningún modelo, no se leyó ningún `.env`
ni credenciales y no se instaló nada. `scripts/probar-bedrock.mjs` **no se ejecutó**.

> **R3 NO está terminada.** El agente está escrito y probado solo con un cliente Converse *falso*. No se declara
> terminada hasta correrla con Bedrock real. R5 no se empezó.

## 1. Qué se hizo (un commit por parte)

| Commit | Parte |
|---|---|
| `66cfacb` | Decisiones aprobadas: "corta" sola ya no significa programa técnico; `cumplePreferencia` documentado en ARQUITECTURA. Se mantienen 3 rutas. |
| `9682648` | **1. Datos personales.** `backend/dominio/privacidad.js` detecta DNI, celular peruano y correo. El servidor responde `tipo:'privacidad'`, no llama al modelo y solo registra el *tipo*. El navegador no envía el dato, lo quita del historial y avisa. Los presupuestos ("Hasta S/ 800", "1,200", "entre 900 y 1200") no se confunden. |
| `227467b` | **2. Preparar R3.** `backend/agente/` (prompt, herramientas, bucle, agente) y `backend/modelo/bedrock.js` (solo llama a Converse). Máximo 5 llamadas, un reintento ante salida inválida, error honesto, solo cifras en el registro. El modo simulado sigue funcionando (`MODO_IA=simulado`). |
| `d21da6c` | **3.** `scripts/probar-bedrock.mjs` (una llamada mínima; región e ID solo del entorno) y `docs/PRUEBA_BEDROCK.md`. |
| `5c6da28` | **4. R4.** Recibo de evidencia con origen de cada bloque, "Cómo llego" por ruta, hoja para casa imprimible y glosario en borrador **sin revisar** (la app no muestra términos sin revisión humana). |
| `30821c0` | **5.** Correcciones de lo confirmado por los tres revisores. |
| (este commit) | **6.** `ESTADO.md` (corregido: la extensión de Claude Code sí funcionó en esta Mac), `ARQUITECTURA.md` y este informe. |

## 2. Resultados reales

| Comando | Resultado |
|---|---|
| `npm test` (al final) | **22 archivos, 333 pruebas, todas pasan** (corrido varias veces seguidas, sin intermitencias) |
| `npm run build` | `✓ built` |
| Servidor, modo simulado | arrancó y respondió `/api/salud` |
| Servidor con `MODO_IA=bedrock` y sin variables | salió con código 1 y el mensaje "Falta configurar: AWS_REGION y BEDROCK_MODEL_ID…"; no llamó a AWS |
| `node --check scripts/probar-bedrock.mjs` | solo comprueba la sintaxis (el script no se ejecutó) |

Pruebas que **fallaron primero** y luego pasaron: las de cada parte se escribieron antes del código. Además se alteró el código
a propósito y se comprobó que las pruebas lo detectan: celular sin exigir el 9 (1 fallo), límite de llamadas 5→50 (2), presentar rutas sin
validar (2), error del proveedor sin ocultar (2), glosario que publica sin revisar (varias), hoja que imprime el paisaje (1),
detector sin normalizar (5) y perfil de vuelta al `system` (1). Una alteración **no** fue detectada al principio
(`confirmado` rechazado por otra vía); se reforzó la prueba y entonces sí se detectó.

Dos errores míos, encontrados por las pruebas: (1) expresiones regulares con bandera `g` que guardan estado entre llamadas, que daban
resultados distintos al repetir la misma consulta (corregido y con prueba de estabilidad); (2) una prueba de `agente.test.js` que dejé rota
al insertar un bloque (corregida).

## 3. Qué NO se probó

- **Bedrock real.** Nada: ni acceso, ni herramientas por Converse con gpt-oss-120b o Nova 2 Lite, ni cuántos tokens usa, ni cuánto tarda,
  ni si `maxTokens` alcanza con un modelo que razona, ni si Bedrock acepta reenviar sus bloques de razonamiento.
- Los **prompts** (`backend/agente/prompt.js`) nunca los vio un modelo real. Que no decida, no invente becas o sueldos y no use "te conviene" es
  una **esperanza**, no un hecho: el código solo vigila datos personales y porcentajes en los textos.
- **La pantalla en un navegador:** 360 px, teclado, foco, contraste, impresión de la hoja. Los contrastes que cita el revisor de experiencia son
  su cálculo; yo no los recalculé.
- React sigue sin ejecutarse en un DOM: las pantallas se probaron renderizadas en servidor y la lógica del flujo contra el servidor HTTP real.
  Los efectos (foco en el título, `scrollTo`, que el cuadro de texto se conserve cuando se bloquea un dato) **no tienen prueba que los ejecute**;
  solo se comprueba por lectura de código que están.
- Que el SDK de AWS reintente por su cuenta (cada reintento sería una llamada facturable) **no se verificó**.
- La documentación de AWS se consultó con búsquedas: vi resúmenes de las páginas oficiales, no las páginas completas. Los permisos IAM
  (`bedrock:InvokeModel` sobre el modelo) están respaldados por la página de Converse; **la plantilla para perfiles de inferencia no está verificada**.
- Los textos fijos (preguntas para casa y para un profesional, "qué te falta averiguar", glosario) los escribí yo y **nadie los revisó**.
- Ninguna revisión humana de "lo entiende alguien de 16 años".

## 4. Hallazgos de los tres subagentes (solo leyeron; cada hallazgo se comprobó antes de actuar)

### Seguridad (`revisor-seguridad`)
| # | Hallazgo | Comprobación | Qué se hizo |
|---|---|---|---|
| 1 | El detector se salta `987 65 43 21`, `987/654/321`, ancho completo, caracteres invisibles | **Confirmado** ejecutándolo | **Corregido** (normalización NFKC, invisibles, separadores). Límites que quedan: un rango "1500-2500" se deja pasar a propósito; tres montos sin comas ("900 800 700") darían falso positivo de celular. |
| 2 | Los textos de `/api/rutas` no pasan por el detector ni vigilan afirmaciones prohibidas | **Confirmado** (solo se validaba el largo) | **Corregido** en parte: datos personales y porcentajes. **No** se vigilan "la mejor", sueldos ni becas en código (queda para R5). |
| 3 | El perfil (con texto del estudiante) iba dentro de `system` | **Confirmado** (`prompt.js`) | **Corregido**: va como dato en el primer mensaje de usuario; el `system` ya no depende del estudiante. |
| 4 | Sin plazo total: el navegador se rinde a los 30 s mientras el servidor sigue hasta 125 s | **Confirmado** en el código | **Corregido**: plazo de 45 s con tope por llamada y espera del navegador de 60 s. **No** corregido: no cancela si el navegador se va, no hay límite de solicitudes simultáneas, reintentos del SDK sin verificar. |
| 5 | `probar-bedrock.mjs` imprime parte del mensaje de error | **Confirmado** | **Corregido**: solo nombre, HTTP y requestId. Se agregó la plantilla IAM para perfiles de inferencia (sin verificar). |
| 6 | En Codespaces el puerto público expondría la API | Sospecha del revisor, no verificada | Anotado en ARQUITECTURA: puerto privado y no usar `MODO_IA=bedrock` ahí. |
| 7 | La "puerta de confirmación" es una bandera que manda el navegador | **Cierto**, es el diseño sin sesión | Anotado en ARQUITECTURA: protege de errores, no de un cliente hostil. |

### Reto y rúbrica (`revisor-reto`; no tuvo Bash, no ejecutó nada)
Criterios de ESPEC según el revisor: **2 y 3 cumplen**; **4 cumple en código** (sin Bedrock); **1, 5 y 6 no comprobables** hoy.
| # | Hallazgo | Qué se hizo |
|---|---|---|
| A1 | El navegador se rinde (30 s) antes que el agente | **Corregido** (ver seguridad 4) |
| A2 | Nada respalda aún el hito de R3 | **No se puede** sin Bedrock real. Es lo primero de mañana. |
| M1 | El texto del estudiante entra al `system` | **Corregido** |
| M2 | Angustia o riesgo: PRUEBAS pide una respuesta fija revisada; solo hay una línea de prompt | **No corregido**: exige un texto revisado por el equipo. **Importante** para menores. |
| M3 | Glosario sin revisar: se ve como función inconclusa | **No corregido a propósito** (regla de ESPEC). Mejoré el texto de espera. Una persona debe revisar los 7 términos. |
| M4 | Para P01 ("carrera corta") el código no marca duración | Consecuencia de la decisión aprobada. Anotado: revisarlo en la corrida real. |
| M5 | Documentos desactualizados | **Corregido** (`ESTADO.md`, `ARQUITECTURA.md`, referencia a este informe) |
| M6 | Esta rama excede el permiso de `NOCHE.md` | Tu mensaje de este turno lo autorizó expresamente; se declara aquí. |
| B1–B6 | Sin README ni `eval/`; `LICENSE` sin nombres; `buscar_carreras` es una vuelta extra; "4 a 7 preguntas" solo está en el prompt; `interesesLibres` cuenta como evidencia mínima; sin límite de solicitudes; nombre "Horizonte" sin verificar | **Anotados**, son de R5/R6 o de diseño. |
| B7 | Al bloquear un dato, el chat borraba lo escrito | **Corregido** |

### Experiencia y accesibilidad (`revisor-experiencia`; simulación por lectura de código)
| # | Hallazgo | Qué se hizo |
|---|---|---|
| 1 | Foco dorado casi invisible sobre el panel crema (≈1,3:1) | **Confirmado y corregido** |
| 2 | Al cambiar de pantalla no se mueve el foco ni el scroll (todas las ramas devuelven el mismo `Marco`) | **Confirmado y corregido** (`key={paso}`, `scrollTo`). Sin probar en navegador. |
| 3 | La hoja dice "S/ 0 a S/ X" sin la nota de "no asegura ingreso ni que sea gratis" (33 de 40 carreras tienen mínimo 0); "Entra…" suena a visto bueno | **Confirmado y corregido** |
| 4 | El glosario vacío deja palabras difíciles sin explicar | Mejorado el texto de espera y "fuentes oficiales" (ahora dice dónde preguntar). La solución real es revisar el glosario. |
| 5 | Rótulos de origen muy pequeños, en mayúsculas; "ruta", "catálogo", "IA" sin explicar | Se explicaron "ruta" y "catálogo". **No** se cambió el tamaño ni las mayúsculas (decisión de diseño del equipo). |
| 6 | Frases difíciles | Corregidas las de privacidad, estado del presupuesto, etiquetas propias, nota C y preocupación. **Quedan** "demanda", "todavía sabemos poco" y los mensajes de validación ("solicitud", "formato"). |
| 7 | Avisos de privacidad poco exactos | **Corregido**: según quién detectó el dato dice "No lo envié", "No lo usé" o "Bórralo del campo". **No** se agregó confirmación a "Empezar de nuevo". |
| 8 | Señales solo visuales, cabecera de altura fija, 4 renglones, ejemplo en "preferencia" | **Corregido**: texto "(con tus palabras)", "(hecho)/(pendiente)", `min-height`, 6 renglones, ejemplo. **Quedan:** borde de pasos pendientes con poco contraste, rótulos que son `span` y no encabezados, `h2` repetido en la hoja, `document.title` fijo. |

## 5. Pasos para mañana (en orden)

1. **Prueba de Bedrock** (`docs/PRUEBA_BEDROCK.md`): consola de AWS → región e ID del modelo → política mínima → perfil local → alerta de presupuesto →
   `node scripts/probar-bedrock.mjs`. Anota los tokens.
2. **Cerrar R3:** `MODO_IA=bedrock … npm run dev`, perfil **P03** y una conversación nueva de cero. Si no llegan las herramientas con gpt-oss, probar
   Nova 2 Lite solo cambiando `BEDROCK_MODEL_ID`. Mirar el registro: `ms`, tokens, `codigoError`.
3. **Abrir la app en el navegador** (celular 360 px, teclado, imprimir la hoja a blanco y negro). Es la primera vez que alguien la verá.
4. **Revisar a mano** y publicar el glosario (marcar `revisado: true` y `revisadoPor`; actualizar `tests/glosario.test.js`), los textos de `src/textos.js` y escribir la
   respuesta fija para angustia.
5. Decidir sobre lo que quedó abierto: contraste del borde de los pasos, confirmación en "Empezar de nuevo", límite de solicitudes antes de cualquier despliegue.
6. Recién entonces: R5 (10 perfiles, casos adversos con IA real, costo medido) y R6 (README, LICENSE con nombres, láminas, video, revisar secretos en todo el historial).
