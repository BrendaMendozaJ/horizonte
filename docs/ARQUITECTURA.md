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
backend/  server.js · agente/ (bucle, prompt, herramientas) · dominio/ (catalogo, coincidencias, validacion) · modelo/ (bedrock.js, simulado.js)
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
//   -> { tipo:'pregunta'|'confirmar', texto, sugerencias?: string[], perfil }
// POST /api/rutas  { perfil }   // exige perfil.confirmado === true
//   -> { tipo:'rutas', rutas: Ruta[] }  o  { tipo:'pregunta', texto, perfil }  si falta evidencia
// Error -> { tipo:'error', mensaje }   (sin detalles internos)

// Ruta
{ id,
  catalogo: { nombre, tipo, area, duracionAnios, costoMin, costoMax, requisitos[], salidas[] }, // CÓDIGO
  evidencia: { interesesCoinciden[], cursosRelacionados:[{curso,nota|null}], nivel:'con evidencia'|'para explorar' }, // CÓDIGO
  presupuesto: 'entra'|'algunas opciones'|'supera'|null, // CÓDIGO
  cumplePreferencia: true|false|null,                    // CÓDIGO: null si no dijo un tipo (universidad o técnico) con claridad
  porque, ojo, siguientePaso,                            // IA
  preguntasParaCasa: string[] }                          // IA
```

## Agente (uno solo)
Modelo con herramientas, en un bucle manual sobre **Converse** (`@aws-sdk/client-bedrock-runtime`).

| Herramienta | Qué hace | Control en el código |
|---|---|---|
| `guardar_perfil` | Traduce texto libre a las etiquetas cerradas | Rechaza etiquetas fuera de la lista; nunca marca `confirmado` |
| `pedir_confirmacion` | Propone mostrar "Esto entendí" | Solo si hay evidencia mínima |
| `buscar_carreras` | Devuelve candidatas con evidencia | Solo con perfil confirmado |
| `ver_carrera` | Ficha por ID | Solo IDs del catálogo |
| `presentar_rutas` | Entrega 3 o más IDs con sus textos | IDs entre las candidatas, sin repetir; el código añade los hechos |

**Por qué hace falta un agente:** decide qué preguntar según lo que falta, interpreta respuestas libres,
pide más información si la evidencia es débil y consulta el catálogo antes de explicar.
Lo que no necesita juicio (datos, filtros, presupuesto, validación) es código.

### Bucle y límites
- Máximo 5 llamadas al modelo por solicitud y `maxTokens` definido.
- No depender de tool choice forzado ni de salidas estructuradas: **validar** y reintentar **una** vez
  indicando el error. Si vuelve a fallar, error honesto.
- Máximo 1000 caracteres por mensaje y 20 mensajes de historial.
- El historial llega del navegador: tratarlo como no confiable. El servidor acepta solo texto de
  `estudiante` y `asistente`; nunca roles de sistema ni resultados de herramientas.
- El prompt de sistema vive en el servidor.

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
- [ ] Validar entradas (tamaño, tipo) en el servidor.
- [ ] La salida del modelo se muestra como texto plano (sin `dangerouslySetInnerHTML`).
- [ ] Casos de inyección de instrucciones en las pruebas.
- [ ] IAM: solo invocar el modelo elegido (y aplicar el guardrail si se usa).
- [ ] CORS restringido y backend escuchando en `127.0.0.1` en local.
- [ ] Sin conversaciones ni datos personales en logs; sin `localStorage` del chat.
- [ ] Alertas de presupuesto en AWS (avisan, **no** cortan el gasto). Tope interno: US$25.
