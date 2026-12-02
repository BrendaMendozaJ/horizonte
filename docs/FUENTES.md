# Fuentes de datos de Horizonte

Documento de **trabajo del equipo**, redactado el 1 de diciembre de 2026. Es solo documentación: no cambia la app.
Regla de este documento: **todo lo que no esté confirmado dice «SIN VERIFICAR»**. Si no hay una dirección web verificada, dice «[URL por verificar]»; no se inventan enlaces.
Quien redactó este texto (Claude) **no abrió ninguna de estas fuentes**: lo que sigue viene de la investigación del equipo y de lo que el equipo pidió escribir. Ver al final «Qué no se pudo verificar».

## 1. Qué datos usa Horizonte hoy

Horizonte usa **el catálogo que entrega el reto**: el CSV de 40 carreras y programas técnicos que Manantial (sponsor del track IA & Educación) compartió como material de apoyo. Está en `data/carreras.csv`, **sin modificar**. **No lo hizo el equipo.**

- 40 rutas (carreras universitarias y programas técnicos) y 49 etiquetas de interés.
- Para cada ruta: nombre, tipo, área, duración en años, **costo mensual referencial** (mínimo y máximo), requisitos, cursos relacionados, intereses afines y **salidas laborales referenciales**.
- **No son datos oficiales ni una tarifa.** Los costos son referenciales y **no se contrastaron con ninguna fuente oficial**; las salidas laborales son caminos posibles, **no dicen cuánta demanda de trabajo hay**.
- **No hay sueldos, becas, fechas de admisión, sedes, ni cifras de empleabilidad** (reglas 1 y 4 de `CLAUDE.md`).
- El código copia estos datos tal cual a lo que ve el estudiante; el modelo de IA nunca los escribe.
- Los perfiles de estudiantes (`data/perfiles.csv`) son **ficticios**.

Ninguna fuente de la sección 2 está integrada hoy en la app ni en el catálogo (la lista de la Sunedu de la sección 1.1 sí, solo para «Dónde estudiar»; no cambia el catálogo de carreras).

### 1.1 Lista oficial de universidades licenciadas (Sunedu) — integrada el 2 de diciembre de 2026

- **Qué es:** la tabla de universidades con licencia institucional que publica la Sunedu. Es la fuente de la vista «Dónde estudiar» (`data/universidades.csv`).
- **URL:** https://www.sunedu.gob.pe/lista-de-universidades-licenciadas/
- **Fecha de acceso:** 02/12/2026. **Fecha que dice la página:** «A la fecha (25/08/2026)».
- **Copia usada:** `data/fuentes/sunedu-licenciadas.html`, guardada por el equipo. Claude extrajo la tabla de ese archivo con `node scripts/extraer-universidades.mjs`; **no abrió la dirección web**.
- **Qué se copió:** nombre, departamento, provincia, tipo de gestión y fecha de licenciamiento, tal como vienen en la página.
- **Cuántas:** la tabla de universidades tiene **105 filas**. El texto de la página dice «**107** universidades cuentan con licencia institucional vigente». La página trae además una segunda tabla con **2 escuelas de posgrado**, que no se incluyen: 105 + 2 = 107. La página no explica el total; que la diferencia sean esas 2 escuelas es una inferencia de la suma.
- **Filas que no cuadran (no se corrigieron):** dos traen en «departamento/provincia» algo que no es uno de los 25 departamentos:
  - Universidad José Carlos Mariátegui de Moquegua: «Mariscal Nieto/Moquegua».
  - Universidad Privada de Trujillo: «Laredo/Trujillo».
  La app las muestra aparte, como «Sin región clara en la página», con el texto original. **Pendiente:** que una persona del equipo decida cómo tratarlas.
- **Limitaciones:**
  - **No dice qué carreras ofrece cada universidad** (para eso se enlaza a TUNI.pe).
  - **No incluye institutos técnicos** ni escuelas de posgrado.
  - **La página no ofrece descarga** de los datos: se copió de la página guardada, y puede cambiar sin aviso.
  - Es una foto a la fecha de la página: licencias nuevas, vencidas o cambios de sede posteriores no aparecen.
  - La licencia y los términos de reutilización están **SIN VERIFICAR**.

