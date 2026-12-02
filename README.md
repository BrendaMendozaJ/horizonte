# Horizonte

**Orientador vocacional con IA para estudiantes peruanos de 4.° y 5.° de secundaria y sus familias**, pensado para quien no tiene en casa
a alguien que conozca el proceso. Web adaptable, pensada primero para celular.

Equipo **Agent4good** · HACK[CIS] UNI 2026 · track IA & Educación (reto de Manantial).

> **Horizonte orienta, no decide.** No da un ganador ni porcentajes de afinidad. Muestra al menos 3 rutas, cada una con requisitos,
> duración, salidas laborales y un porqué ligado a lo que dijo el estudiante.

- **Video (≤ 1 min):** _[pendiente: enlace]_
- **Láminas (PDF, ≤ 7):** _[pendiente: enlace o `docs/laminas.pdf`]_

## Qué hace

1. **Conversa** con preguntas fijas (un banco escrito por el equipo). La IA no redacta preguntas: solo guarda lo que el estudiante dijo y
   propone el tema de la siguiente.
2. **«Esto entendí»:** el estudiante revisa y corrige su perfil. Sin su confirmación no hay rutas.
3. **3 rutas**, elegidas por el código (no por la IA) a partir de `data/carreras.csv`. Nombre, tipo, duración, costo, requisitos y salidas
   los inserta el código; la IA solo escribe el porqué, y un validador lo descarta si usa palabras fuera de la ficha o habla de empleo, becas
   o sueldos (entonces sale un texto de reglas, rotulado «Reglas de Horizonte»).
4. **Hoja para casa**, para conversar con la familia.
5. **Explorar qué hay:** el catálogo por áreas y **Dónde estudiar**, un mapa con las universidades licenciadas por la Sunedu, sin IA y sin
   datos del estudiante.
6. **Voz opcional** (Sol), si hay clave en el servidor.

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
propio de 7 herramientas · Vitest. **Sin base de datos ni login.** No se guardan conversaciones: el registro solo anota cifras y códigos.

## Seguridad y privacidad

- Solo **perfiles ficticios** (`data/perfiles.csv`). Ningún dato real de menores.
- Si el estudiante escribe un DNI, un celular o un correo, la app lo detecta y no lo envía a la IA. Nombres y direcciones no se detectan
  (son palabras comunes): la pantalla pide no escribirlos.
- Las claves viven solo en el servidor (`.env` o perfil local de AWS), nunca en el navegador ni en variables `VITE_*`.
- El servidor escucha solo en 127.0.0.1. No hay despliegue público.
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
