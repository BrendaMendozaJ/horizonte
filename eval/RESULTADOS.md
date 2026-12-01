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

### Fallos conocidos
- Calidad y variedad del porqué con IA real: sin medir con los cambios actuales.
- Pendiente medir cuántas peticiones de chat necesita una conversación completa (con el saludo fijo, una menos de llamadas al modelo).