### 1.2 Geometría del mapa del Perú (Natural Earth) — integrada el 2 de diciembre de 2026

- **Qué es:** las formas de los departamentos que dibuja el mapa de «Dónde estudiar»: `data/fuentes/peru-departamentos.json` (26 formas para 25 departamentos; Lima viene en dos).
- **Fuente:** Natural Earth, de dominio público (según indicó el equipo). Sitio: https://www.naturalearthdata.com/ — **Claude no lo abrió ni comprobó la licencia**. El archivo (ya simplificado y proyectado a un dibujo de 520 × 762) y el prototipo `data/fuentes/mapa-prototipo.html` los entregó el equipo.
- **Limitaciones:** es un dibujo simplificado para orientarse, **no cartografía oficial**: los límites son aproximados y no sirven para uso legal ni para medir distancias. El Callao es tan pequeño que tiene un botón aparte. La capa de la versión y la fecha de descarga de Natural Earth están **SIN VERIFICAR**.

## 2. Fuentes oficiales identificadas para una fase siguiente

**Ninguna está integrada. No hacemos scraping.** Para cada fuente: qué contiene, quién la publica, estado de verificación y límites. La licencia y los términos de reutilización de **todas** están **SIN VERIFICAR**.

### 2.1 Ponte en Carrera
- **Qué contiene:** más de 1 000 carreras (según la investigación del equipo; **SIN VERIFICAR**). Su información de ingresos usa la **Planilla Electrónica 2020** y el **Padrón de Egresados 2017 a 2019**, con los percentiles 10 y 90.
- **Quién la publica:** Minedu, Pronabec, MTPE e IPAE (según la investigación del equipo; **SIN VERIFICAR**).
- **Dirección:** redirige a `ponteencarrera.minedu.gob.pe` (dato del equipo; **no lo abrimos**; el enlace completo es **[URL por verificar]**).
- **Estado:** **SIN VERIFICAR** (contenido, cifras, fechas, autoría y términos).
- **Límites:** los datos de ingresos son de años anteriores (2017 a 2020) y son percentiles, no promesas. **Horizonte no usa sueldos ni rankings** (ver sección 4).

### 2.2 Mi Carrera
- **Qué contiene:** información de carreras con **datos actualizados a agosto de 2025** (según la investigación del equipo; **SIN VERIFICAR**).
- **Quién la publica:** MTPE (**SIN VERIFICAR**).
- **Dirección:** **[URL por verificar]**.
- **Estado:** **SIN VERIFICAR** (no sabemos qué campos trae ni si se puede reutilizar).
- **Límites:** desconocidos. Si trae sueldos o rankings, Horizonte tampoco los usaría.

### 2.3 TUNI.pe
- **Qué contiene:** programas **autorizados** de universidades licenciadas y un **comparador** (según los metadatos de la portada; **SIN VERIFICAR**).
- **Quién la publica:** SUNEDU (**SIN VERIFICAR**).
- **Dirección:** **[URL por verificar]**.
- **Estado:** **SIN VERIFICAR**. Solo se vieron los metadatos de la portada; el contenido real hay que **verificarlo a mano**.
- **Límites:** desconocidos. Un comparador puede mostrar rankings o puntajes: Horizonte no los usaría.

### 2.4 Consulta de licenciamiento de SUNEDU (gob.pe)
- **Qué contiene:** si una universidad tiene licencia institucional (**SIN VERIFICAR**).
- **Quién la publica:** SUNEDU, en gob.pe (**SIN VERIFICAR**).
- **Dirección:** **[URL por verificar]**.
- **Estado:** **SIN VERIFICAR**. **No pudimos abrirla** durante la investigación; hay que **verificarla a mano**.
- **Límites:** desconocidos. Es la fuente natural para el bloque «Cómo verificar» (sección 5), por eso es la primera que hay que confirmar.

