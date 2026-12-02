# Estado (actualizar al cerrar cada rebanada)

**Rebanada actual:** R3 escrita y probada solo con un cliente Converse **falso**: **NO está terminada** hasta probarla con Bedrock real
(`docs/PRUEBA_BEDROCK.md`). R0 sin AWS, R1, R2 y R4 hechas en la rama `noche/r3-r4` (sobre `noche/r1-r2`), sin unir a `main` y a la espera de
revisión del equipo. R5 no empezó. Ver `docs/INFORME_NOCHE.md` y `docs/INFORME_NOCHE_2.md`.

**Tercera prueba real de P03 (1 dic, tras `d211b30` y `5c3b5c6`):** 3 rutas, sin datos inventados a la vista, 2 porqués IA y 1 reglas; falta la revisión humana de comprensión (ver `eval/RESULTADOS.md`).

**Pruebas reales de P03 (1 dic, gpt-oss-120b):** la primera **no pasó calidad** (el texto de la IA inventó datos); en la segunda, tras los primeros cambios, no se vieron datos
inventados pero el porqué salió repetido y rotulado como IA (era la frase modelo del prompt copiada). Se corrigió en código (el modelo solo escribe el porqué; lo demás lo arma el código;
saludo fijo; "Antes de elegir, averigua" una sola vez; glosario oculto) **y está probado solo con modelos falsos: falta repetir P03 con IA real.** Ver `eval/RESULTADOS.md`.

## Hecho
- `npm run eval`: evaluación de los 10 perfiles, los casos adversos y el caso «todo vacío» con el mismo backend. **Sí se ha corrido con IA real** (gpt-oss-120b en Bedrock): 8 corridas guardadas del 1 y 2 de dic (carpeta `eval/salidas`, que no se sube a git),
  pero solo sobre **P03, P08, P09 y P10**: nunca los 10 perfiles completos, ni los casos adversos, ni el cambio de género, ni el caso «todo vacío». Costo estimado por corrida: menos de US$ 0,02 (tarifa no confirmada). El modo simulado corre todo y solo prueba el cableado. Ver `docs/PRUEBAS.md`.
- «Esto entendí» sin callejón sin salida (texto fijo, 12 tarjetas de actividades tocables + «Ver todas las etiquetas», botón «Ver ideas para explorar»); con el perfil vacío o solo con texto libre (sin etiquetas, cursos AD/A ni fortalezas), 3 ideas de 3 áreas distintas (determinista) con texto fijo y porqué del código; no se repite la pregunta de intereses; línea de intereses libres sin cobertura en «Antes de elegir»; porqués «para explorar» iguales se diferencian con área y duración; las etiquetas de interés deben estar ancladas en lo que dijo la persona. Todo probado con modelos falsos y simulado, **no con IA real**. Ver `docs/ARQUITECTURA.md`.
- Tope de 2 preguntas de seguimiento garantizado por el código; textos del porqué, hoja y presupuesto corregidos tras la tercera prueba de P03.
- Respuesta fija ante angustia o riesgo: detector (`dominio/riesgo.js`) en servidor y navegador, señal estructurada del modelo (`senalar_riesgo`), pantalla de ayuda sin IA y sin registrar el mensaje. Texto sin revisar.
- Kit de planificación e identidad Horizonte.
- Base React + Vite con portada "En construcción", dependencias fijadas en `package-lock.json`
  y 2 pruebas sobre los CSV.
- R0 sin AWS: backend local (`/api/salud`) y `npm run dev` que abre API y web.
- R1: catálogo, coincidencias, presupuesto y validación, sin IA.
- R2: chat → "Esto entendí" → 3 tarjetas en modo simulado ("Modo de prueba sin IA").
- Datos personales: detector de DNI, celular y correo en navegador y servidor (con límites declarados en ARQUITECTURA).
- R3 (preparación): agente con bucle manual de herramientas sobre Converse en `backend/agente/`; `bedrock.js` solo llama al modelo;
  `scripts/probar-bedrock.mjs` y `docs/PRUEBA_BEDROCK.md` (sin ejecutar).
- R4: recibo de evidencia, "Cómo llego" por ruta, hoja imprimible para casa y glosario en **borrador sin revisar** (no se muestra).
- Revisión con 3 subagentes (seguridad, reto, experiencia) y correcciones de lo confirmado (ver INFORME_NOCHE_2).

