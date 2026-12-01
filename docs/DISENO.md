# Identidad visual: Horizonte

Primera versión elegida por el equipo. Referencia: `docs/vista-identidad.html`.
Los componentes usan solo las variables de `src/styles/tokens.css`.

**Idea:** un horizonte al amanecer y un camino que se abre en tres. Representa que hay más de una ruta
para explorar. No promete un destino.

## Rasgos
- Cielo en degradado (índigo a durazno), colinas en capas, sol y camino: `src/assets/horizonte.svg`.
- Tarjetas color crema, esquinas redondeadas y botones en forma de píldora.
- Fuentes: Figtree (texto y títulos) y Fraunces en cursiva solo para una frase corta del título.
  Ya instaladas con `@fontsource`; citarlas con su licencia en el README.
- Portada con paisaje grande; en las demás pantallas, cabecera corta (unos 150 px).

## Reglas
- El paisaje va solo en la portada y las cabeceras. **El texto largo siempre sobre fondo liso.**
- Sobre el cielo, texto claro solo en la parte oscura. En la zona durazno no pongas texto pequeño.
- `--dorado` solo para la frase destacada del título, en letra grande y sobre el cielo.
- "Interpretación de la IA": caja `--superficie-2` con rótulo. "Ojo" y "Falta averiguar": caja `--crema`.
- El color nunca es la única señal: siempre acompañar con texto.
- La hoja para casa se imprime en blanco y negro, sin paisaje.

## Interfaz
- Primero celular (360 px). En pantalla grande, contenido centrado y no más ancho que 720 px
  (las tarjetas pueden ir en columnas si hay espacio).
- Una acción principal por pantalla. Botones de al menos 44 px y foco visible.
- El paisaje es decorativo (`alt=""`). Sin animaciones continuas; respetar `prefers-reduced-motion`.
- Tono: cercano y directo, de tú, sin jerga y sin exagerar.
- Los datos del archivo de referencia son un ejemplo: en la app salen del CSV, nunca copiados a mano.

Pendiente: no se ha verificado si el nombre "Horizonte" ya está en uso.
