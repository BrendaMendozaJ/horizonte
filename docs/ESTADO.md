# Estado (actualizar al cerrar cada rebanada)

**Rebanada actual:** R0 (falta la prueba de Bedrock). R1 y R2 hechas en la rama `noche/r1-r2`, sin unir a `main` y a la espera de revisión del equipo. Ver `docs/INFORME_NOCHE.md`.

## Hecho
- Kit de planificación e identidad Horizonte.
- Base React + Vite con portada "En construcción", dependencias fijadas en `package-lock.json`
  y 2 pruebas sobre los CSV.
- R0 sin AWS: backend local (`/api/salud`) y `npm run dev` que abre API y web.
- R1: catálogo, coincidencias, presupuesto y validación, sin IA.
- R2: chat → "Esto entendí" → 3 tarjetas en modo simulado ("Modo de prueba sin IA").

## Funciona y está comprobado
- `npm ci`, `npm test` (14 archivos, 157 pruebas) y `npm run build`: comprobados en la Mac con Node 22.22.2 en `noche/r1-r2`. Repetir en cada equipo.
- `npm run dev` abre API (127.0.0.1:8787) y web (127.0.0.1:5173); el flujo completo se probó contra la API.
- **No comprobado:** nadie ha visto la pantalla en un navegador (360 px, teclado, foco, contraste). Es lo primero que falta para cerrar R2.

## Pendiente o bloqueado
- Confirmar acceso a Bedrock y tipo de crédito de AWS, y hacer la prueba de acceso (resto de R0).
- Revisar `noche/r1-r2` y recorrer R2 en el navegador antes de unir a `main`.
- Aprobar el campo `cumplePreferencia` en la Ruta y la interfaz del modelo (decisiones 3 y 4 del informe).
- Detector de datos personales (nombre, DNI, teléfono): no existe todavía.
- Revisar el glosario (persona responsable: ___).
- Verificar disponibilidad del nombre "Horizonte".

## Decisiones
| Fecha | Decisión | Motivo |
|---|---|---|
| Mar 1 dic | Nombre: Horizonte | Va con la idea de ver lo que hay por delante |
| Mar 1 dic | Web adaptable, no app de tienda | El track admite web; se abre desde cualquier celular sin instalar |
| Mar 1 dic | Repo privado hasta antes de entregar | Trabajar sin exponerlo; la entrega exige open source MIT |
| Mar 1 dic | Claude Code en la nube y pruebas en el navegador | La Mac no admite Claude Code local |
| Mar 1 dic | Claude Code para construir | El equipo confirmó que está permitido; se declara en el README |
| Mié 2 dic (madrugada) | Rutas sin interés exacto no se proponen; se pregunta más | Es el caso P10; evita rutas sin evidencia |
| Mié 2 dic (madrugada) | Interfaz del modelo por tareas (`conversar`, `presentarRutas`) | Simulado y Bedrock se pueden cambiar sin tocar la API; por confirmar |

## Uso de agentes (para la rúbrica y el README)
| Qué se hizo | Herramienta o subagente | Qué revisó el equipo |
|---|---|---|
| Planificación, kit inicial y base del proyecto | Claude | ___ |
| R0 sin AWS, R1 y R2 (trabajo nocturno, rama `noche/r1-r2`) | Claude Code en la Mac, sin supervisión | ___ (pendiente de revisar) |
