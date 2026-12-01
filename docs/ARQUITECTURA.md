# Arquitectura

## Principio
**El código guarda los hechos y las reglas; el modelo conversa, interpreta y explica.**

```
Navegador (React) ──POST /api/chat, /api/rutas──> Backend Node ──Converse──> Amazon Bedrock
                                                    └── data/carreras.csv (en memoria)
```
- Primero corre **local** (la entrega no exige despliegue). Credenciales AWS: solo en el perfil local
  del backend (`AWS_PROFILE`), nunca en el navegador ni en el repo.
- Despliegue opcional, solo si sobra tiempo: Amplify + API Gateway + Lambda. **No publicar un endpoint
  sin límite de solicitudes y control de acceso.**
- El backend se escribe como funciones puras + un adaptador HTTP delgado, para poder moverlo a Lambda.

## Carpetas
```
backend/  server.js · api/ (manejadores: funciones puras) · agente/ (bucle, prompt, herramientas, agente) · dominio/ (catalogo, coincidencias,
          presupuesto, validacion, rutas, perfiles, privacidad, glosario) · modelo/ (index.js, bedrock.js, simulado.js)
scripts/  dev.mjs (npm run dev) · probar-bedrock.mjs (prueba de acceso; la ejecuta una persona)
src/      componentes y pantallas
data/     CSV del reto (no se editan)
tests/    Vitest
eval/     ejecución de perfiles y casos adversos
```

## Contratos (acordarlos antes de trabajar en paralelo)
```js
// Perfil
{ intereses: string[],            // solo etiquetas que existen en intereses_afines del CSV (49)
  interesesLibres: string[],      // lo que dijo y no tiene etiqueta (p. ej. "videojuegos")
  fortalezas: string[],
  notas: { [curso]: 'AD'|'A'|'B'|'C' },   // opcional
  presupuesto: number|null,
  preferencia: string|null,
  preocupacion: string|null,
  confirmado: boolean }

// POST /api/chat   { mensajes: [{rol:'estudiante'|'asistente', texto}], perfil }
//   -> { tipo:'pregunta'|'confirmar', texto, sugerencias?: string[], perfil, modo }
//   -> { tipo:'privacidad', texto, descartar: number[], perfil, modo }   si algún mensaje trae DNI, celular o correo:
//      no llega al modelo ni se registra; `descartar` son las posiciones que el navegador debe quitar del historial
// POST /api/rutas  { perfil }   // exige perfil.confirmado === true
//   -> { tipo:'rutas', rutas: Ruta[], modo }  o  { tipo:'pregunta', texto, perfil, modo }  si falta evidencia
// GET  /api/inicio -> { modo, etiquetas: string[49], ejemplos: [{id, grado, ciudad, perfil}], glosario, glosarioPendiente }
//      (`glosario` trae solo términos revisados por una persona)
// GET  /api/salud  -> { estado:'ok', modo }
// Error -> { tipo:'error', mensaje }   (sin detalles internos)
// `modo` es 'simulado' (sin IA: la pantalla lo dice) o 'bedrock'.

// Ruta
{ id,
  catalogo: { nombre, tipo, area, duracionAnios, costoMin, costoMax, requisitos[], salidas[] }, // CÓDIGO
  evidencia: { interesesCoinciden[], cursosRelacionados:[{curso,nota|null}], nivel:'con evidencia'|'para explorar' }, // CÓDIGO
  presupuesto: 'entra'|'algunas opciones'|'supera'|null, // CÓDIGO
  cumplePreferencia: true|false|null,                    // CÓDIGO: null si no dijo un tipo (universidad o técnico) con claridad
  ojo: string[],                                         // CÓDIGO: lo arma explicaciones.js con catálogo + perfil + frases fijas (el modelo NO lo escribe)
  porque, siguientePaso, preguntasParaCasa: string[],    // IA solo si pasó la validación; si no, plantilla fija del código
  origen: { porque, siguientePaso, preguntasParaCasa } } // 'ia' | 'plantilla': la pantalla rotula según esto

// Interfaz de un modelo (la misma en modelo/simulado.js y en agente/agente.js; la API no sabe cuál usa)
//   modelo.modo
//   conversar({ mensajes, perfil })            -> { accion:'pregunta'|'confirmar', texto, sugerencias?, perfil }
//   presentarRutas({ perfil, candidatas })     -> { rutas: [{ id, porque, siguientePaso, preguntasParaCasa }] }   (sin "ojo")
// modelo/bedrock.js solo llama a Converse: converse({ system, messages, toolConfig, maxTokens, temperature, timeoutMs }).
// El bucle y las herramientas viven en agente/.
```

