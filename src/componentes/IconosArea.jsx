// Icono simple y acento de color de cada área, SOLO como adorno (aria-hidden): el nombre y la cantidad de rutas vienen del catálogo.
// No son datos del catálogo: es presentación. Un área que no esté en esta lista (si el catálogo crece) usa un icono y un acento neutros.

const DIBUJOS = {
  // monitor
  'Tecnología': (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M8 20.5h8M12 16.5v4" />
    </>
  ),
  // barras de crecimiento
  'Negocios': <path d="M4 20V11M10 20V5M16 20v-6M22 20H2" />,
  // engranaje
  'Ingeniería': (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" />
    </>
  ),
  // corazón
  'Salud': <path d="M12 20.5s-7.5-4.6-9.4-9.6A5.2 5.2 0 0 1 12 6.4a5.2 5.2 0 0 1 9.4 4.5c-1.9 5-9.4 9.6-9.4 9.6z" />,
  // globo de diálogo
  'Sociales y comunicación': <path d="M4 5h16v11H9.5L4 20.5z" />,
  // lápiz
  'Arte y diseño': <path d="M4 20l1-4.2L16.3 4.5l3.2 3.2L8.2 19zM14 6.8l3.2 3.2" />,
  // fábrica
  'Industria': <path d="M3 21V11l6 3.5V11l6 3.5V6h6v15zM7 17.5h2M12 17.5h2M17 17.5h2" />,
  // campana de servicio
  'Servicios': <path d="M6 17.5V11a6 6 0 0 1 12 0v6.5l1.5 2h-15zM10 21.5h4" />,
};
const NEUTRO = <circle cx="12" cy="12" r="7" />;

const ACENTOS = { 'Tecnología': 1, 'Negocios': 2, 'Ingeniería': 3, 'Salud': 4, 'Sociales y comunicación': 5, 'Arte y diseño': 6, 'Industria': 7, 'Servicios': 8 };

/** Clase de acento de color del área (`acento-1` … `acento-8`; `acento-0` si el área no está en la lista). */
export const claseDeAcento = (area) => `acento-${ACENTOS[area] ?? 0}`;
export const AREAS_CON_ICONO = Object.keys(DIBUJOS);

export default function IconoArea({ area }) {
  return (
    <span className="area-icono" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="24" height="24" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {DIBUJOS[area] ?? NEUTRO}
      </svg>
    </span>
  );
}
