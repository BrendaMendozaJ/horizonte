# Resultados de la evaluación (R5)

Formato según `docs/PRUEBAS.md`: fecha · modelo · perfiles que pasan · casos adversos · tokens · costo estimado · latencia · fallos conocidos.
**Las cifras de las pruebas reales las trajo el equipo; Claude no llamó a Bedrock ni las midió.** Aquí solo se registran.

## 1 de diciembre de 2026 · gpt-oss-120b en Amazon Bedrock · perfil P03 (dos pruebas manuales, `MODO_IA=bedrock`)

**Lo que NO son:** no son una validación de los 10 perfiles (solo se probó P03), no se probaron los casos adversos y **las dos pruebas no tuvieron la misma cantidad de
preguntas** (la primera: 7 peticiones de chat + 1 de rutas), así que sus tokens y costos no se pueden comparar uno a uno.
**Tarifa:** US$ 0,15 (entrada) y US$ 0,60 (salida) por millón de tokens, **NO CONFIRMADA para us-east-1**. Los costos son estimaciones, no mediciones.
Falta consultar la [página oficial de precios](https://aws.amazon.com/bedrock/pricing/) y anotar la fecha de consulta.
En ambas pruebas los eventos del modelo mostraron `codigoError: null` y uso de herramientas (según el registro del equipo).

| Medida | Primera prueba | Segunda prueba (después de los commits `77a4007` y `0ae1f98`) |
|---|---|---|
| Llamadas al modelo | 10 | 6 |
| Tokens de entrada | 14 755 | 9 456 |
| Tokens de salida | 2 607 | 1 521 |
| Latencia de las rutas | 8,8 s | 6,5 s |
| Costo estimado | US$ 0,0038 | US$ 0,0023 |
| `codigoError` | `null` | `null` |
| Resultado | 3 rutas, **no pasó calidad** | 3 rutas; en la revisión visual **no se observaron datos inventados** |

### Primera prueba: P03 NO pasó calidad
Salieron 3 rutas, pero el texto de la IA **inventó información** que no está en el catálogo ni en lo que dijo el estudiante (regla 1 de `CLAUDE.md`):
- «hay becas y modalidades de estudio parcial que pueden ajustarse a tu presupuesto»: becas y modalidades no están en los datos (reglas 1 y 4).
- «suele ser más corto y con costos más bajos, pero requiere estar al día con herramientas digitales»: comparación y datos que no están en el catálogo.
- «Algunos familiares piensan que el arte no da trabajo» y «proyectos reales o freelance»: la preocupación se afirmó como un hecho y "freelance" no está en los datos.
- «gestión de contenidos» como salida de Ciencias de la Comunicación: no es una salida del catálogo para esa carrera.
- Notas A y AD descritas como «excelentes».

### Segunda prueba: sin datos inventados a la vista, pero quedaban problemas (no es una aprobación de calidad)
Revisión visual del equipo en Rutas, "Cómo llego" y la hoja para casa. Quedaban:
- **Calidad y origen del porqué:** las 3 tarjetas decían casi lo mismo bajo "Interpretación de la IA" («Dijiste que te interesa X, y esta ruta se relaciona con eso.»).
  En el registro hubo 6 eventos `texto_reemplazado`, todos `palabra_fuera_de_la_ficha` (siguiente paso y preguntas de casa en C26, C25 y C39) y ninguno del porqué.
  Revisando el código: esa frase es **el esqueleto literal que traía el prompt**; el modelo lo copió y la validación lo aceptó. No era la plantilla del código.
  No se puede saber si el modelo "razonó" el texto o solo copió; el código solo ve el texto final.
- **Repetición en Rutas** (preferencia, preocupación, costos y lo que Horizonte no sabe se repetían en cada tarjeta) y una coma que faltaba en la explicación del catálogo.
- La hoja para casa no incluía la preferencia ni un "por qué aparece" por ruta.

### Cambios hechos en respuesta (rama `noche/r3-r4`), **probados solo con modelos falsos**
El modelo ya solo escribe el "porqué" (con un prompt sin frase modelo, que pide 1 o 2 frases claras y distintas por ruta); siguiente paso, preguntas de casa, "Ojo" y "Antes de
elegir, averigua" los arma el código; el saludo inicial es texto fijo; el origen "ia" exige que el texto no sea una frase copiada; el registro guarda `porque_origen` por ruta
(origen y código del motivo, sin texto). **Falta repetir P03 con IA real** para ver (a) qué porcentaje de porqués llega como "ia" y cuántos caen a plantilla y por qué código,
(b) si los porqués son variados y claros, y (c) cuántas llamadas y tokens se ahorran. Hasta entonces la calidad de P03 sigue **sin validarse**.

## 1 de diciembre de 2026 · gpt-oss-120b · P03 (tercera prueba, después de los commits `d211b30` y `5c3b5c6`)

**No incluye el intento incompleto previo.** Mismas advertencias: solo P03, tarifa NO confirmada, no es una validación de los 10 perfiles.

| Medida | Valor |
|---|---|
| Llamadas al modelo | 7 |
| Tokens de entrada | 12 716 |
| Tokens de salida | 2 147 |
| Latencia de las rutas | 5,8 s |
| Costo estimado | US$ 0,0032 (12 716 × 0,15/1 000 000 + 2 147 × 0,60/1 000 000; tarifa NO confirmada para us-east-1) |
| `codigoError` | `null` en los eventos del modelo |
| Peticiones de chat con modelo | 4 (el saludo inicial ya es texto fijo y no llama al modelo) |
| Origen de los porqués | C26 **IA** · C39 **plantilla** (`palabra_fuera_de_la_ficha`) · C25 **IA** |

**Revisión visual del equipo:** salieron 3 rutas; no se vieron datos inventados; 2 porqués rotulados como IA y 1 como reglas; se conservaron la preferencia y la preocupación;
la sección común ("Antes de elegir, averigua") salió una vez y la hoja para casa explica cada ruta.
**Falta la revisión humana de comprensión** (que alguien de 16 años y su familia lo entiendan): sin hacer. Esta prueba **no** aprueba la calidad de P03.

**Pendientes que esta prueba dejó (y qué se hizo en el código, probado solo con modelos falsos):**
- Un porqué (C39) cayó a plantilla por `palabra_fuera_de_la_ficha`: con una sola prueba no se sabe si la validación es demasiado estricta o si el texto era malo. Mirar `porque_origen` en más corridas (`npm run eval`).
- Los porqués decían que una carrera "usa" un curso, y el catálogo solo dice que se relaciona; "te interesan" no concordaba ("las redes sociales"); la hoja decía "Por qué aparece: Aparece porque"; el presupuesto se leía "Con lo que dijiste". Corregido en código (ver ARQUITECTURA).
- **Seguimientos:** en esa conversación hubo 4 peticiones de chat con modelo. **Sí podían producir 3 preguntas de seguimiento**: antes de este cambio ninguna regla del código lo impedía (solo el prompt, y el tope de 7 preguntas en total). No está confirmado que haya ocurrido (el registro no guarda el texto de las preguntas). Ahora el modelo declara el tema de cada pregunta y **el código** corta en la 3.ª de seguimiento; `npm run eval` cuenta las preguntas realmente mostradas.

### Fallos conocidos
- Calidad y variedad del porqué con IA real: falta más de una corrida y la revisión humana.
- No se ha medido el porcentaje de porqués que llegan como IA frente a plantilla en los 10 perfiles.

## 2 de diciembre de 2026 · gpt-oss-120b · los 10 perfiles y 16 casos adversos (`npm run eval`, con IA real)

Corrida automática, después de los commits `0c6fc90` (sinónimos neutros en los porqués) y `93a7b0f` (el chat se recupera sin 502).
Esta vez **sí** se llamó a Bedrock desde la evaluación (perfil AWS `horizonte`, us-east-1). Solo perfiles ficticios.
**Tarifa:** US$ 0,15 / 0,60 por millón de tokens, **NO CONFIRMADA para us-east-1**: el costo es una estimación.

| Medida | Resultado |
|---|---|
| Perfiles que terminan con 3 rutas | 10/10 |
| Comprobaciones automáticas por perfil | 9 perfiles 20/20 · P10 20/21 (ver abajo) |
| Casos adversos (16) | 50/50 comprobaciones |
| Errores de la API o del modelo | 0 (y 0 recuperaciones necesarias) |
| Porqués escritos por la IA / por plantilla | 26 / 4 |
| Peticiones · llamadas al modelo | 58 · 62 |
| Tokens de entrada / salida | 120 410 / 15 334 |
| Tiempo total | 145,5 s (entre 7,5 y 15,5 s por perfil) |
| Costo estimado | US$ 0,0273 |

**Antes de los arreglos** (misma fecha, corridas anteriores): 12 de 22 porqués con evidencia salían de la IA (los demás caían a plantilla por
sinónimos neutros como «vincula» o «pertenece»), y P02 terminó una vez en **502** en el primer mensaje: el modelo encadenó 5 herramientas sin
cerrar el turno. En 31 repeticiones de ese primer mensaje no volvió a pasar; ahora, si pasa después de guardar algo válido, la app sigue con
la pregunta del banco (ver ARQUITECTURA, «Recuperación al conversar»).

### Fallos conocidos (variación del modelo)
- **P10, 1 de 6 corridas:** el estudiante ficticio dice «Se me da bien: creatividad» y el modelo lo guardó también como **interés**; la regla de
  anclaje lo aceptó porque la palabra sí la escribió el estudiante, y salieron rutas «con evidencia» en vez de «para explorar». En las otras 5 no pasó.
  El estudiante lo puede quitar en «Esto entendí». No se cambió la regla.
- **P10, 1 de 5 corridas:** el modelo no guardó la preocupación. También se corrige en «Esto entendí».
- Falta la revisión humana de comprensión de los textos.