## Agente (uno solo)
Modelo con herramientas, en un bucle manual sobre **Converse** (`@aws-sdk/client-bedrock-runtime`).

| Herramienta | Qué hace | Control en el código |
|---|---|---|
| `guardar_perfil` | Traduce texto libre a las etiquetas cerradas | Rechaza etiquetas fuera de la lista; nunca marca `confirmado` |
| `pedir_confirmacion` | Propone mostrar "Esto entendí" | Solo si hay evidencia mínima |
| `buscar_carreras` | Devuelve candidatas con evidencia | Solo con perfil confirmado |
| `ver_carrera` | Ficha por ID | Solo IDs del catálogo |
| `presentar_rutas` | Entrega 3 o más IDs con `porque`, `siguientePaso` y `preguntasParaCasa` | IDs entre las candidatas, sin repetir; el código añade los hechos y el "Ojo". Los textos NO se juzgan aquí: se validan después (ver "Textos de la IA") y, si fallan, se usa plantilla **sin otra llamada** |

**Por qué hace falta un agente:** decide qué preguntar según lo que falta, interpreta respuestas libres,
pide más información si la evidencia es débil y consulta el catálogo antes de explicar.
Lo que no necesita juicio (datos, filtros, presupuesto, validación) es código.

### Bucle y límites
- Máximo 5 llamadas al modelo por solicitud, plazo total de 45 s (el navegador espera 60 s) y `maxTokens` definido
  (700 al conversar, 2000 al presentar rutas).
- No depender de tool choice forzado ni de salidas estructuradas: **validar** y reintentar **una** vez
  indicando el error. Si vuelve a fallar, error honesto.
- Máximo 7 preguntas al estudiante: está en el prompt, en el contexto (`Llevas N preguntas…`) y **en el código**: con 7 hechas y algún interés,
  si el modelo vuelve a preguntar se pasa a "Esto entendí". Las preguntas de seguimiento (máximo 2) y aceptar "no sé" sin insistir solo están en el
  prompt: el código no puede distinguir una pregunta de seguimiento de otra.
- `guardar_perfil` **suma** la preferencia (no la reemplaza): "algo creativo con salida laboral" + "universidad" → ambas. Si el estudiante cambia de idea
  quedan las dos y `tipoPreferido` devuelve `null` (no se decide por él o ella); puede editarla en "Esto entendí".
- Máximo 1000 caracteres por mensaje y 20 mensajes de historial.
- El historial llega del navegador: tratarlo como no confiable. El servidor acepta solo texto de
  `estudiante` y `asistente`; nunca roles de sistema ni resultados de herramientas.
- El prompt de sistema vive en el servidor.

## Textos de la IA en las rutas (`dominio/explicaciones.js`)
Causa: en la prueba real de P03 (1 de dic, gpt-oss-120b) el modelo inventó becas, modalidades, comparaciones, "freelance", una salida laboral
y calificativos de notas (ver `eval/RESULTADOS.md`). Un prompt no basta: el código decide qué se muestra.

| Campo | Quién lo escribe | Qué se muestra |
|---|---|---|
| **Ojo** | **El código**: catálogo + perfil + plantillas fijas | Siempre. La preocupación y la preferencia se citan como lo que **dijo** el estudiante, nunca como hecho. Rótulo: "Reglas de Horizonte (no es de la IA)" |
| Por qué explorarla | El modelo, **si pasa la validación** | Si no pasa: `plantillaPorque` (misma que el modo simulado), rótulo "Reglas de Horizonte" |
| Siguiente paso, preguntas para casa | El modelo, si pasa | Si no pasa: plantilla fija. "Cómo llego" muestra el que quedó; **la hoja para casa no imprime texto del modelo** |