## Funciona y está comprobado
- Textos de las rutas con un modelo falso que devuelve lo que inventó la IA real: no llegan a la pantalla (`tests/explicaciones.test.js`, `tests/textos-ruta.test.jsx`).
- Controlador: una petición a la vez y respuestas tardías descartadas (`tests/controlador.test.js`).
- `npm ci`, `npm test` (**50 archivos, 1515 pruebas el 2 de dic**; al empezar eran 22 archivos y 333 pruebas) y `npm run build`: comprobados en la Mac con Node 22.22.2 en `noche/r3-r4`. Repetir en cada equipo.
- `npm run dev` abre API (127.0.0.1:8787) y web (127.0.0.1:5173) en modo simulado; el flujo completo se probó contra la API y el servidor HTTP.
- El agente (bucle, herramientas, límites, errores, salidas inválidas) se probó **solo con un cliente Converse falso**.
- **No comprobado:** las pantallas nuevas (fichas, botón «Ver ideas para explorar», 3 ideas sin datos) en un navegador a 360 px; el caso «todo vacío» con IA real; que los cambios de P03 funcionen con la IA real (cuánto cae a plantilla, si el texto sigue siendo útil); Bedrock real con una conversación nueva (R3); la pantalla en un navegador (360 px, teclado, foco, contraste, impresión); revisión humana de textos.

## Pendiente o bloqueado
- **Revisar la frase de la preocupación** (`backend/dominio/explicaciones.js`, `avisosAntesDeElegir`): "Es válido sentirlo. Horizonte no puede resolverlo por ti, pero la hoja para casa te ayuda a conversarlo con tu familia." Propuesta de Claude, sin revisar.
- **Revisar el texto "Está bien no saber todavía…"** (`src/textos.js`, `TEXTO_SIN_COINCIDENCIAS`): propuesta de Claude, sin revisar.
- **Revisar los textos nuevos de «Esto entendí» vacío y de las rutas sin datos** (propuestas de Claude, sin revisar): `TEXTO_CONFIRMAR_VACIO` («Está bien no saber todavía. Toca lo que te suene interesante…»), `BOTON_IDEAS` («Ver ideas para explorar»), las 12 tarjetas de actividades (`data/tarjetas.json`, textos y etiquetas), `TEXTO_SIN_DATOS` («Como todavía sé poco de ti…»), el porqué «Es una idea para que veas cómo es el área de X.», la línea «Dijiste que te interesan «…». Horizonte todavía no tiene rutas ligadas a eso…», `TEXTO_ESPERA_RUTAS`, `ETIQUETA_ENCAJA` («Encaja con lo que dijiste»), la lista de 10 sinónimos de `backend/dominio/anclaje.js` y la lista de palabras sin contenido de `backend/dominio/banco.js` (qué cuenta como respuesta de intereses).
- **Revisar el banco de preguntas** (`backend/dominio/banco.js`, 8 textos y sus botones): borrador de Claude, sin revisar. Ya no hay preguntas escritas por el modelo.
- **El modo simulado solo prueba el cableado de la herramienta, no la calidad de la IA.** Sus rutas y textos no valen como resultados del modelo (ver `docs/PRUEBAS.md`).
- **Selección de rutas por el código** (nueva, probada solo con modelos falsos y en simulado): ver ARQUITECTURA. Falta repetir P03 con IA real (`npm run eval -- --solo P03`): debe salir C26, C25, C39 y el siguiente paso distinto en cada ruta. Pendiente de decidir: aplicar "las que superan, al final" también a las rutas "para explorar" (P04 muestra 2 que superan).
- **Decisiones del equipo tras la corrida real de P03 (20:27) — solo investigadas, NO cambiadas:**
  1. *Preguntas con el perfil ya completo:* la pregunta de seguimiento no es una regla del código sino del modelo, empujado por el prompt ("entre 4 y 7 preguntas", "qué prefiere") y por `docs/ESPEC.md` ("Meta: 4 a 7 preguntas").
     Propuesta: que el código calcule qué falta y el modelo pregunte solo por eso (obligatorio = al menos 1 interés); si no falta nada, confirmar de inmediato.
  2. *Tipos de estudio e instituciones:* el prompt no prohíbe nombrar "universidad de artes, escuela de diseño". Propuesta: solo "carrera universitaria" o "programa técnico", sin instituciones; con un filtro en el código para las preguntas.
  3. *Qué ruta aparece:* el código arma los candidatos y el modelo elige 3 (con temperatura 0,3, sin semilla); los empates se rompen por ID, sin mirar el presupuesto. Propuesta: usar el presupuesto solo como desempate.
