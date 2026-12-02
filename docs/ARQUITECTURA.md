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
// Preguntas: cada pregunta de /api/chat trae `tema` ('intereses'|'cursos'|…|'seguimiento'); el navegador lo guarda en el mensaje del asistente
//   y lo devuelve en el historial. La API cuenta seguimientos sobre lo mostrado y, si la próxima sería la 3.ª, responde { tipo:'confirmar' }.
// Riesgo: /api/chat y /api/rutas pueden responder { tipo:'riesgo', modo } (nada más: ni texto de ayuda ni eco del mensaje) si hay señales de
//   angustia o riesgo en los mensajes o en el texto libre del perfil, o si el modelo llama a la herramienta `senalar_riesgo`.
// Error -> { tipo:'error', mensaje }   (sin detalles internos)
// `modo` es 'simulado' (sin IA: la pantalla lo dice) o 'bedrock'.

// Ruta
{ id,
  catalogo: { nombre, tipo, area, duracionAnios, costoMin, costoMax, requisitos[], salidas[] }, // CÓDIGO
  evidencia: { interesesCoinciden[], cursosRelacionados:[{curso,nota|null}], nivel:'con evidencia'|'para explorar' }, // CÓDIGO
  presupuesto: 'entra'|'algunas opciones'|'supera'|null, // CÓDIGO
  cumplePreferencia: true|false|null,                    // CÓDIGO: null si no dijo un tipo (universidad o técnico) con claridad
  ojo: string[],            // CÓDIGO: solo lo propio de esta ruta (notas C); puede ir vacío y entonces la tarjeta no muestra "Ojo"
  porque,                   // IA solo si pasó la validación y NO es una frase copiada; si no, plantilla del código
  porqueHoja,               // CÓDIGO: "Por qué aparece" de la hoja para casa (coincidencias reales, sin notas)
  siguientePaso,            // CÓDIGO (frase fija)
  preguntasParaCasa: string[],  // CÓDIGO (frases fijas)
  origen: { porque } }      // 'ia' | 'plantilla': la pantalla rotula "Interpretación de la IA" solo si es 'ia'
// POST /api/rutas -> { tipo:'rutas', rutas, antesDeElegir: string[], modo }: avisos que valen para TODAS las rutas (preferencia, preocupación,
//   costo referencial, lo que Horizonte no sabe), armados por el código y mostrados una sola vez.
// POST /api/chat con mensajes vacíos -> saludo FIJO { tipo:'pregunta', texto, sugerencias, perfil, modo, origen:'fijo' }: no llama al modelo.

