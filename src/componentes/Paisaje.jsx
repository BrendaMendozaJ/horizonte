// Paisaje decorativo de la cabecera: colinas, sol y camino punteado que se abre en tres (el mismo dibujo de la portada, src/assets/horizonte.svg).
// Va en línea (no como <img>) para que el CSS pueda mover el sol según el paso: `.cabecera[data-paso] .sol`.
// Solo adorno: aria-hidden, sin foco y sin clics (pointer-events: none en el CSS). Los colores salen de variables CSS.
// Las colinas siguen hacia la izquierda (x negativo) para que el horizonte cruce toda la banda; la cabecera recorta lo que sobra.
export default function Paisaje() {
  return (
    <svg className="paisaje-cabecera" viewBox="0 0 360 150" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="sol-cabecera" cx="50%" cy="50%" r="50%">
          <stop offset="0" className="sol-brillo" stopOpacity="0.95" />
          <stop offset="1" className="sol-brillo" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g className="sol">
        <circle cx="96" cy="74" r="46" fill="url(#sol-cabecera)" />
      </g>
      <path className="colina colina-1" d="M-3000 78 H0 C50 58 110 84 170 70 S300 52 360 74 V150 H-3000Z" />
      <path className="colina colina-2" d="M-3000 98 H0 C60 80 130 106 200 92 S320 78 360 94 V150 H-3000Z" />
      <path className="colina colina-3" d="M-3000 122 H0 C90 108 160 130 240 118 S330 110 360 120 V150 H-3000Z" />
      <g className="camino" fill="none" strokeLinecap="round" strokeWidth="3" strokeDasharray="0.1 9">
        <path d="M180 150 C172 132 196 122 184 106" opacity="0.95" />
        <path d="M184 106 C170 96 150 94 126 88" opacity="0.85" />
        <path d="M184 106 C186 94 190 86 192 76" opacity="0.7" />
        <path d="M184 106 C198 98 224 94 252 86" opacity="0.55" />
      </g>
    </svg>
  );
}
