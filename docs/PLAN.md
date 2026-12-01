# Plan (horas de Lima). Una rebanada no está lista hasta cumplir su "Terminado".

| # | Cuándo (meta) | Rebanada | Terminado cuando |
|---|---|---|---|
| R0 | Mar, mañana (1.5 h) | Repo **privado** nuevo con el kit, esqueleto de backend, **prueba de acceso a Bedrock** (esta parte la hace el equipo despierto) | `npm run dev` abre; `npm test` corre; un script recibe respuesta del modelo (o se sabe exactamente por qué no) |
| R1 | Mar, mañana (2 h) | Leer CSV, coincidencias, presupuesto, validación. Sin IA | Pruebas pasan: 40 carreras, 49 etiquetas, bordes de presupuesto, P10 no recibe rutas "con evidencia" |
| R2 | Mar, antes de 4 p. m. (3 h) | Flujo vertical en modo simulado: chat → confirmar → 3 tarjetas | Se recorre en el navegador y dice "Modo de prueba sin IA" |
| R3 | Mar, antes de 8 p. m. (3 h) | Agente real con Converse y herramientas | **Hito:** P03 llega a 3 rutas con IA real |
| R4 | Mar noche (3 h) | Recibo de evidencia, "Cómo llego", glosario revisado, hoja para casa | Criterios 2, 3 y 6 de ESPEC |
| R5 | Mié, temprano (3 h) | 10 perfiles, casos adversos, costo medido, prueba con 3–5 adultos, arreglos | `eval/RESULTADOS.md` con números reales |
| — | **Mié 9:00 a. m.** | **Congelar funciones.** Desde aquí solo errores | |
| R6 | Mié 9:00–1:00 p. m. | README, video (≤1 min), láminas (≤7). Revisar secretos y **hacer público el repo (MIT)**. Despliegue solo si todo lo demás está listo | Otra persona clona el repo sin permisos especiales y lo corre siguiendo el README |
| — | **Mié 2:00 p. m.** | **Subir la entrega** (quedan 2 h de colchón) | Entrega confirmada en "Mi equipo" |

**Madrugada del martes (opcional):** Claude trabaja solo en R0 sin AWS, R1 y R2, según `docs/NOCHE.md`.
Al despertar, el equipo revisa antes de unir nada a `main`.

## Pasar el repo a público (mié, antes de las 12:00)
La entrega pide repositorio open source con licencia MIT. Antes de cambiar la visibilidad:
1. Buscar secretos en los archivos **y en todo el historial** de todas las ramas.
2. Borrar ramas remotas que no deban verse.
3. Revisar que no haya datos personales ni material ajeno (por ejemplo, imágenes de referencia).
4. Completar los nombres en `LICENSE`.
5. Cambiar a público en GitHub y abrir el enlace en una ventana privada para comprobarlo.
Si alguna vez se subió una clave: **revocarla primero**; borrar el archivo no la quita del historial.

Planifiquen turnos de sueño. Si se atrasan, ajusten así:
1. Quitar despliegue y Guardrails (y decirlo con honestidad).
2. Reducir "Cómo llego" a requisitos + qué averiguar.
3. **No recortar:** flujo completo, datos fieles al CSV, hoja para casa y pruebas de perfiles.

Si a las 11:00 a. m. del martes no hay acceso a Bedrock: avanzar con el modo simulado, resolver acceso o
cuota en paralelo y consultar al equipo antes de cambiar de proveedor.

## Reparto
Primero, juntos: R0 y los contratos de `ARQUITECTURA.md`.
| Rol | Hace | Carpetas |
|---|---|---|
| A. Agente y backend | R1, R3, costo | `backend/`, `tests/` |
| B. Interfaz | R2, R4 | `src/` |
| C. Calidad y entrega | Glosario, pruebas, adultos, README, video, láminas | `eval/`, `docs/` |
Con 2 personas, C se reparte. Cada quien en su rama y su carpeta; unir seguido, en cambios pequeños.