**Validación = lista cerrada.** Cada palabra del texto debe estar en: la ficha de ESA carrera (nombre, área, tipo, cursos, intereses afines; requisitos en
paso y preguntas), lo que el estudiante dijo (intereses, fortalezas, cursos, preferencia; **no** la preocupación) o una lista corta de palabras neutras.
Además, se rechaza siempre: becas, sueldos, empleo, demanda, modalidades, horarios, sedes, "freelance" y similares (aunque el estudiante las haya escrito);
cualquier cifra o porcentaje; datos personales; comparaciones (más, menos, mejor, mayor…); calificativos de notas (excelente, destacado…); hablar de
salidas o trabajo en el "porqué"; una nota distinta a la que dijo el estudiante («Arte y Cultura (B)» si dijo AD); y una **fortaleza presentada como algo que le interesa**.
Falla hacia lo seguro: ante la duda, plantilla. Los motivos se registran como **códigos** (`texto_reemplazado`: ruta, campo, códigos), nunca el texto.

**Lo que esta validación NO puede detectar** (por eso R5 y las personas siguen siendo necesarias):
1. **Falsedades armadas solo con palabras permitidas**: «No te interesa dibujar», «Esta ruta se relaciona con dibujar» cuando la ficha no lo dice pero el estudiante sí dijo "dibujar", o negaciones.
2. **Notas sin el nombre del curso** («tu nota AD») o con otro orden; solo se comprueba «Curso (NOTA)» pegado.
3. **Fortaleza como interés**: el control mira cada frase separada por comas o puntos. Una fortaleza presentada como interés en otras palabras («te apasiona…» sí está vigilado; «es lo tuyo» no) pasa; y una frase correcta pegada sin coma («te interesa dibujar y se te da bien la creatividad») se rechaza de más (cae a la plantilla, que es seguro).
4. **Sinónimos y conjugaciones**: «dibujo» ≠ «dibujar». Solo se reconocen plurales simples. Esto rechaza de más; por eso el texto real de la IA puede caer seguido a la plantilla.
5. **Tono**: un texto con palabras permitidas pero que presione («ya sabes lo que quieres»), asuste o suene a decisión.
6. **El texto de la conversación** (las preguntas del chat): solo se comprueba largo y datos personales. Un «hay becas» dentro de una pregunta del chat **no se vigila**
   (hacerlo rechazaría preguntas legítimas como «¿te preocupa conseguir una beca?»). Va en el prompt y en R5.
7. Palabras que el estudiante escribió en `interesesLibres`, preferencia, etc. amplían el vocabulario permitido (salvo las prohibidas): no se puede afirmar que sean verdad.
8. Que el texto de la IA sea **útil**: la validación solo asegura que no invente datos. Si cae casi siempre a la plantilla, la IA no aporta aquí y hay que decidir si el "porqué" debe ser plantilla.

**Propuesta (decide el equipo):** como la plantilla es más segura que el texto libre, el "porqué" podría ser **siempre plantilla**
(`plantillaPorque`) y dejar a la IA la conversación y la interpretación del perfil. Se decide con el % de reemplazos que se mida en R5.

## Cliente (`src/controlador.js`)
- Una sola petición de chat o de rutas a la vez, y una respuesta que llega después de "Empezar de nuevo" **se descarta** (si no, el perfil y el texto de
  una conversación se mezclaban con la siguiente). La pantalla ya deshabilitaba los botones; esto es la segunda barrera. `tests/controlador.test.js`.
- Las únicas peticiones de chat sin mensaje nuevo del estudiante son el **saludo inicial** (`empezar`, mensajes vacíos) y "Intentar de nuevo" tras un error.
  El saludo es una llamada al modelo que podría ser texto fijo (ahorra 1 de ~7 llamadas por conversación); no se cambió: **decide el equipo**.

## Búsqueda de candidatas (`dominio/coincidencias.js`)
- No es una nota única. Para cada carrera calcula: intereses exactos, cursos relacionados con sus notas,
  estado de presupuesto y si cumple la preferencia.
