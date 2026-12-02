// Estrellas que caen (pantalla de carga y carga explicativa). Posiciones fijas, sin azar: no cambian en cada render. Solo CSS las mueve.
// Los retrasos son NEGATIVOS: desde el primer cuadro ya hay estrellas a mitad de su caída (antes empezaban invisibles y la carga terminaba sin verlas).
export const ESTRELLAS = Array.from({ length: 18 }, (_, i) => ({
  '--x': `${(i * 37) % 100}%`,
  '--y': '0%',
  '--s': `${8 + ((i * 7) % 12)}px`,
  '--t': `${2.4 + ((i * 3) % 5) * 0.35}s`,
  '--d': `-${((i * 0.61) % 3).toFixed(2)}s`,
}));

export default function Estrellas() {
  return ESTRELLAS.map((e, i) => <span key={i} className="estrella-cae" aria-hidden="true" style={e} />);
}