// Interfaz de un modelo (la misma en modelo/simulado.js y en agente/agente.js; la API no sabe cuál usa)
//   modelo.modo
//   conversar({ mensajes, perfil })            -> { accion:'pregunta'|'confirmar', texto, sugerencias?, perfil }
//   presentarRutas({ perfil, candidatas })     -> { rutas: [{ id, porque }] }   (lo demás lo arma el código)
// modelo/bedrock.js solo llama a Converse: converse({ system, messages, toolConfig, maxTokens, temperature, timeoutMs }).
// El bucle y las herramientas viven en agente/.
```

## Agente (uno solo)
Modelo con herramientas, en un bucle manual sobre **Converse** (`@aws-sdk/client-bedrock-runtime`).

| Herramienta | Qué hace | Control en el código |
|---|---|---|
| `guardar_perfil` | Traduce texto libre a las etiquetas cerradas | Rechaza etiquetas fuera de la lista; nunca marca `confirmado` |
| `pedir_confirmacion` | Propone mostrar "Esto entendí" | Solo si hay evidencia mínima |
| `tema_de_la_pregunta` | Declara el tema de la pregunta que va a hacer | Solo temas conocidos; sin declararlo, la pregunta cuenta como seguimiento. **Solo al conversar** |
| `senalar_riesgo` | Señal estructurada: el estudiante expresó riesgo o angustia fuerte | Sin datos de entrada; termina la conversación y descarta lo que el modelo haya escrito o guardado. **Solo al conversar** |
| `buscar_carreras` | Devuelve candidatas con evidencia | Solo con perfil confirmado |
| `ver_carrera` | Ficha por ID | Solo IDs del catálogo |
| `presentar_rutas` | Entrega 3 o más IDs, cada uno con su `porque` | IDs entre las candidatas, sin repetir; el código añade los hechos y todo lo demás. El `porque` NO se juzga aquí: se valida después (ver "Textos de la IA") y, si falla, se usa plantilla **sin otra llamada** |

**Por qué hace falta un agente:** decide qué preguntar según lo que falta, interpreta respuestas libres,
pide más información si la evidencia es débil y consulta el catálogo antes de explicar.
Lo que no necesita juicio (datos, filtros, presupuesto, validación) es código.

### Bucle y límites
- Máximo 5 llamadas al modelo por solicitud, plazo total de 45 s (el navegador espera 60 s) y `maxTokens` definido
  (700 al conversar, 2000 al presentar rutas).
- No depender de tool choice forzado ni de salidas estructuradas: **validar** y reintentar **una** vez
  indicando el error. Si vuelve a fallar, error honesto.
- **Recuperación al conversar** (2 dic, tras un 502 en la evaluación real: el modelo encadenó 5 herramientas sin cerrar el turno):
  si se llega al tope de llamadas, al plazo o a una salida inusable **después** de que `guardar_perfil` guardó algo válido en ese turno,
  no se pierde: la API sigue con la próxima pregunta del banco fijo (que tampoco escribe el modelo) y registra solo
  `{ evento: 'recuperado', codigo }`. Si no se guardó nada, o falló el proveedor (permisos, red), sigue el error honesto (502).
  La métrica del agente conserva el `codigoError`; la evaluación lo cuenta en «recuperados», no en «errores».
- El saludo inicial es **texto fijo del código** (`SALUDO_INICIAL`): `/api/chat` con mensajes vacíos no llama al modelo y la pantalla lo rotula "Pregunta fija de Horizonte (no es de la IA)" (igual que todas las preguntas del banco).
  Cuenta como la primera pregunta.
- **Máximo 2 preguntas de seguimiento, garantizado por el código** (`dominio/entrevista.js` + `/api/chat`): una pregunta cuenta como seguimiento si el modelo la declara así,
  si repite un tema ya preguntado o si no declara tema. Con 2 ya mostradas, la 3.ª **no se muestra**: se pasa a "Esto entendí" (aunque aún no haya intereses: ahí se agregan
  con el selector). Se cuenta sobre lo que se mostró (el historial lleva el `tema` del asistente), no sobre lo que el modelo "dice" que hizo. Un cliente que borre los temas solo
  consigue que se corte antes. **Excepción documentada:** si al pedir rutas no hay ningún interés exacto, la app vuelve a preguntar por intereses (sin eso no hay nada que mostrar); esa
  pregunta se marca como seguimiento pero `/api/rutas` no ve el historial y no puede toparla. Antes de este cambio nada lo impedía: con 4 turnos del modelo podían salir 3.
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
Historia: en el primer P03 real (1 de dic, gpt-oss-120b) el modelo inventó becas, modalidades, comparaciones, "freelance", una salida laboral y calificativos
de notas. En el segundo P03 ya no inventó, pero las 3 tarjetas decían casi lo mismo bajo "Interpretación de la IA" (ver `eval/RESULTADOS.md`).

**Qué se encontró sobre el "porqué" del segundo P03:** el registro no tuvo reemplazos del porqué, y la plantilla del código dice otra cosa
("Aparece porque dijiste que te interesa…"). Lo que se vio ("Dijiste que te interesa X, y esta ruta se relaciona con eso.") es **la frase modelo literal que traía el
prompt**: el modelo la copió en las 3 rutas, la validación la aceptó (usa solo palabras permitidas) y se rotuló como IA. Es decir: **no era una plantilla del código, era el
modelo copiando el ejemplo del prompt.** El propio texto del prompt causó la repetición.
**Lo que no se puede saber:** si el modelo "razonó" ese texto o solo copió; el código solo ve el texto final. Por eso el origen "ia" significa únicamente
"lo devolvió el modelo, pasó la validación y no es una frase conocida ni la plantilla"; no garantiza que sea buen texto.

| Campo | Quién lo escribe | Qué se muestra |
|---|---|---|
| **Ojo** de la tarjeta | **El código**, solo lo propio de esa ruta (notas C) | Si está vacío, no se muestra. Rótulo: "Reglas de Horizonte (no es de la IA)" |
| **Antes de elegir, averigua** | **El código**, una sola vez para todas las rutas | Preferencia y preocupación citadas como lo que **dijo** el estudiante, costo/requisitos referenciales y lo que Horizonte no sabe (becas, horarios, modalidades, sedes, demanda) |
| Por qué explorarla | El modelo, **si pasa la validación y no es copia** | "Interpretación de la IA" solo si el texto mostrado lo escribió el modelo. Si no: `plantillaPorque`, con "Reglas de Horizonte (no es de la IA)" |
| Siguiente paso, preguntas para casa | **El código** (frases fijas; el modelo ya no las escribe) | Rótulo "Reglas de Horizonte". La hoja imprime su propio "Por qué aparece" (`porqueHoja`), no el del modelo |

**Reglas del porqué que añadió el segundo P03:** no puede decir que una carrera "usa", "incluye" o "enseña" un curso o un tema (el catálogo solo dice que se **relaciona**);
una nota se escribe «Arte y Cultura, un curso en el que tienes AD» y se compara con la del estudiante; debe entenderse **solo** (no menciona "otras rutas", "como la anterior", "igual que…");
y los intereses concuerdan con su artículo y número ("te interesan las redes sociales", "te interesa dibujar") gracias a una tabla de las 49 etiquetas (`INTERESES_CON_ARTICULO`;
una prueba falla si se agrega una etiqueta sin ponerla ahí). La hoja para casa dice "Por qué aparece" en primera persona ("Me interesan dibujar y el diseño…"), sin notas ni presupuesto.

**Validación del porqué = lista cerrada.** Cada palabra debe estar en la ficha de ESA carrera (nombre, área, tipo, cursos, intereses afines), en lo que el estudiante
dijo (intereses, fortalezas, cursos, preferencia; **no** la preocupación) o en una lista de palabras neutras (`PALABRAS_NEUTRAS`, ampliable mirando textos reales en R5). **Ampliada el 2 dic con la evaluación real** (gpt-oss-120b, 10 perfiles x2): el 100 % de los rechazos por palabra fuera de la ficha eran sinónimos de "se relaciona" / "es del área" (pertenece, se vincula, se asocia, se ubica, te atrae, materia, los demás). Con eso la IA pasó de escribir 12 a 18 de los 22 porqués posibles; los 4 que siguen cayendo hablan de trabajo (bien rechazados). No se agregó "obtuviste" (esquivaría el control de notas).
Las palabras de la ficha o del estudiante también se reconocen por su raíz de 5 letras ("dibujo" ≈ "dibujar"). Debe nombrar algo concreto (un interés que sí coincide, o la
carrera/área/curso), tener hasta 3 frases y 400 caracteres. Se rechaza siempre: becas, sueldos, empleo, demanda, modalidades, horarios, sedes, "freelance" y similares
(aunque el estudiante las haya escrito); cifras y porcentajes; datos personales; comparaciones; calificativos de notas; hablar de salidas o trabajo; una nota distinta a la
que dijo el estudiante; una fortaleza presentada como interés. Una etiqueta del catálogo o un curso que contenga "trabajo" ("trabajo de campo", "Educación para el Trabajo") se
puede nombrar. Ante la duda, plantilla.
**Origen final:** `elegirPorque` devuelve `ia` o `plantilla`. Es `plantilla` si falló la validación, si el texto es exactamente la plantilla (`igual_a_plantilla`) o si es el
esqueleto genérico del primer prompt (`frase_modelo`). El servidor registra por ruta `{evento:'porque_origen', ruta, origen, codigos}` (códigos de motivo; **nunca** texto).

**Lo que esta validación NO puede detectar** (por eso R5 y las personas siguen siendo necesarias):
1. **Falsedades armadas solo con palabras permitidas**: negaciones («no te interesa dibujar»), o una relación que la ficha no dice entre dos cosas que sí nombra.
2. **Notas sin el nombre del curso** («tu nota AD») o con otro orden; solo se comprueba «Curso (NOTA)» pegado.
3. **Fortaleza como interés**: se mira cada frase entre comas. «te apasiona…» está vigilado; «es lo tuyo» no. Una frase correcta pegada sin coma se rechaza de más (cae a plantilla).
4. **Sinónimos y conjugaciones** fuera de la misma raíz de 5 letras. Esto rechaza de más y puede hacer que la IA caiga seguido a la plantilla.
5. **Tono**: palabras permitidas que presionen, asusten o suenen a decisión.
6. **Textos copiados distintos de los conocidos**: solo se detectan la frase genérica del primer prompt, los 3 ejemplos de forma del prompt actual (`EJEMPLOS_DE_FORMA`) y la plantilla exacta. Una copia con cambios menores se rotularía como IA.
7. **Tres porqués iguales entre sí** con otras palabras: no se compara entre rutas.
8. **Las preguntas del chat** (texto de la conversación): solo se comprueban largo y datos personales. Un «hay becas» en una pregunta no se vigila (rechazaría preguntas legítimas como «¿te preocupa conseguir una beca?»): va en el prompt y en R5.
9. Palabras del estudiante (`interesesLibres`, preferencia…) amplían el vocabulario permitido, salvo las categorías prohibidas.
10. Que el texto sea **útil**: la validación solo asegura que no invente datos. Si cae casi siempre a plantilla, la IA no aporta aquí.

**Propuesta (decide el equipo):** si en R5 el porqué de la IA cae a plantilla casi siempre, o sale repetitivo, dejarlo **siempre plantilla** y que la IA solo converse e interprete el perfil.

## Evaluación (`npm run eval`, `scripts/eval/`)
Ver `docs/PRUEBAS.md`. Usa `crearApi` y `crearModelo` tal cual; mide llamadas y tokens con los mismos eventos del servidor (`modelo`, `porque_origen`); suma el costo con una tarifa
**configurable y no confirmada**; se detiene ante un error de acceso (el agente ahora guarda en las métricas el **nombre** del error del proveedor, solo si está en una lista conocida:
`errorProveedor`, nunca el mensaje) o si pasa el tope. Los resultados se guardan en `eval/salidas/` (ignorada por git), sin variables de entorno ni claves.

## Nunca cero rutas (`seleccionarRutas`, `/api/rutas`)
Si no hay NINGUNA coincidencia de interés (P10: "todavía no sé"), ya no se vuelve a preguntar después de confirmar ("Todavía sé muy poco…" se eliminó). Salen **3 rutas "para explorar"** con `sinCoincidencias: true`:
primero carreras con cursos relacionados donde el estudiante tiene AD o A, luego las de la misma área, luego el presupuesto (primero las que no superan), mezclando carrera universitaria y programa técnico, e id. Nunca se inventa un interés.
Cada tarjeta lleva la insignia "Para explorar: todavía sabemos poco" y el porqué de "sabemos poco" basado en el curso fuerte (o el neutro si no hay ninguno). Encima de las rutas va un **texto fijo** (`TEXTO_SIN_COINCIDENCIAS` en `src/textos.js`; el servidor solo manda la señal).
⚠️ Ese texto es una PROPUESTA pendiente de revisión por una persona del equipo. Botón opcional **"Contarme más"** (solo en este caso): reabre UNA pregunta del banco fijo en el chat (la siguiente que no se hizo, sin repetir ninguna); el chat sigue con las reglas normales.

## Porqué de las rutas "para explorar": siempre del código
Una ruta con `evidencia.nivel: 'para explorar'` (sin coincidencia de interés con el catálogo) **nunca** lleva un porqué del modelo: `elegirPorque` devuelve la plantilla con origen `plantilla` y código `para_explorar`, aunque el texto del modelo pase el filtro.
Motivo (P10 real): la IA escribió «Te gustan la música y los videos…» en rutas que el código eligió por **Arte y Cultura A**, sugiriendo una conexión que el catálogo no tiene. La plantilla nombra solo la razón real: el curso fuerte con nota AD o A («Aparece porque se relaciona con Arte y Cultura, un curso en el que tienes A.») o, si no hay, la frase neutra.
La evaluación lo vigila (`explorar_sin_ia`). Para esas rutas el prompt le pide al modelo un "x" en `porque`. **No se implementó** una plantilla por "fortaleza dicha por el estudiante": hoy no es un criterio de selección, así que nombrarla sería inventar la razón.

## Banco fijo de preguntas (`dominio/banco.js`): el modelo elige el TEMA, el código pone el texto
- **Qué hace el modelo:** guarda el perfil (`guardar_perfil`) y termina su turno con `tema_de_la_pregunta` (uno de 6 temas: intereses, cursos, fortalezas, presupuesto, preferencia, preocupacion) o con `pedir_confirmacion`. **No escribe preguntas ni botones**; si escribe texto, se ignora (ni se valida ni se reintenta).
- **Qué hace el código** (`elegirPregunta`): toma el tema propuesto (o sigue `ORDEN_DE_TEMAS`: primero lo que falta para que el perfil baste), salta los temas que el perfil ya cubre, y saca el texto del banco: la **primera variante que aún no se mostró**.
  El saludo cuenta SIEMPRE como ya mostrado: **nunca se repite una pregunta ni el saludo**. Si no queda ninguna, "Esto entendí".
- **Seguimiento = otra variante de un tema ya preguntado** (hoy solo "intereses" tiene 3 variantes: saludo + 2). Por construcción caben a lo sumo 2; además el tope de 2 se aplica en el código y ninguno viene justo después de un "no lo sé".
- **Texto y botones:** del banco, marcados `origen: 'fijo'` (la pantalla y el informe de la evaluación dicen "Pregunta fija de Horizonte (no es de la IA)" / "pregunta · texto fijo"). Sin preguntas cerradas que sugieran una opción, salvo la de tipo de estudio, que ofrece solo
  "carrera universitaria" y "programa técnico" (y "todavía no lo sabes"); sin instituciones ni tipos que no estén en el catálogo.
- ⚠️ **Los textos del banco son un BORRADOR escrito por Claude, PENDIENTE de revisión por una persona del equipo** (no están marcados como revisados).

## Cuándo se deja de preguntar (`dominio/entrevista.js`, `/api/chat`): lo decide el código
Antes de mostrar una pregunta, la API comprueba (en este orden) y, si algo se cumple, pasa a "Esto entendí" y registra `{evento:'entrevista_fin', motivo}`:
1. `perfil_suficiente`: al menos **2 intereses que son etiquetas del catálogo** (los libres no cuentan) y **un presupuesto** (0 también vale). Aquí no se hace ninguna pregunta más.
2. `sin_respuestas`: **dos** respuestas "no lo sé" (vacías) del estudiante: no se insiste.
3. `tras_no_se`: la última respuesta fue "no lo sé" y la pregunta que viene sería de **seguimiento**: tras un "no sé" solo cabe UNA pregunta más y de un tema nuevo.
4. Topes absolutos: 7 preguntas y 2 seguimientos.

**Cómo se cuentan los seguimientos** (`contarSeguimientos`): sobre lo que **se mostró en el chat de la entrevista**; una pregunta es de seguimiento si declara "seguimiento", repite un tema ya preguntado o no declara tema. El chequeo "a lo sumo 2 seguimientos"
de la evaluación mide **la entrevista**. La pregunta que `/api/rutas` hacía después de confirmar ("Todavía sé muy poco…") se marcaba "seguimiento" pero la API no ve el historial y no podía toparla: por eso en P10 el informe decía 3 en total y el chequeo (2 en la entrevista) pasaba.
Ese camino desaparece con el BLOQUE 4 (nunca cero rutas).

## Los datos no se borran (`dominio/respuestaVacia.js`, `dominio/fusion.js`)
Regla: una respuesta **vacía** ("", "—", null, "no sé", "no lo sé", "no lo sé aún", "prefiero no decirlo"…) **nunca** sobrescribe un campo ya guardado (intereses, presupuesto, preferencia, preocupación, notas, fortalezas); solo una respuesta con contenido lo reemplaza o lo amplía.
Se aplica en dos lugares: `guardar_perfil` (ignora el campo vacío y avisa `ignorados_por_vacios`) y la API (`fusionarSinBorrar` sobre lo que devuelve el modelo, aunque no pase por la herramienta).
Causa del caso real (P09, 1 de dic): `herramientas.js` hacía `nuevo.preocupacion = entrada.preocupacion` sin mirar si venía vacío, y la API aceptaba el perfil del modelo tal cual.
"no sé si me alcanzará la plata" **no** es vacío: solo cuentan las frases completas de la lista.

## Texto del modelo que NO se puede mostrar (`dominio/textoVisible.js`)
Caso real (P03, 1 de dic): el modelo escribió una llamada a herramienta como texto (`<functions.pedir_confirmacion>{}</functions.pedir_confirmacion`) y la app la mostró como pregunta de seguimiento.
- **Filtro (en el código, no solo en el prompt):** un texto del modelo que vaya a la pantalla se rechaza si trae `<` o `>`, "functions"/"tool_use"/"tool_call", el nombre de una herramienta o parece JSON
  (empieza o termina con llaves o corchetes, trae `{}` o `"campo":`). Devuelve un **código** de motivo, nunca el texto.
- **Dónde se aplica:** la pregunta del chat (en el bucle del agente y otra vez en la API), las sugerencias, el texto libre que el modelo guarda en el perfil (solo si trae una **llamada a herramienta** escrita como texto: ahí van palabras del estudiante, que pueden traer `<` o `{`, p. ej. `<img src=x onerror=alert(1)>`, y se muestran como texto; `guardar_perfil` lo rechaza y la API lo vuelve a comprobar),
  y el porqué (`marca_de_herramienta`). El texto de "Esto entendí" ya no sale del modelo: es siempre la frase fija del código. Siguiente paso, preguntas de casa, Ojo y avisos son del código.
- **Qué pasa con una pregunta inválida:** se descarta, el agente reintenta **una vez** (con un mensaje que no repite el texto malo); si vuelve a fallar devuelve `accion: 'invalida'` sin texto y la API
  (a) pasa a "Esto entendí" si el perfil ya basta (hay al menos un interés), (b) si no, muestra la **pregunta fija de respaldo**, o (c) si ya no queda cupo de seguimientos, pasa a "Esto entendí".
  **Nunca se muestra el texto malo.** El texto descartado no entra en el historial, así que **no cuenta** para el tope de 2 seguimientos; la pregunta de respaldo, que sí se muestra, **sí cuenta**.
- **Registro:** `descartados` en las métricas del agente (cuántos textos del modelo se descartaron) y `{evento:'texto_descartado', donde, motivo}` cuando la API usa el respaldo. Solo códigos: nunca el texto del modelo ni el del estudiante.
- **Límites:** el filtro rechaza de más (cualquier `<` o `>`) a propósito. No detecta texto que imite una pregunta normal pero diga algo falso (eso lo vigilan el prompt y la revisión humana); y los textos que escribe el estudiante no se filtran (se muestran como texto, sin interpretar).

## Respuesta fija ante angustia o riesgo (`dominio/riesgo.js`)
- **Orden:** en `/api/chat` y `/api/rutas`, lo PRIMERO es revisar (sobre el cuerpo sin validar, para que un mensaje largo no esconda la señal) los mensajes del
  **estudiante** (no los del asistente) y el texto libre del perfil (`interesesLibres`, `fortalezas`, `preferencia`, `preocupacion`). Si hay señal: **no se llama al modelo,
  no se generan rutas, no se aplica ninguna otra regla** (el riesgo gana incluso al aviso de datos personales).
- **Respuesta:** `{ tipo:'riesgo', modo }`. El texto de ayuda **no sale del servidor**: lo muestra la pantalla desde `src/textos.js` (`TEXTO_AYUDA_RIESGO`, tal cual lo entregó el equipo),
  rotulado "Regla fija de Horizonte (no es de la IA)". Pantalla `Riesgo`: sin cuadro de respuesta; solo "Empezar de nuevo", que borra todo. Lo que llegue tarde se ignora.
- **El navegador** hace la misma revisión antes de enviar (el mensaje ni sale) y borra mensajes, perfil y rutas al mostrar la ayuda.
- **Modelo:** si detecta riesgo con otras palabras, llama a `senalar_riesgo` (sin datos); no redacta ayuda, consejos ni números (el prompt lo prohíbe y no contiene ningún número). Lo que escribió se descarta.
- **Registro:** solo `{ evento:'riesgo', donde:'mensajes'|'perfil'|'modelo' }`. Nunca el texto, ni la frase que activó la señal (el detector solo devuelve sí/no).
- **Texto SIN revisar:** el texto no está marcado como revisado por el equipo (PRUEBAS lo exige revisado). ⚠️ El 113 y la "opción 5" no se pudieron confirmar del todo: fuentes oficiales
  (gob.pe/555 y notas del Minsa) dicen que la Línea 113 es gratuita y de 24 horas y que ofrece salud mental, pero una guía la describe como subopción de otra opción. Verificar llamando o en gob.pe antes de publicar.

**Qué puede NO detectar** (es una ayuda, no una garantía):
1. Lo dicho con metáforas, ironía o sin palabras de riesgo ("ya no puedo", "estoy cansado de todo", "quiero que todo pare").
2. Jerga, faltas de ortografía que cambien la palabra ("sucidio"), abreviaturas ("tkm", "kiero mrir"), otros idiomas y lenguas originarias, emojis.
3. Letras separadas ("s u i c i d i o"), palabras partidas en varios mensajes o frases cuyo sentido solo se entiende con todo el historial.
4. Dolor que no usa estas palabras: duelo, acoso, soledad, hambre, enfermedad, trastornos de la alimentación.
5. Contexto: no distingue quien lo siente de quien cuenta algo de otra persona. Por eso **activa de más**: "no quiero morirme" activa la ayuda; "estudiar psicología para prevenir el suicidio" también.
6. Modismos que NO activan: solo los cubiertos ("morirme de risa/vergüenza/hambre…", "me voy a matar estudiando"). Otros giros ("me muero de ganas") no activan, pero un modismo nuevo con una frase de riesgo dentro podría activar o no.
7. El modelo como segunda red: nada garantiza que llame a `senalar_riesgo`, y tampoco se probó con IA real.
8. Si una señal aparece solo en un campo que el navegador no envía (por ejemplo, el nombre de un curso), no se revisa: solo se mira texto libre.

## Cliente (`src/controlador.js`)
- Una sola petición de chat o de rutas a la vez, y una respuesta que llega después de "Empezar de nuevo" **se descarta** (si no, el perfil y el texto de
  una conversación se mezclaban con la siguiente). La pantalla ya deshabilitaba los botones; esto es la segunda barrera. `tests/controlador.test.js`.
- Las únicas peticiones de chat sin mensaje nuevo del estudiante son el **saludo inicial** (`empezar`, mensajes vacíos), que ahora **no llama al modelo** (texto fijo
  del servidor), y "Intentar de nuevo" tras un error.

## Selección de las 3 rutas (`seleccionarRutas`, `dominio/coincidencias.js`): la hace el CÓDIGO, sin IA
La IA ya no elige rutas: `buscar_carreras` le entrega SOLO las 3 que eligió el código y ella escribe el porqué de esas 3. Antes elegía el modelo entre hasta 8 candidatas
(temperatura 0,3): en 3 de 3 corridas de P03 tomó las 3 primeras (C26, C25, C19) y C19 **supera** el presupuesto (S/ 700 a 2400 con S/ 600) mientras C39 (técnico, S/ 350 a 1100) no.
- **Grupos, en este orden:** (1) rutas con al menos una coincidencia de interés que **no superan** el presupuesto; (2) rutas con coincidencia que **superan**: solo entran si el grupo 1 no completa las 3, van al final y conservan su aviso;
  (3) si aún faltan, las "para explorar" que arma `buscarCandidatas`; (4) si todavía faltan (p. ej. "atender personas" y "cocinar": su área solo tiene 2 carreras), cualquier carrera restante, "para explorar" **sin motivo**, ordenada por
  preferencia cumplida, presupuesto (primero las que no superan), notas e id. **Con alguna coincidencia siempre salen 3** (antes salían 2 y terminaba en 502); **sin ninguna coincidencia no se propone nada** (la app pregunta más, como antes).
- **Dentro de un grupo, para cada lugar:** más coincidencias de intereses → la que cumple la preferencia (como hasta ahora; ESPEC: la preferencia pesa) → la que cabe en el presupuesto (entra, luego algunas opciones) →
  un tipo distinto de los ya elegidos → notas de los cursos relacionados (apoyan, no excluyen) → id.
- **Regla del presupuesto:** informa y desempata, **nunca oculta** una ruta si no hay otra con coincidencia (si todas superan, se muestran 3 con "supera"). Sin presupuesto no existe "supera".
- `buscarCandidatas` sigue existiendo (hasta 8, regla anterior) como insumo de las "para explorar" y de las pruebas.
- **Límite conocido:** las "para explorar" (sin ninguna coincidencia de interés) se ordenan como antes, **sin mirar el presupuesto**: en P04 la 3.ª ruta (C19) es de ese grupo y supera. Propuesta: aplicar también ahí "las que superan, al final".
- **"Siguiente paso" por ruta:** «Averigua qué piden para entrar a <nombre>: <requisitos>. Anótalo para conversarlo en casa.» con solo campos del catálogo; pasa el filtro de texto seguro.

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
- Registrar solo: tokens de entrada y salida (`usage`), latencia, número de herramientas, código de error y, si falló el proveedor, **el nombre** del error (lista conocida; nunca el mensaje).
- Filtros de Bedrock Guardrails: evaluarlos en R5; no reemplazan la validación.

## Voz con Sol (`backend/voz/sol.js`, `src/voz.js`)
- Proveedor: Sol (https://www.buildsol.ai/docs). Clave **solo en el servidor**: `SOL_API_KEY` (o `SOL_STUDIO_API_KEY`) en `.env`, que el backend lee con `node --env-file-if-exists=.env`. Sin clave, la voz queda apagada y la pantalla no muestra los botones. No hay voz simulada.
- **Leer en voz alta** (`POST /api/voz/leer`, JSON `{ texto }` → `audio/mpeg`): solo textos de Horizonte (las preguntas del chat). Voz «Colombia · Female · Middle-aged» (`v_bm7q8x87psagdn`). Máx. 1500 caracteres por pedido (cada carácter consume saldo).
- **Escuchar** (`POST /api/voz/transcribir`, cuerpo = audio `audio/webm|mp4|…`, máx. 5 MB → `{ texto }`): modelo `sol-transcribe-v1`, `language=es`. El navegador graba hasta 30 s. El texto va al **cuadro de respuesta sin enviarse**: el estudiante lo revisa, y al enviarlo pasa por los mismos filtros (datos personales y riesgo) que lo escrito.
- `GET /api/voz` → `{ disponible }`.
- **No se guarda** el audio ni el texto en Horizonte, y el registro solo tiene método, ruta, estado y tiempo (`tests/voz.test.js` lo comprueba).
- **SIN VERIFICAR:** si Sol guarda el audio o el texto, si entrena con ellos y en qué país los procesa. Su documentación no enlaza una política de privacidad (la página de la web dice que el texto de TTS queda en el «History» de la cuenta para facturar). Antes de usarlo con estudiantes reales hay que confirmarlo con el proveedor. En la demo solo se usan perfiles ficticios y voces del equipo.
- Medido el 1 dic 2026 (red de casa): leer el saludo ~5 s hasta tener el audio completo; transcribir 3 s de voz ~1 s. Probado con la API real: texto → voz → texto devolvió la frase exacta, también con WebM/Opus grabado por `MediaRecorder`.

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
- [x] El "porqué" de la IA: lista cerrada de palabras, sin becas/sueldos/demanda/comparaciones/calificativos/cifras/datos personales y sin frases copiadas; si falla, plantilla sin otra
      llamada (`tests/explicaciones.test.js`, `tests/textos-ruta.test.jsx`, con las frases reales del primer P03). **Probado solo con modelos falsos; en el segundo P03 real no se vio
      información inventada** (revisión visual del equipo, no automática). Límites en "Textos de la IA en las rutas".
- [x] Respuesta fija ante angustia o riesgo antes de llamar al modelo (`tests/riesgo*.test.*`): sin registrar el mensaje. **El texto no está revisado por el equipo** y el 113 no se confirmó del todo.
- [ ] Texto de las **preguntas del chat** sin vigilancia léxica (solo largo y datos personales): R5.
- [ ] Alertas de presupuesto en AWS (avisan, **no** cortan el gasto). Tope interno: US$25.
- [ ] Límite de solicitudes y control de acceso **antes de publicar cualquier endpoint** (hoy solo local). En Codespaces, mantener el puerto privado y no usar `MODO_IA=bedrock`.
- Nota: la puerta "Esto entendí" del servidor es una bandera que manda el navegador. Protege de errores, no de un cliente hostil (no hay sesión por diseño).

## "Sin respuesta": «no sé», «todavía no sabe», «—»
`esRespuestaVacia` (`backend/dominio/respuestaVacia.js`) reconoce las formas de "no sé" en 1.ª y 3.ª persona, con o sin tilde,
con «aún / todavía / por ahora» antes o después («no sé», «no lo sé aún», «todavía no sabe», «no sabe»), «—» y guiones.
Solo cuenta la frase **completa**: «no sabe si aguantará una carrera larga» o «no sé qué estudiar» SÍ tienen contenido.
Se aplica en: `validarPerfil` (preferencia y preocupación pasan a `null`; las listas descartan lo vacío), `guardar_perfil` y
`fusionarSinBorrar` (no sobrescriben lo guardado), `perfilDesdeFila` (`data/perfiles.csv` no se modifica: P10 dice «todavía no sabe» y queda `null`),
`avisosAntesDeElegir` (sin «Dijiste que preferías…» ni «te preocupa…» si no hay respuesta) y `compararPerfil` de la evaluación.

## Tiempo máximo para los porqués de la IA
- `PRESUPUESTO_PORQUES_MS = 11000` (`backend/agente/agente.js`): tope de TODA la solicitud de rutas al modelo (las llamadas son en cadena: cada una espera a la anterior; cada llamada recibe como tope lo que queda).
- Si el tiempo se acaba (o el cliente aborta por tiempo: `TimeoutError`/`AbortError`, que `bucle.js` traduce a `plazo`), `rutas()` NO da error: arma las **mismas 3 rutas** que eligió el código con la plantilla de porqué
  (`origen.porque = 'plantilla'`, código `tiempo` en el registro y evento `porques_tiempo_agotado`, que la evaluación cuenta aparte de los errores; la pantalla las rotula «Reglas de Horizonte»). Otras fallas de la IA siguen siendo error honesto (502).
- Si las 3 rutas son «para explorar» no se llama a la IA (su porqué se descartaría siempre): código `para_explorar`, respuesta inmediata.
- La conversación (`conversar`) conserva su plazo de 45 s.
- La plantilla por tiempo agotado y el texto de espera de la pantalla (`TEXTO_ESPERA_RUTAS`) están **pendientes de revisión** por una persona del equipo.

## Las etiquetas de interés deben estar ancladas en lo que dijo el estudiante
Caso real (P10): dijo «música, videos», el modelo guardó la etiqueta «medios» y salió «Te interesan los medios» en el porqué y «Me interesan los medios» en la hoja.
- `backend/dominio/anclaje.js` (`anclarIntereses`), llamado en `chat()` de `backend/api/manejadores.js` justo después de validar lo que devuelve el modelo:
  una etiqueta **nueva** solo se acepta si está en el texto de los mensajes del estudiante (sin tildes ni mayúsculas, singular/plural simple, frase completa) o es un sinónimo de
  `SINONIMOS_PENDIENTES_DE_REVISION` (lista fija de 10 pares, máximo 20, solo casos obvios; ⚠️ pendiente de revisión por una persona del equipo).
- Si no se acepta, **se descarta**: no pasa a `interesesLibres` (sería poner en su boca una palabra que no dijo). Las palabras que ella sí escribió se quedan en `interesesLibres` tal cual. Se registra `interes_no_anclado` (cantidad y etiquetas del catálogo, nunca texto del estudiante).
- «redes» no se acepta si dijo «redes sociales»; «medios» no se acepta si dijo «medio ambiente»; un nombre de curso («Ciencia y Tecnología B») no cuenta como interés.
- Lo que ya estaba guardado (p. ej. lo que la persona eligió en «Esto entendí») no se vuelve a juzgar.
- Evaluación: alerta `intereses_anclados` (❌ si el perfil final trae una etiqueta que el estudiante no dijo).
- Límite conocido: si dijo una palabra en otro contexto (p. ej. «creatividad» como fortaleza) y el modelo la guarda como interés, el código la considera anclada (ver `docs/PRUEBAS.md`, «Límites conocidos»).
- El prompt de la conversación (`backend/agente/prompt.js`, «CÓMO GUARDAR») también lo dice: los intereses son lo que le gusta o disfruta; fortalezas y notas no son intereses; no guardar etiquetas que no dijo.

## «Esto entendí» con el perfil vacío o casi vacío
- **Sin callejón sin salida:** la pantalla nunca deja a la persona sin salida. El botón principal está siempre activo; con `perfilSinDatos` (sin intereses, sin texto libre, sin notas y sin fortalezas; `backend/dominio/sinDatos.js`) dice **«Ver ideas para explorar»**, y con datos sigue diciendo «Sí, es correcto: ver mis rutas».
- **Texto fijo** (`TEXTO_CONFIRMAR_VACIO`, `src/textos.js`): «Está bien no saber todavía. Toca lo que te suene interesante, aunque sea poco. Si prefieres no elegir nada, igual puedo mostrarte ideas para explorar.» Se muestra cuando no hay ningún interés.
- **Tarjetas de actividades** (`src/componentes/Actividades.jsx`) en lugar del menú desplegable y de las fichas con etiquetas abstractas: 12 tarjetas en lenguaje cotidiano («Dibujar, pintar o inventar diseños», «Armar o arreglar aparatos y máquinas»…).
  Los textos y las etiquetas del catálogo que agrega cada una viven en **`data/tarjetas.json`** (revisable, fuera del código; `src/tarjetas.js` lo lee). Tocar una tarjeta agrega sus etiquetas a «Lo que te interesa» (cada una se quita con su ×); volver a tocarla las retira;
  si quitó solo alguna, la tarjeta queda `aria-pressed="mixed"` y tocarla completa las que faltan. El botón «Ver todas las etiquetas» despliega las 49 como fichas. Todo son `<button>` nativos (Tab, Enter y Espacio), con área táctil de al menos 44 px y ✓ cuando está elegida (no solo color). Una tarjeta por columna en el celular, dos desde 600 px.
- Lo que la persona elige en la pantalla viaja en su perfil y cuenta como anclado: la regla de anclaje solo juzga etiquetas nuevas que devuelve el modelo.
- ⚠️ **PENDIENTES de revisión por una persona del equipo:** `TEXTO_CONFIRMAR_VACIO`, `BOTON_IDEAS` y `data/tarjetas.json` (textos y etiquetas de las 12 tarjetas).

## Rutas sin evidencia (perfil vacío, o solo texto libre): variedad, no orden por id
- **Sin evidencia** (`perfilSinDatos`, `backend/dominio/sinDatos.js`) = ninguna etiqueta de interés, ningún curso fuerte (nota AD o A) y ninguna fortaleza. El **texto libre** («música», «no sé qué me gusta») no es evidencia: el catálogo no lo entiende y el orden por id dejaría Tecnología primera. Las notas B o C, el presupuesto, la preferencia y la preocupación tampoco ordenan.
- `seleccionarRutas` (`backend/dominio/coincidencias.js`, `elegirVariedad`) devuelve 3 rutas «para explorar» **muy distintas entre sí**, con `sinCoincidencias: true` y `sinDatos: true`. Nunca error ni lista vacía.
- **Áreas:** la combinación de 3 áreas que menos se parecen entre sí según los intereses del catálogo (se calcula; empates por orden alfabético). No depende del orden del catálogo: mismo resultado cada vez. Con el catálogo actual: Industria, Negocios y Sociales y comunicación (C31, C16, C21).
  Antes salían C01, C27 y C02, las tres de Tecnología (el orden por id).
- **Tipo:** se reparte para que haya carrera universitaria y programa técnico si se puede. Dentro de cada área y tipo: la que no supera el presupuesto, la que cumple la preferencia, el id.
- **Porqué** del código: «Es una idea para que veas cómo es el área de X.» (área real del catálogo; no se nombra ningún interés). No se llama a la IA (todas son «para explorar»).
- **Pantalla:** texto fijo encima `TEXTO_SIN_DATOS`: «Como todavía sé poco de ti, te muestro tres ideas muy distintas entre sí para que veas la variedad. No son recomendaciones.»
- Respuesta de `/api/rutas`: se agrega `sinDatos` (booleano). Con alguna evidencia (una etiqueta, un curso AD o A, o una fortaleza) se sigue el camino de siempre: P01 a P10 no cambian.
- ⚠️ **PENDIENTE de revisión por una persona del equipo:** `TEXTO_SIN_DATOS` y el porqué «Es una idea para que veas…».

## No repetir la pregunta de intereses
`elegirPregunta` (`backend/dominio/banco.js`) salta el tema «intereses» cuando:
- hay **texto libre de intereses con contenido** (`interesesLibres`), aunque ninguna etiqueta del catálogo coincida (antes bastaban 2 etiquetas), o
- la persona **ya respondió una pregunta de intereses** con contenido (`interesesYaRespondidos`): el saludo siempre es una pregunta de intereses, así que su primera respuesta con contenido ya cuenta.
**Qué cuenta como respuesta** (`tieneContenidoDeIntereses`, `backend/dominio/banco.js`): al menos una palabra con contenido. Un saludo («hola», «buenas»), un «ok», «no sé», «nada» o «varias cosas» solos NO cuentan, ni tampoco «no sé qué estudiar» o «no sé qué me gusta»
(la lista de palabras sin contenido está en el archivo; ⚠️ propuesta de Claude, pendiente de revisión). «hola, me gusta dibujar», «música» o «varias cosas y música» sí cuentan. Toda etiqueta del catálogo y todo texto de tarjeta cuentan (lo vigila una prueba), así que «al menos una etiqueta anclada» siempre se cumple.
Si no cuenta, la pregunta de intereses NO se omite (otra variante del banco, como seguimiento; tope de 2 seguimientos) y sigue disponible para el botón «Contarme más». Justo después de un «no sé» el chat no insiste, como antes.
Consecuencia: una primera respuesta con una palabra con contenido («dibujar», «música») ya no provoca el «Cuéntame una cosa que disfrutes hacer»; se pasa al siguiente tema del banco o a «Esto entendí», donde están las tarjetas.

## Intereses en texto libre que el catálogo no cubre
En «Antes de elegir, averigua» (`avisosAntesDeElegir`, `backend/dominio/explicaciones.js`) se añade UNA línea fija con las palabras que la persona escribió, tal cual:
«Dijiste que te interesan «…». Horizonte todavía no tiene rutas ligadas a eso en su catálogo: pregunta en cada institución.»
No entra lo que sí tiene etiqueta o un sinónimo de la lista fija (ya se usa para buscar rutas) ni lo repetido. Sale una sola vez (no va en las tarjetas) y no se guarda en los registros.
⚠️ Texto PENDIENTE de revisión por una persona del equipo. Con los 10 perfiles ficticios aparece en P01 («videojuegos») y P10 («música, videos, varias cosas»); las rutas de P01 no cambian.

## Porqués menos repetidos en «para explorar»
`armarRutas` (`backend/dominio/rutas.js`): si las 3 tarjetas «para explorar» tendrían EXACTAMENTE el mismo porqué de plantilla (caso real: P10, las tres apuntan al mismo curso fuerte, Arte y Cultura A), cada una suma
«Es del área de X y dura N años.» con el área y la duración de SU ruta en el catálogo. La hoja para casa (`porqueHoja`) se trata aparte con la misma regla. Nunca toca un porqué escrito por la IA ni rutas «con evidencia».
La selección de las rutas no cambia; solo el texto de P10 en el eval simulado.
