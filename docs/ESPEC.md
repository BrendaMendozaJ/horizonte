# Especificación del producto: Horizonte

## Frase
"Para cuando quieres seguir una carrera y en tu casa nadie ha recorrido ese camino."

Es una **hipótesis de enfoque**, no un hecho comprobado. No afirmar en la app, láminas ni video
cuántos estudiantes están en esa situación sin una fuente verificada. El producto sirve a cualquier
estudiante: no pregunta ni exige ser primera generación.

## Flujo (4 pasos, una sola web, pensada primero para celular)

### 1. Cuéntame de ti (chat)
- Aviso al inicio: es una IA, puede equivocarse, no decide por ti, no escribas tu nombre, DNI,
  colegio, teléfono ni dirección.
- Una pregunta a la vez, corta. Meta: 4 a 7 preguntas. Se puede responder escribiendo o con sugerencias.
- Recoge: intereses, cursos en los que le va bien (notas opcionales AD/A/B/C), fortalezas,
  presupuesto mensual aproximado (opcional), preferencia y preocupación.
- Si la respuesta es vaga ("me gustan varias cosas"), pregunta por actividades concretas antes de recomendar.
- Botón "Usar un perfil de ejemplo" con P01–P10 (marcados como ficticios) para la demo y las pruebas.

### Puerta de confirmación (la controla el código)
- Muestra "Esto entendí" con etiquetas editables. Sin confirmar no hay rutas.

### 2. Tus rutas para explorar (mínimo 3)
Cada tarjeta es un **recibo de evidencia**; cada bloque muestra de dónde sale:
| Bloque | Origen |
|---|---|
| Tú dijiste | Perfil confirmado (código) |
| Tus notas relacionadas | Perfil + cursos del catálogo (código) |
| Del catálogo: tipo, duración, requisitos, salidas, costo referencial | CSV (código) |
| Por qué explorarla | IA, con etiqueta "Interpretación de la IA" |
| Ojo | IA y reglas: presupuesto, preferencia, evidencia débil |
- Sin porcentajes, estrellas ni posiciones "1, 2, 3".
- Evidencia débil: etiqueta "Para explorar: todavía sabemos poco".
- Costo: "referencial, no es tarifa oficial". Estado: **entra** (máximo ≤ presupuesto),
  **algunas opciones** (mínimo ≤ presupuesto < máximo) o **supera** (mínimo > presupuesto).
  Sin presupuesto: no mostrar estado. El presupuesto nunca oculta una ruta.
- Mínimo 0: "Desde S/ 0 al mes en el catálogo. No significa que estudiar sea gratis (hay otros gastos, como admisión, materiales y traslado) ni que el ingreso esté asegurado." El CSV no dice que sea oferta pública: no se afirma.
- Preferencia (por ejemplo "universidad"): pesa en la selección; si se muestra una alternativa que no
  la cumple, se explica por qué.
- La preocupación cambia lo que se explica, no la afinidad.
- Botón "Ninguna me convence": volver al chat y ajustar.

### 3. Cómo llego (por ruta) ⭐
- **Qué necesitas:** requisitos del CSV.
- **Qué te falta averiguar:** lista fija escrita por el equipo, sin inventar respuestas:
  ¿hay una institución que la ofrezca donde puedo estudiar? · ¿cuándo y cómo es la admisión? ·
  ¿qué otros gastos hay además de la pensión? · ¿hay becas a las que pueda postular? (ver fuentes oficiales) ·
  ¿cuál es el horario?
- **Tu siguiente paso esta semana:** una acción pequeña, etiquetada "Sugerencia de la IA".
  Nunca contactar a desconocidos; pedir ayuda a un docente o familiar.
- **Palabras que quizá nadie te explicó:** glosario escrito y **revisado por una persona del equipo**
  (carrera universitaria, programa técnico, pensión, examen de admisión, evaluación, beca, malla curricular).
  El modelo no genera definiciones. Un término sin revisar no se publica.

### 4. Para conversar en casa ⭐
Una hoja imprimible (`window.print()`, sin guardar nada), en lenguaje sencillo:
- Lo que el estudiante dijo que le interesa y le preocupa.
- Las 3 rutas: qué es, cuánto dura, costo referencial y qué falta averiguar.
- 3 preguntas para conversar en casa.
- 3 preguntas para alguien que estudie o trabaje en eso (buscado con ayuda de un docente o la familia).
- Espacio en blanco "Lo que piensa mi familia".
- Frase visible: "Es una guía para conversar, no una decisión."

## Fuera de alcance
Login, base de datos, científicos o testimonios, dashboard, cómics o generación de imágenes, voz,
test RIASEC, swipe, multiagente en el producto, scraping, datos de mercado no verificados, otras carreras
fuera del CSV.

## Criterios de aceptación
- [ ] Un perfil nuevo llega de cero a 3 rutas en el navegador, con IA real.
- [ ] Cada dato de las tarjetas coincide con el CSV (prueba automática).
- [ ] No hay rutas antes de confirmar el perfil.
- [ ] Si falla la IA, hay un mensaje honesto y se puede reintentar.
- [ ] Se usa bien en un celular (360 px de ancho) y con teclado.
- [ ] La hoja para casa se imprime de forma legible.