### 2.5 ESCALE (Minedu): Censo Educativo 2025
- **Qué contiene:** tablas `.dbf` de **institutos y escuelas** con `CODLOCAL`, `CODCARR`, `NAME_CAR` y ubicación (según la investigación del equipo; **SIN VERIFICAR**).
- **Quién la publica:** Minedu (**SIN VERIFICAR**).
- **Dirección:** **[URL por verificar]**.
- **Estado:** **SIN VERIFICAR**.
- **Límites:**
  - **No incluye universidades.**
  - **El censo no equivale al licenciamiento**: que un instituto aparezca en el censo no significa que tenga licencia. La prensa reporta **más de 1 000 institutos sin licencia** (cifra de prensa, **SIN VERIFICAR**).
  - Es un censo de locales y carreras, no una lista de qué se puede estudiar con garantías.

### 2.6 INEI y el informe bienal (insumos para normalizar nombres)
- **Qué contienen:** el **Clasificador Nacional de Programas e Instituciones de Educación Superior 2018** (INEI) y el **IV Informe Bienal sobre la Realidad Universitaria** (**8 090 programas**, cifra del informe según la investigación del equipo; **SIN VERIFICAR**).
- **Quién las publica:** INEI (el clasificador); el informe bienal, **SIN VERIFICAR** (probablemente SUNEDU: confirmar).
- **Dirección:** **[URL por verificar]**.
- **Estado:** **SIN VERIFICAR**. Son **posibles insumos futuros** para normalizar nombres de carreras, no datos para mostrar al estudiante.
- **Límites:** el clasificador es de 2018; los nombres de carreras cambian.

### 2.7 Condiciones de reutilización (todas)
**Licencias y términos de reutilización de todas las fuentes: SIN VERIFICAR.** Antes de integrar cualquiera hay que confirmar: (a) que se pueden reutilizar, (b) con qué condiciones y atribución, (c) en qué formato y con qué frecuencia se actualizan, (d) cómo se vincularían a las 40 rutas del catálogo, (e) que una persona del equipo revise lo que se mostraría, y (f) pruebas que fallen si el dato no coincide con la fuente.

## 3. Cifras no confirmadas

| Dato | Lo que dicen las fuentes | Estado |
|---|---|---|
| Universidades licenciadas | **101**, según Infobae (noviembre de 2025) | **SIN VERIFICAR** |
| Universidades licenciadas | **105**, según una fuente débil | **SIN VERIFICAR**; la descartamos como base |
| Institutos sin licencia | «más de 1 000», según la prensa | **SIN VERIFICAR** |
| Carreras en Ponte en Carrera | «más de 1 000» | **SIN VERIFICAR** |
| Programas en el informe bienal | 8 090 | **SIN VERIFICAR** |

**No usar ninguna de estas cifras en la app** (ni en pantallas, ni en el video, ni en las láminas) hasta confirmarla con SUNEDU o con la fuente primaria. Las cifras de universidades cambian con el tiempo y la prensa puede equivocarse.

## 4. Qué decidimos no hacer y por qué

1. **No mezclar bases con el catálogo antes del congelamiento.** El catálogo es lo que el código copia a las pantallas y lo que las pruebas comparan con el CSV; mezclarlo con otras bases a última hora rompería esas pruebas y metería datos que nadie ha revisado (regla 1: no inventar datos).
2. **No mostrar sueldos ni rankings.** La herramienta orienta, no decide (regla 2). Los ingresos de Ponte en Carrera son percentiles de años pasados y un ranking haría que un estudiante crea que «la mejor» es una (regla 4: salida laboral no es demanda; no afirmar empleabilidad ni sueldos).
3. **No hacer scraping.** No tenemos permiso verificado de ninguna fuente (la licencia está **SIN VERIFICAR**) y puede violar sus términos.
4. **No prometer datos oficiales.** Lo que muestra Horizonte es el catálogo referencial del reto (de Manantial), no una fuente oficial; decir lo contrario sería engañar. Por eso las pantallas dicen «referencial, no es tarifa oficial» y «Horizonte no sabe si hay becas, horarios, modalidades ni sedes».
5. **No afirmar licenciamiento.** Horizonte no sabe qué instituciones tienen licencia: el estudiante debe comprobarlo en la fuente oficial (sección 5).

## 5. Bloque propuesto para la app: «Cómo verificar»

