// El cableado real de "Esto entendí": tocar una tarjeta o una ficha cambia el perfil que se guarda (onCambiar).
// Confirmacion usa useState; aquí se sustituye por una versión sin estado para poder llamar al componente sin navegador.
import { isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import Actividades from '../src/componentes/Actividades.jsx';
import Confirmacion from '../src/componentes/Confirmacion.jsx';
import { TARJETAS } from '../src/tarjetas.js';
import { perfilVacio } from '../backend/dominio/validacion.js';
import { catalogo } from './ayudas.js';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal()), useState: (inicial) => [inicial, () => {}] }));

function buscar(nodo, f, salida = []) {
  if (Array.isArray(nodo)) nodo.forEach((x) => buscar(x, f, salida));
  else if (isValidElement(nodo)) {
    if (f(nodo)) salida.push(nodo);
    buscar(nodo.props?.children, f, salida);
  }
  return salida;
}
const montar = (perfil, onCambiar) => Confirmacion({ modo: 'bedrock', etiquetas: catalogo.etiquetas, perfil, ocupado: false, error: null, aviso: null, onCambiar, onConfirmar: () => {}, onCorregir: () => {}, onReintentar: () => {} });
const actividades = (arbol) => buscar(arbol, (e) => e.type === Actividades)[0];

describe('Confirmacion ↔ tarjetas', () => {
  it('muestra las tarjetas del archivo de datos', () => {
    const a = actividades(montar(perfilVacio(), () => {}));
    expect(a.props.tarjetas).toBe(TARJETAS);
    expect(a.props.todas).toEqual(catalogo.etiquetas);
    expect(a.props.verTodas).toBe(false);
  });
  it('tocar una tarjeta guarda sus etiquetas en el perfil; volver a tocarla las retira', () => {
    const cambios = [];
    const a = actividades(montar(perfilVacio(), (p) => cambios.push(p)));
    a.props.onAlternarTarjeta(TARJETAS[0]);
    expect(cambios[0].intereses).toEqual(['dibujar', 'diseño', 'creatividad']);
    const b = actividades(montar(cambios[0], (p) => cambios.push(p)));
    b.props.onAlternarTarjeta(TARJETAS[0]);
    expect(cambios[1].intereses).toEqual([]);
  });
  it('tocar una ficha de las 49 agrega o quita esa etiqueta', () => {
    const cambios = [];
    actividades(montar(perfilVacio(), (p) => cambios.push(p))).props.onAlternarEtiqueta('medios');
    expect(cambios[0].intereses).toEqual(['medios']);
    actividades(montar(cambios[0], (p) => cambios.push(p))).props.onAlternarEtiqueta('medios');
    expect(cambios[1].intereses).toEqual([]);
  });
  it('lo que la persona tiene elegido se pasa para marcar las tarjetas', () => {
    const a = actividades(montar({ ...perfilVacio(), intereses: ['cocinar'] }, () => {}));
    expect(a.props.elegidas).toEqual(['cocinar']);
  });
});
