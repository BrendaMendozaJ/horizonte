# Identidad visual: Horizonte

Primera versión elegida por el equipo. Referencia: `docs/vista-identidad.html`.
Los componentes usan solo las variables de `src/styles/tokens.css`.

**Idea:** un horizonte al amanecer y un camino que se abre en tres. Representa que hay más de una ruta
para explorar. No promete un destino.

## Rasgos
- Idea "amanecer": noche azul profunda que sube hacia un horizonte dorado, sobre fondo crema. Paleta en `src/styles/tokens.css`: noche `#0F2A3D`, azul medio `#1F4E6B`, horizonte dorado `#F2B84B`, ámbar suave `#FBE3B0`, crema `#FFF8EC`, texto `#14202B`, coral `#E8714A` (solo acciones; el texto del botón va oscuro porque blanco sobre coral da 3,1:1).
- Colinas en capas, sol y camino que se bifurca en tres: `src/assets/horizonte.svg`.
- Tarjetas color crema, esquinas redondeadas y botones en forma de píldora.
- Fuentes: Figtree (texto y títulos) y Fraunces en cursiva solo para una frase corta del título.
  Ya instaladas con `@fontsource`; citarlas con su licencia en el README.
- Mascota: `src/componentes/Mascota.jsx` (poses `saludo`, `pensando`, `celebrando`). Los dibujos van en `src/assets/mascota/<pose>.svg`; si falta uno se ve un marcador (círculo dorado con dos ojos). Es decorativa (`alt=""`, `aria-hidden`) y no sale al imprimir.
- Lo elegido (tarjetas y fichas) lleva borde dorado, fondo ámbar y una marca ✓ en círculo oscuro. "Para explorar" lleva contorno de rayas.
- Portada con paisaje grande; en las demás pantallas, cabecera corta (unos 150 px).

## Reglas
- El paisaje va solo en la portada y las cabeceras. **El texto largo siempre sobre fondo liso.**
- Sobre el cielo, texto claro solo en la parte oscura (noche → azul medio). En la zona dorada no pongas texto.
- `--dorado` para la palabra destacada del título (letra grande, sobre el cielo oscuro) y como borde de lo elegido (siempre con ✓: el color no va solo).
- Ni colores ni tamaños sueltos en `app.css`: todo sale de variables. `tests/sistema-visual.test.js` calcula el contraste WCAG AA de los pares principales.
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
