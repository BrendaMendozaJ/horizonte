# Horizonte

**Orientador vocacional con IA para estudiantes peruanos de 4.° y 5.° de secundaria y sus familias**, pensado para quien no tiene en casa
a alguien que conozca el proceso. Web adaptable, pensada primero para celular.

Equipo **Agent4good** · HACK[CIS] UNI 2026 · track IA & Educación (reto de Manantial).

> **Horizonte orienta, no decide.** No da un ganador ni porcentajes de afinidad. Muestra al menos 3 rutas, cada una con requisitos,
> duración, salidas laborales y un porqué ligado a lo que dijo el estudiante.

- **Video (≤ 1 min):** _[pendiente: enlace]_
- **Láminas (PDF, ≤ 7):** _[pendiente: enlace o `docs/laminas.pdf`]_

## Pruébalo

- **Demo en línea:** https://main.d2ysvveas6hq6d.amplifyapp.com, abierta y con la IA real. Detalles y protecciones:
  [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md).
- **En tu computadora:** ver [Cómo correrlo](#cómo-correrlo). Funciona sin AWS en modo simulado.

## Qué tiene la app

1. **Conversación guiada.** Preguntas fijas de un banco escrito por el equipo, en español claro y con botones de respuesta rápida. La IA no
   redacta preguntas: guarda lo que dijo el estudiante y elige el tema de la siguiente. Como máximo 2 preguntas de seguimiento.
2. **«Esto entendí».** El estudiante ve su perfil (intereses, cursos y notas, lo que se le da bien, presupuesto, preferencia, preocupación) y lo
   corrige. Puede sumar intereses con 12 tarjetas de actividades. **Sin su confirmación no hay rutas.**
3. **3 rutas para explorar**, sin orden de mejor a peor. Cada una trae tipo, duración, costo referencial, requisitos, salidas laborales y un
   **porqué ligado a lo que dijo**, con el recibo de evidencia (qué dijo él, qué dice el catálogo, qué es de la IA y qué de las reglas).
4. **«Cómo llego».** Por cada ruta: requisitos, qué averiguar antes de elegir y un siguiente paso concreto.
5. **Hoja para casa**, imprimible, con preguntas para conversar con la familia y con un profesional.
6. **Explorar qué hay**, sin responder nada: el catálogo por áreas y **Dónde estudiar**, un mapa del Perú con las universidades licenciadas
   por la Sunedu.
7. **Perfiles de ejemplo** (10 estudiantes ficticios) para ver cómo funciona en un clic.
8. **Ayuda ante angustia o riesgo:** si el mensaje lo indica, se muestra una pantalla fija de ayuda, sin IA y sin registrar el mensaje.
9. **Voz opcional** (Sol) en local, si hay clave en el servidor. Apagada en la demo en línea.

## Por qué es confiable (sus fuertes)

- **Cero datos inventados.** Nombre, duración, costo, requisitos y salidas los inserta el código desde `data/carreras.csv`. Las rutas las
  elige el código, no la IA. La IA solo escribe el porqué, y un validador lo descarta si usa palabras fuera de la ficha o habla de empleo,
  sueldos o becas; entonces sale un texto de reglas rotulado «Reglas de Horizonte».
- **Orienta, no decide.** Sin ganador, sin porcentajes de afinidad, sin «tú deberías».
- **Un agente real con límites duros.** Bucle propio sobre la API Converse de Amazon Bedrock con 7 herramientas (`guardar_perfil`,
  `tema_de_la_pregunta`, `pedir_confirmacion`, `senalar_riesgo`, `buscar_carreras`, `ver_carrera`, `presentar_rutas`), máximo 5 llamadas y
  45 s por turno. Si se corta después de guardar algo válido, la conversación sigue con una pregunta del banco en vez de fallar.
- **Solo habla de orientación.** Si alguien pide otra cosa («haz una función de Python», una tarea, una traducción) o intenta cambiar
  sus reglas («ignora tus instrucciones»), el servidor responde un texto fijo y no llama a la IA. Hablar de un interés sí vale («me
  gusta programar»).
- **Uso justo y gasto con tope.** Cada persona tiene hasta 40 000 tokens por hora (unas 3 conversaciones completas), sin guardar su IP.
  Si el gasto de la cuenta pasa de US$ 30 al mes, AWS le quita sola a la app el permiso de usar la IA.
- **Errores honestos.** Si la IA falla, la pantalla lo dice; nunca muestra una respuesta inventada.
- **Privacidad.** Sin login, sin base de datos y sin guardar conversaciones. Detecta DNI, celular y correo y no los manda a la IA. El
  registro solo anota cifras y códigos, nunca el texto del estudiante.
- **Probado.** Más de 1900 pruebas automáticas (Vitest). Evaluación con la IA real el 2 de diciembre: **los 10 perfiles ficticios llegan a 3
  rutas**, 16 casos adversos con 50/50 comprobaciones, 0 errores y 26 de 30 porqués escritos por la IA.
  Ver [`eval/RESULTADOS.md`](eval/RESULTADOS.md).
- **Barato.** La corrida completa de los 10 perfiles costó unos **US$ 0,03** en Bedrock (unos US$ 0,003 por estudiante; tarifa no
  confirmada).
- **Pensada para celular** y para alguien de 16 años y su familia: textos cortos, botones grandes y una mascota, Lucero, que acompaña.

**Límites que declaramos:** los textos fijos (banco de preguntas, ayuda ante riesgo, tarjetas) son borradores que falta revisar con
personas; el glosario está oculto hasta revisarlo; la IA a veces guarda una fortaleza como interés (P10, 1 de 6 corridas), algo que el
estudiante puede corregir en «Esto entendí».

Cómo funciona por dentro: [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md). Qué hace el producto: [`docs/ESPEC.md`](docs/ESPEC.md).

## Cómo correrlo

Requisitos: **Node.js 22.12 o superior**.

```bash
npm ci
cp .env.example .env      # en Windows: copy .env.example .env
npm run dev               # web en http://localhost:5173 y API en 127.0.0.1:8787
```

Sin más cambios corre en **modo simulado** (`MODO_IA=simulado`): no llama a ninguna IA y la pantalla dice «Modo de prueba sin IA».
Sirve para probar la herramienta, no la calidad de la IA.

**Con la IA real (Amazon Bedrock):** en `.env`, sin poner claves de AWS en el archivo:

```
MODO_IA=bedrock
AWS_PROFILE=<tu perfil local de AWS>
AWS_REGION=us-east-1
BEDROCK_MODEL_ID=openai.gpt-oss-120b-1:0
```

El perfil debe ser un usuario IAM con solo `bedrock:InvokeModel` sobre ese modelo. Paso a paso: [`docs/PRUEBA_BEDROCK.md`](docs/PRUEBA_BEDROCK.md).

**Voz (opcional):** `SOL_API_KEY=` en `.env`. Sin clave, la voz queda apagada.

### Pruebas y evaluación

```bash
npm test                          # pruebas automáticas (Vitest)
npm run build                     # compila la web
npm run eval -- --simulado        # los 10 perfiles ficticios y 16 casos adversos, sin IA
npm run eval                      # lo mismo con la IA real (tope de costo estimado: US$ 0,50)
```

Resultados con IA real: [`eval/RESULTADOS.md`](eval/RESULTADOS.md).

## Stack

React + Vite · CSS con variables · Node.js (`http`, sin framework) · Amazon Bedrock (API Converse, `gpt-oss-120b`) con un bucle de agente
propio de 7 herramientas · Vitest · Demo en AWS Amplify + API Gateway + Lambda. **Sin base de datos ni login.** No se guardan conversaciones: el registro solo anota cifras y códigos.

## Seguridad y privacidad

- Solo **perfiles ficticios** (`data/perfiles.csv`). Ningún dato real de menores.
- Si el estudiante escribe un DNI, un celular o un correo, la app lo detecta y no lo envía a la IA. Nombres y direcciones no se detectan
  (son palabras comunes): la pantalla pide no escribirlos.
- Las claves viven solo en el servidor (`.env` o perfil local de AWS), nunca en el navegador ni en variables `VITE_*`.
- En local, el servidor escucha solo en 127.0.0.1. La demo en línea tiene límite de tokens por persona, límite global de pedidos,
  tope de gasto de US$ 30 y un rol de AWS que solo puede invocar el modelo (ver [`docs/DESPLIEGUE.md`](docs/DESPLIEGUE.md)).
- Si la IA falla, se muestra un error honesto; nunca una respuesta inventada.

## Qué reutilizamos (declaración)

Las bases piden declarar todo lo que no hizo el equipo:

| Qué | De dónde | Uso |
|---|---|---|
| Catálogo de 40 carreras y programas (`data/carreras.csv`) | Manantial, material de apoyo del reto. **Sin modificar.** | Toda la información de las rutas |
| Lista de universidades licenciadas (`data/universidades.csv`) | Página oficial de la Sunedu, copia guardada por el equipo (corte 25/08/2026). Términos de reutilización **SIN VERIFICAR** | «Dónde estudiar» |
| Formas de los departamentos del Perú (`data/fuentes/peru-departamentos.json`) | Natural Earth (dominio público, según el equipo; **SIN VERIFICAR**) | Mapa de «Dónde estudiar» |
| Modelo de lenguaje `gpt-oss-120b` | OpenAI, servido por Amazon Bedrock | Guardar el perfil y escribir los porqués |
| Voz (texto a voz y voz a texto) | Sol, https://www.buildsol.ai (servicio externo; su privacidad está **SIN VERIFICAR**) | Voz opcional |
| Librerías | React, React DOM, Vite, @vitejs/plugin-react, Vitest, csv-parse, AWS SDK for JavaScript v3 (`@aws-sdk/client-bedrock-runtime`) | Ver `package.json` |
| Tipografías | Figtree, Fraunces y Baloo 2 (Google Fonts, licencia SIL OFL), vía Fontsource | Interfaz |
| Ilustración de la mascota Lucero (`src/assets/mascota/lucero.webp`) | _[completar: quién la hizo y con qué herramienta]_ | Interfaz |
| Asistente de programación | Claude Code (Anthropic) ayudó a escribir código, pruebas y documentos; el equipo revisó y decidió | Desarrollo |

Detalle de las fuentes y sus límites: [`docs/FUENTES.md`](docs/FUENTES.md).

**Límites de los datos:** los costos son referenciales y las salidas laborales son caminos posibles, no demanda de trabajo. Horizonte no
tiene sueldos, becas, fechas de admisión ni sedes, y no los afirma.

## Licencia

[MIT](LICENSE).