- **Correr los 10 perfiles, los casos adversos y el caso «todo vacío» con IA real** (`npm run eval`, comando en `docs/PRUEBAS.md`) y leer `eval/salidas/…/lectura.md`: hasta hoy solo se corrieron P03, P08, P09 y P10. Hasta completar la revisión humana, ningún perfil está aprobado.
- **Repetir P03 con IA real** tras el segundo ajuste y medir, en el registro, `porque_origen` (cuántos `ia` y cuántos `plantilla`, con qué código). Decidir: ¿el "porqué" siempre plantilla?
- **Actualizar `docs/ESPEC.md`** (no lo toqué): hoy dice que el "Ojo" es "IA y reglas" y que el siguiente paso va "etiquetado Sugerencia de la IA"; ahora el "Ojo", "Antes de elegir, averigua", el siguiente paso y las preguntas de casa son del código, y el porqué puede ser plantilla.
- **Glosario: revisar las 7 definiciones** (`backend/dominio/glosario.js`). Mientras ninguna esté revisada, la sección "Palabras que quizá nadie te explicó" **no se muestra**.
- Confirmar la tarifa de gpt-oss-120b en us-east-1 (el costo US$ 0,0038 de P03 es estimado con una tarifa no confirmada).
- **Ejecutar la prueba de Bedrock** (`docs/PRUEBA_BEDROCK.md`) y cerrar R3 con P03 y una conversación nueva con IA real. Confirmar el tipo de crédito de AWS.
- Revisar `noche/r3-r4`, abrirla en el navegador (celular 360 px, teclado, imprimir la hoja) y recién entonces unir a `main`.
- **Revisar y publicar el glosario** (persona responsable: ___): hoy los 7 términos están `revisado: false`. Al publicarlos hay que actualizar `tests/glosario.test.js`.
- Revisar con una persona los textos fijos de `src/textos.js` ("qué falta averiguar", preguntas para casa y para un profesional) y **el texto de ayuda ante riesgo** (`TEXTO_AYUDA_RIESGO`: ya se muestra, pero NO está marcado como revisado; PRUEBAS lo exige revisado). **Confirmar el 113 y la "opción 5"** llamando o en gob.pe.
- Probar con IA real si el modelo llama a `senalar_riesgo` con frases indirectas (casos adversos de R5).
- R5: 10 perfiles y casos adversos con IA real, costo medido, prueba con adultos. R6: README, LICENSE con nombres, láminas, video.
- Verificar disponibilidad del nombre "Horizonte".

## Decisiones
| Fecha | Decisión | Motivo |
|---|---|---|
| Mar 1 dic | Nombre: Horizonte | Va con la idea de ver lo que hay por delante |
| Mar 1 dic | Web adaptable, no app de tienda | El track admite web; se abre desde cualquier celular sin instalar |
| Mar 1 dic | Repo privado hasta antes de entregar | Trabajar sin exponerlo; la entrega exige open source MIT |
| Mar 1 dic | Claude Code en la nube y pruebas en el navegador | Se creía que la Mac no admitía Claude Code local. **Corregido (2 dic):** la extensión de Claude Code sí funcionó en esta Mac (Node 22.22.2) y se usó en los dos turnos nocturnos |
| Mar 1 dic | Claude Code para construir | El equipo confirmó que está permitido; se declara en el README |
| Mié 2 dic (madrugada) | Rutas sin interés exacto no se proponen; se pregunta más | Es el caso P10; evita rutas sin evidencia |
| Mié 2 dic (madrugada) | Interfaz del modelo por tareas (`conversar`, `presentarRutas`); el bucle del agente va en `backend/agente/` y `bedrock.js` solo llama al modelo | Aprobado por el equipo |
| Mié 2 dic | Se mantienen 3 rutas; `cumplePreferencia` entra al contrato; "corta" sola no significa programa técnico | Aprobado por el equipo |
| Mar 1 dic (tras P03 real) | El código arma "Ojo", "Antes de elegir, averigua", siguiente paso y preguntas de casa; el modelo solo escribe el "porqué" (validado, o plantilla sin otra llamada); "Interpretación de la IA" solo si lo escribió el modelo; saludo inicial fijo; glosario oculto mientras no se revise | La IA inventó datos en el primer P03 y repitió la frase modelo del prompt en el segundo; el prompt solo no basta (regla 1) |
| Mié 2 dic | Glosario en borrador: la app no muestra términos sin revisión humana | Regla de ESPEC; el equipo debe revisarlo |

## Uso de agentes (para la rúbrica y el README)
| Qué se hizo | Herramienta o subagente | Qué revisó el equipo |
|---|---|---|
| Planificación, kit inicial y base del proyecto | Claude | ___ |
| R0 sin AWS, R1 y R2 (trabajo nocturno, rama `noche/r1-r2`) | Claude Code en la Mac, sin supervisión | ___ (pendiente de revisar) |
| Datos personales, R3 (preparación), R4 y correcciones (rama `noche/r3-r4`) | Claude Code en la Mac, sin supervisión | ___ (pendiente de revisar) |
| Revisión de seguridad, del reto y de experiencia | Subagentes `revisor-seguridad`, `revisor-reto` y `revisor-experiencia` (solo leen) | ___ (cada hallazgo fue comprobado en el código antes de corregir; ver INFORME_NOCHE_2) |