- Orden: cantidad de intereses coincidentes, luego preferencia, luego notas de cursos relacionados.
- Devuelve hasta 8. Los empates no se presentan como ranking.
- Si hay menos de 3 con interés exacto, completa con opciones "para explorar" (por cursos o área) e indícalo.
- Las notas apoyan o advierten; **no excluyen**. El presupuesto **no excluye**.
- `cumplePreferencia` compara el tipo de la carrera con lo que dijo el estudiante: "universidad" → Carrera
  universitaria; "técnico" → Programa técnico. "Corta" por sí sola **no** significa técnico, y "cerca de casa" o
  "pública" no se interpretan (no hay datos). Si dice ambas o ninguna, es `null`.
- Lo ya analizado con los perfiles: P04 y P08 tienen solo 2 carreras con interés exacto; P10 ninguna,
  así que el agente debe preguntarle más; en P01, 7 carreras empatan con un interés exacto cada una. Etiquetas sin equivalencia exacta:
  videojuegos, música, videos, "varias cosas". Cualquier equivalencia la propone el modelo y
  **la confirma el estudiante**.

## Modelo
- ID y región en `.env` del backend (`BEDROCK_MODEL_ID`, `AWS_REGION`). **No inventar el ID:** copiarlo de la
  consola de Bedrock de la cuenta.
- Probar primero **gpt-oss-120b**; respaldo **Nova 2 Lite**. Se queda el más barato que pase `docs/PRUEBAS.md`.
  Ninguno está probado todavía en este proyecto.
- Registrar solo: tokens de entrada y salida (`usage`), latencia, número de herramientas y código de error.
- Filtros de Bedrock Guardrails: evaluarlos en R5; no reemplazan la validación.

## Seguridad y privacidad
Estado al cierre del turno nocturno 2. [x] = hecho **y con prueba**; [ ] = pendiente.
- [x] Validar entradas (tamaño, tipo, roles) en el servidor: `dominio/validacion.js`, `server.js` (64 KB, JSON obligatorio).
- [x] La salida del modelo se muestra como texto plano (sin `dangerouslySetInnerHTML`): `tests/seguridad-ui.test.js`.
- [ ] Casos de inyección de instrucciones **contra el modelo real** (R5). Hoy: el texto del estudiante y su perfil viajan solo en mensajes de usuario, nunca en `system`.
- [ ] IAM: solo invocar el modelo elegido (plantilla en `docs/PRUEBA_BEDROCK.md`; falta crearla en AWS) y aplicar el guardrail si se usa.
- [x] CORS restringido (sin cabeceras CORS), Host local y backend en `127.0.0.1`: `tests/servidor.test.js`.
- [x] Sin conversaciones ni datos personales en logs; sin `localStorage`: `tests/privacidad-api.test.js`, `tests/seguridad-ui.test.js`.
- [x] Datos personales (DNI, celular peruano, correo): detectados en navegador y servidor, no llegan al modelo ni al registro.
      **No se detectan:** nombres, direcciones, colegio, teléfonos fijos, dígitos de otros alfabetos, números con letras
      o partidos en varios mensajes, ni correos "disfrazados". Un rango de presupuesto como "1500-2500" se deja pasar
      a propósito (sería indistinguible de un DNI partido en dos).
- [x] Textos de la IA en las rutas: lista cerrada de palabras, sin becas/sueldos/demanda/comparaciones/calificativos/cifras/datos personales; si fallan, plantilla
      sin otra llamada (`tests/explicaciones.test.js`, `tests/textos-ruta.test.jsx`, con las frases reales de P03). **Probado solo con un modelo falso.** Límites en "Textos de la IA en las rutas".
- [ ] Texto de las **preguntas del chat** sin vigilancia léxica (solo largo y datos personales): R5.
- [ ] Alertas de presupuesto en AWS (avisan, **no** cortan el gasto). Tope interno: US$25.
- [ ] Límite de solicitudes y control de acceso **antes de publicar cualquier endpoint** (hoy solo local). En Codespaces, mantener el puerto privado y no usar `MODO_IA=bedrock`.
- Nota: la puerta "Esto entendí" del servidor es una bandera que manda el navegador. Protege de errores, no de un cliente hostil (no hay sesión por diseño).
