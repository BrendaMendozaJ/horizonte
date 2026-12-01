# Resultados de la evaluación (R5)

Formato según `docs/PRUEBAS.md`: fecha · modelo · perfiles que pasan · casos adversos · tokens · costo estimado · latencia · fallos conocidos.
**Las cifras de la prueba real las trajo el equipo; Claude no llamó a Bedrock ni las midió.** Aquí solo se registran.

## 1 de diciembre de 2026 · gpt-oss-120b en Amazon Bedrock · perfil P03 (prueba manual, `MODO_IA=bedrock`)

**Resultado de calidad: P03 NO PASA.** Salieron 3 rutas, pero el texto de la IA **inventó información** que no está en el catálogo
ni en lo que dijo el estudiante. Una orientación con datos inventados no cumple la regla 1 de `CLAUDE.md` (no inventar datos).

| Medida | Valor |
|---|---|
| Perfiles que pasan | 0 de 1 evaluado (P03). Los otros 9 perfiles y los casos adversos **no se han probado con IA real** |
| Casos adversos | no probados |
| Peticiones | 7 de chat + 1 de rutas |
| Llamadas al modelo | 10 |
| Tokens | 14 755 de entrada · 2 607 de salida (suma de las 10 llamadas, tomada del registro del servidor) |
| Latencia de las rutas | 8,8 s |
| `codigoError` | `null` (ninguna llamada falló) |
| Herramientas | hubo uso de herramientas (según el registro del equipo) |
| Costo estimado | **US$ 0,0038** por orientación = 14 755 × 0,15/1 000 000 + 2 607 × 0,60/1 000 000 |
| ⚠️ Tarifa | **US$ 0,15 (entrada) y US$ 0,60 (salida) por millón de tokens: NO CONFIRMADA para us-east-1.** El costo es una estimación, no una medición. Falta consultar la [página oficial de precios](https://aws.amazon.com/bedrock/pricing/) y anotar la fecha de consulta |

### Información inventada que salió (lo que hay que corregir)
- «hay becas y modalidades de estudio parcial que pueden ajustarse a tu presupuesto»: becas y modalidades no están en los datos (reglas 1 y 4).
- «suele ser más corto y con costos más bajos, pero requiere estar al día con herramientas digitales»: comparación y datos que no están en el catálogo.
- «Algunos familiares piensan que el arte no da trabajo» y «proyectos reales o freelance»: la preocupación del estudiante se afirmó como un hecho, y "freelance" no está en los datos.
- «gestión de contenidos» como salida de Ciencias de la Comunicación: no es una salida del catálogo para esa carrera.
- Notas A y AD descritas como «excelentes»: calificativo que el estudiante no dijo.

### Qué se cambió en respuesta (rama `noche/r3-r4`) y qué falta
Cambios hechos, **probados solo con un modelo falso** (ver `tests/explicaciones.test.js` y `tests/textos-ruta.test.jsx`):
el "Ojo" ahora lo arma el código; el "porqué", el siguiente paso y las preguntas para casa solo se muestran si pasan una validación de
lista cerrada de palabras y, si no, se usa una plantilla fija sin otra llamada; prompt más estricto.
**Falta repetir P03 con la IA real** para ver (a) que ya no salga lo inventado y (b) **qué tan seguido la validación cae a la plantilla**
(si cae casi siempre, la IA no está aportando y conviene decidir si el "porqué" debe ser plantilla). Hasta entonces, P03 sigue **sin pasar**.

### Fallos conocidos
- P03 con información inventada (arriba).
- Pendiente de revisar cuántas peticiones de chat necesita una conversación (aquí fueron 7 de chat para 1 de rutas: el saludo inicial + 6 respuestas).