**Estado: PROPUESTA, no está en la app.** Debe ser **texto fijo, revisado por una persona del equipo y nunca generado por el modelo**. Los enlaces **se agregan solo después de verificarlos a mano**; hasta entonces dicen «[URL por verificar]». **SIN REVISAR por ninguna persona.**

> **Cómo verificar lo que ves aquí**
> Horizonte es una guía para conversar: **no es una fuente oficial** y no sabe si una institución tiene licencia ni qué programas ofrece hoy. Antes de decidir, compruébalo tú o con tu familia:
> - **¿La universidad tiene licencia para funcionar?** Consúltalo en la página oficial de SUNEDU: [URL por verificar].
> - **¿Qué programas tiene autorizados una universidad?** [URL por verificar] (TUNI.pe de SUNEDU, si se confirma).
> - **¿Y un instituto o escuela técnica?** Pregunta en el Ministerio de Educación y en la propia institución: [URL por verificar].
> - **Información de carreras:** Ponte en Carrera (Minedu) y Mi Carrera (MTPE): [URL por verificar] y [URL por verificar]. Ahí hay cifras de otros años: úsalas como una pista, no como una promesa.
> - **Pregunta siempre en la institución** por requisitos, costos, horarios y sedes: Horizonte no los tiene.

Dónde podría ir: en «Antes de elegir, averigua» y en la hoja para casa. **Pendiente:** que una persona del equipo verifique cada enlace, revise el texto y anote nombre y fecha en este documento. Hasta entonces no se publica.

## 6. Resumen

| Fuente | Qué aporta | ¿Verificada? | Licencia de reutilización | ¿Usada hoy? | Quién debe verificar |
|---|---|---|---|---|---|
| `data/carreras.csv` (catálogo del reto, de Manantial) | 40 rutas con costos, requisitos y salidas **referenciales** | Material de apoyo del sponsor, sin cambios; los valores son **referenciales, no oficiales** | De Manantial: **permiso para publicarlo en el repo MIT SIN CONFIRMAR** (preguntar al sponsor) | **Sí** (es la única) | Persona del equipo: ___ |
| Ponte en Carrera (Minedu, Pronabec, MTPE, IPAE) | +1 000 carreras; ingresos (percentiles 10 y 90) con Planilla 2020 y egresados 2017 a 2019 | **No** | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |
| Mi Carrera (MTPE) | Datos de carreras, actualizados a agosto de 2025 | **No** | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |
| TUNI.pe (SUNEDU) | Programas autorizados de universidades licenciadas; comparador | **No** (solo metadatos de portada) | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |
| Consulta de licenciamiento (SUNEDU, gob.pe) | Si una universidad tiene licencia | **No** (no se pudo abrir) | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |
| ESCALE, Censo Educativo 2025 (Minedu) | Institutos y escuelas: `CODLOCAL`, `CODCARR`, `NAME_CAR`, ubicación (sin universidades) | **No** | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |
| INEI: Clasificador Nacional 2018 | Nombres normalizados de programas e instituciones | **No** | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |
| IV Informe Bienal sobre la Realidad Universitaria | 8 090 programas (cifra a confirmar) | **No** | **SIN VERIFICAR** | **No** | Persona del equipo: ___ |

## Qué no se pudo verificar

Quien redactó este documento **no abrió ninguna fuente ni dirección web**. Por tanto **todo** lo que dice sobre las fuentes externas (qué contienen, quién las publica, fechas, cifras, nombres de tablas y campos) viene de la investigación del equipo y está **SIN VERIFICAR**. En concreto:

- Ninguna dirección web: solo `ponteencarrera.minedu.gob.pe`, dado por el equipo, sin abrirlo.
- Las cifras de la sección 3 (101, 105, «más de 1 000», 8 090).
- Qué institución publica el informe bienal.
- Las licencias y condiciones de reutilización de **todas** las fuentes.
- Que el bloque «Cómo verificar» tenga enlaces válidos: ninguno está puesto.
- Que el catálogo del reto refleje la realidad: sus costos y salidas son referenciales y no se contrastaron con ninguna fuente oficial.
