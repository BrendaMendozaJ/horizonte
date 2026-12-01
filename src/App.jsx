import paisaje from './assets/horizonte.svg';

// Portada inicial. El flujo completo se construye en la rebanada R2.
export default function App() {
  return (
    <main className="cielo">
      <div className="cielo-contenido">
        <p><strong>Horizonte</strong></p>
        <h1>
          Tu camino empieza <em>con una pregunta.</em>
        </h1>
        <p>En construcción.</p>
      </div>
      <img className="paisaje" src={paisaje} alt="" />
    </main>
  );
}
