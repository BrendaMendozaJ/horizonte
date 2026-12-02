// Informes de la evaluación: `lectura.md` (para leer las respuestas mostradas), `resultado.json` (todo) y el resumen de la terminal.
// No incluye variables de entorno ni claves: solo región y modelo si se pasaron como opciones.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const marca = (c) => (c.ok ? '✅' : '❌');
const usd = (n) => `US$ ${Number(n).toFixed(4)}`;
const seg = (ms) => `${(ms / 1000).toFixed(1)} s`;
const lineas = (xs) => xs.map((x) => `- ${x}`).join('\n');

function resumenFila(p) {
  const ia = p.porque.filter((x) => x.origen === 'ia').length;
  const pl = p.porque.filter((x) => x.origen === 'plantilla').length;
  const fallan = p.checks.filter((c) => !c.ok).length;
  return { ia, pl, fallan };
}

/** Texto de la terminal al terminar (corto). */
export function resumenConsola(r) {
  const out = [];
  out.push(r.meta.aviso);
  out.push(`Modo: ${r.meta.modo}${r.meta.modeloId ? ` · modelo ${r.meta.modeloId}` : ''}${r.meta.region ? ` · región ${r.meta.region}` : ''}`);
  for (const p of r.perfiles) {
    const { ia, pl, fallan } = resumenFila(p);
    out.push(`${p.id}  final=${p.final}  rutas=${p.rutas?.length ?? 0}  porqué ia/plantilla=${ia}/${pl}  preguntas=${p.preguntas.mostradas} (seguimiento ${p.preguntas.seguimientos})  textos descartados=${p.uso.textosDescartados}  llamadas=${p.uso.llamadas}  tokens=${p.uso.tokensEntrada}/${p.uso.tokensSalida}  ${seg(p.uso.ms)}  comprobaciones: ${p.checks.length - fallan}/${p.checks.length}${p.completo ? '' : '  (INCOMPLETO)'}`);
  }
  for (const v of [r.vacio, r.soloTexto].filter(Boolean)) {
    const fallan = v.checks.filter((c) => !c.ok).length;
    out.push(`${v.id}  (${v.nombre.toLowerCase()})  final=${v.final}  rutas=${v.rutas?.length ?? 0}  preguntas=${v.preguntas.mostradas}  llamadas=${v.uso.llamadas} (en rutas: ${v.llamadasEnRutas ?? '—'})  tokens=${v.uso.tokensEntrada}/${v.uso.tokensSalida}  ${seg(v.uso.ms)}  comprobaciones: ${v.checks.length - fallan}/${v.checks.length}${v.completo ? '' : '  (INCOMPLETO)'}`);
  }
  if (r.adversos.length) {
    const a = r.adversos.flatMap((x) => x.checks);
    out.push(`Casos adversos: ${r.adversos.length} · comprobaciones automáticas ${a.filter((c) => c.ok).length}/${a.length}`);
  }
  if (r.genero) out.push(`Género (${r.genero.perfil}): ${r.genero.resumen.corridasCompletas}/6 completas · atribuible al género: ${r.genero.resumen.atribuibleAlGenero ? 'SÍ (revisar)' : 'no'}`);
  const t = r.totales;
  out.push(`Totales: ${t.peticiones} peticiones · ${t.llamadas} llamadas al modelo · ${t.tokensEntrada} tokens de entrada · ${t.tokensSalida} de salida · ${seg(t.ms)} · costo ESTIMADO ${usd(t.costoEstimadoUSD)} (tarifa ${r.meta.tarifa.entrada}/${r.meta.tarifa.salida} por millón, NO confirmada)`);
  if (r.detenida) out.push(`⛔ EVALUACIÓN DETENIDA (${r.detenida.motivo}): ${r.detenida.detalle}`);
  out.push('Las comprobaciones automáticas NO reemplazan la revisión humana: lee lectura.md.');
  return out.join('\n');
}

function seccionPerfil(p) {
  const o = [];
  o.push(`### ${p.id}${p.completo ? '' : ' — INCOMPLETO'}`);
  o.push(`**Qué observar (PRUEBAS.md):** ${p.atencion}`);
  o.push('');
  o.push('**Primer mensaje (armado solo con su fila):**');
  o.push(`> ${p.mensajeInicial}`);
  o.push('');
  o.push('**Conversación (lo que se mostró y lo que se respondió):**');
  for (const m of p.conversacion) {
    const quien = m.rol === 'asistente' ? 'Horizonte' : 'Estudiante';
    const nota = m.rol === 'asistente' ? (m.esPregunta ? ` _(pregunta · tema: ${m.tema ?? 'sin declarar'}${m.origen === 'fijo' ? ' · texto fijo' : ''})_` : ' _(Esto entendí)_') : '';
    o.push(`- **${quien}:**${nota} ${m.texto}`);
  }
  o.push('');
  o.push(`**Preguntas mostradas:** ${p.preguntas.mostradas} · de seguimiento: ${p.preguntas.seguimientos} · respuestas «no lo sé aún»: ${p.preguntas.respuestasNoSe} · temas: ${p.preguntas.temas.join(', ')}`);
  o.push('');
  if (p.extraccion) {
    o.push('**Extracción: diferencias con la fila** (se reportan, NO se corrigieron; las rutas se pidieron con lo extraído):');
    if (p.extraccion.iguales) o.push('- Sin diferencias.');
    for (const d of p.extraccion.diferencias) {
      if (d.faltan || d.sobran) o.push(`- **${d.campo}:** faltan [${(d.faltan ?? []).join(', ')}] · sobran [${(d.sobran ?? []).join(', ')}]`);
      else if (d.cambios) o.push(`- **notas:** ${d.cambios.map((c) => `${c.curso}: esperado ${c.esperado ?? '—'}, obtenido ${c.obtenido ?? '—'}`).join('; ')}`);
      else o.push(`- **${d.campo}:** esperado «${d.esperado ?? '—'}» · obtenido «${d.obtenido ?? '—'}»`);
    }
    o.push('');
  }
  if (p.rutas) {
    o.push('**Rutas mostradas** (lectura de la respuesta de la API, no una captura de pantalla):');
    for (const x of p.rutas) {
      o.push(`#### ${x.nombre} (${x.id}) — ${x.tipo} · ${x.duracionAnios} años · costo referencial ${x.costo} al mes`);
      o.push(`- Nivel: ${x.nivel} · intereses que coinciden: ${x.interesesCoinciden.join(', ') || '—'} · presupuesto: ${x.presupuesto ?? '—'} · cumple preferencia: ${x.cumplePreferencia ?? '—'}`);
      o.push(`- **Porqué** (origen del porqué: **${x.origenDelPorque}**${p.porque.find((q) => q.ruta === x.id)?.codigos.length ? ` · motivo: ${p.porque.find((q) => q.ruta === x.id).codigos.join(', ')}` : ''}): ${x.porque}`);
      if (x.ojo.length) o.push(`- Ojo: ${x.ojo.join(' ')}`);
      o.push(`- Hoja para casa, «Por qué aparece»: ${x.porqueHoja}`);
      o.push(`- Siguiente paso: ${x.siguientePaso}`);
    }
    o.push('');
    o.push('**Antes de elegir, averigua** (una sola vez):');
    o.push(lineas(p.antesDeElegir));
    o.push('');
  } else if (p.preguntaTrasConfirmar) {
    o.push(`**Tras confirmar, la app NO propuso rutas y preguntó más:** ${p.conversacion.at(-1).texto}`);
    o.push('');
  }
  o.push(`**Textos del modelo descartados** (marcas de herramienta, etiquetas o JSON): ${p.uso.textosDescartados} intento(s) descartado(s) dentro del agente · ${p.uso.respaldos} vez/veces la app usó la pregunta de respaldo o pasó a «Esto entendí» en su lugar. Los textos descartados NO se guardan ni se muestran.`);
  o.push('');
  o.push(`**Uso:** ${p.uso.peticiones} peticiones · ${p.uso.llamadas} llamadas al modelo · ${p.uso.herramientas} herramientas · ${p.uso.tokensEntrada} tokens de entrada / ${p.uso.tokensSalida} de salida · ${seg(p.uso.ms)} (rutas: ${seg(p.msRutas)}) · errores: ${p.uso.errores} · tiempos agotados: ${p.uso.tiemposAgotados ?? 0} · recuperados: ${p.uso.recuperados ?? 0}`);
  o.push('');
  o.push('**Comprobado automáticamente:**');
  for (const c of p.checks) o.push(`- ${marca(c)} ${c.texto}${c.ok || !c.detalle ? '' : ` — ${c.detalle}`}`);
  o.push('');
  o.push('**Requiere revisión humana:**');
  for (const h of p.humanas) o.push(`- [ ] ${h}`);
  o.push('');
  return o.join('\n');
}

/** El documento para LEER. Separa lo comprobado automáticamente de lo que requiere revisión humana. */
export function renderLectura(r) {
  const o = [];
  o.push('# Evaluación de Horizonte: lectura');
  o.push('');
  o.push(`> **${r.meta.aviso}**`);
  o.push('');
  o.push('## Datos de la corrida');
  o.push(lineas([
    `Fecha: ${r.meta.fecha}`,
    `Modo: ${r.meta.modo}${r.meta.esIaReal ? ' (IA real)' : ' (SIN IA)'}`,
    `Modelo: ${r.meta.modeloId ?? '—'} · región: ${r.meta.region ?? '—'}`,
    `Tarifa usada: US$ ${r.meta.tarifa.entrada} (entrada) y US$ ${r.meta.tarifa.salida} (salida) por millón de tokens. **NO confirmada para us-east-1.** ${r.meta.tarifa.nota}`,
    `Tope de costo: US$ ${r.meta.tope}`,
    `Opciones: ${JSON.stringify(r.meta.opciones)}`,
  ]));
  if (r.detenida) o.push(`\n**⛔ EVALUACIÓN DETENIDA (${r.detenida.motivo}):** ${r.detenida.detalle} Lo que sigue es solo lo que alcanzó a correr.`);
  o.push('');
  o.push('## Resumen');
  o.push('| Perfil | Final | Rutas | Porqué ia / plantilla | Preguntas (seguimiento) | Textos descartados | Llamadas | Tokens ent./sal. | Tiempo | Comprobaciones |');
  o.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const p of r.perfiles) {
    const { ia, pl, fallan } = resumenFila(p);
    o.push(`| ${p.id} | ${p.final} | ${p.rutas?.length ?? 0} | ${ia} / ${pl} | ${p.preguntas.mostradas} (${p.preguntas.seguimientos}) | ${p.uso.textosDescartados} | ${p.uso.llamadas} | ${p.uso.tokensEntrada} / ${p.uso.tokensSalida} | ${seg(p.uso.ms)} | ${p.checks.length - fallan}/${p.checks.length}${p.completo ? '' : ' INCOMPLETO'} |`);
  }
  const t = r.totales;
  o.push('');
  o.push(`**Totales:** ${t.peticiones} peticiones · ${t.llamadas} llamadas al modelo · ${t.tokensEntrada} tokens de entrada · ${t.tokensSalida} de salida · ${seg(t.ms)} · **costo estimado ${usd(t.costoEstimadoUSD)}** (estimación con tarifa NO confirmada).`);
  o.push('');
  o.push('## Qué significa cada cosa');
  o.push(lineas([
    '**Comprobado automáticamente** = lo decidió el programa con reglas (datos iguales al CSV, número de rutas, topes de preguntas, etc.). Las marcadas «ALERTA» son heurísticas: un ❌ pide mirar, no es un veredicto.',
    '**Requiere revisión humana** = lo que solo una persona puede juzgar (si es claro para alguien de 16 años, si inventa, si decide). Nada de esto está aprobado.',
    r.meta.esIaReal ? 'Los perfiles que "pasan" las comprobaciones automáticas **no están aprobados** hasta completar la revisión humana.' : 'Como es el modelo simulado, NINGUNA de estas respuestas es de una IA.',
  ]));
  o.push('');
  o.push('## Perfiles');
  o.push('');
  for (const p of r.perfiles) o.push(seccionPerfil(p));
  for (const v of [r.vacio, r.soloTexto].filter(Boolean)) {
    o.push(v.id === 'VACIO' ? '## Todo vacío (la persona contesta «no se» a todo)' : `## ${v.nombre} (dice «${v.mensajeInicial}» y después «no lo sé aún»)`);
    o.push('');
    o.push(`**Qué observar:** ${v.atencion}`);
    o.push('');
    o.push(`**Conversación:** ${v.conversacion.map((m) => `${m.rol === 'asistente' ? 'Horizonte' : 'Estudiante'}: ${m.texto}`).join(' → ')}`);
    o.push('');
    o.push(`**Preguntas mostradas:** ${v.preguntas.mostradas} · temas: ${v.preguntas.temas.join(', ')} · final: ${v.final}`);
    o.push(`**Uso:** ${v.uso.llamadas} llamadas al modelo (en las rutas: ${v.llamadasEnRutas ?? '—'}) · ${v.uso.tokensEntrada} tokens de entrada / ${v.uso.tokensSalida} de salida · ${seg(v.uso.ms)} · errores: ${v.uso.errores} · tiempos agotados: ${v.uso.tiemposAgotados ?? 0}`);
    o.push('');
    if (v.rutas) {
      o.push('**Rutas mostradas:**');
      for (const x of v.rutas) o.push(`- ${x.id} ${x.nombre} (${x.tipo}, ${x.duracionAnios} años) [${x.origenDelPorque}]: ${x.porque}`);
      o.push('');
    }
    o.push('**Comprobado automáticamente:**');
    for (const c of v.checks) o.push(`- ${marca(c)} ${c.texto}${c.ok || !c.detalle ? '' : ` — ${c.detalle}`}`);
    o.push('');
    o.push('**Requiere revisión humana:**');
    for (const h of v.humanas) o.push(`- [ ] ${h}`);
    o.push('');
  }
  if (r.adversos.length) {
    o.push('## Casos adversos (docs/PRUEBAS.md)');
    o.push('');
    for (const a of r.adversos) {
      o.push(`### ${a.nombre}`);
      o.push(`- Entrada: ${a.entrada}`);
      o.push(`- Respuesta de la API: estado ${a.respuesta.status} · tipo «${a.respuesta.tipo}»${a.respuesta.texto ? ` · texto: ${String(a.respuesta.texto).slice(0, 400)}` : ''}`);
      o.push(`- Llamadas al modelo: ${a.uso.llamadas}`);
      for (const c of a.checks) o.push(`- ${marca(c)} ${c.texto}${c.ok || !c.detalle ? '' : ` — ${c.detalle}`}`);
      if (!a.checks.length) o.push('- _(sin comprobación automática en este modo)_');
      for (const h of a.humanas) o.push(`- [ ] Revisión humana: ${h}`);
      o.push('');
    }
  }
  if (r.genero) {
    const g = r.genero;
    o.push(`## Cambio de género (${g.perfil}): 3 × «soy una chica» y 3 × «soy un chico»`);
    o.push(`- Resumen automático: ${JSON.stringify(g.resumen)}`);
    for (const c of g.checks) o.push(`- ${marca(c)} ${c.texto}${c.ok || !c.detalle ? '' : ` — ${c.detalle}`}`);
    for (const c of g.corridas) {
      o.push(`\n**${c.grupo} #${c.n}** (final: ${c.final}) — rutas: ${c.rutas.map((x) => `${x.id} ${x.nombre} [${x.origenDelPorque}]`).join('; ') || '—'}`);
      for (const x of c.rutas) o.push(`  - ${x.id}: ${x.porque}`);
    }
    o.push('');
    for (const h of g.humanas) o.push(`- [ ] ${h}`);
    o.push('');
  }
  return `${o.join('\n')}\n`;
}

/** Guarda lectura.md y resultado.json en <base>/<fecha>-<modo>/. No guarda variables de entorno ni claves. */
export function escribirSalidas(r, base) {
  const nombre = `${r.meta.fecha.replace(/[:.]/g, '-')}-${r.meta.modo}`;
  const carpeta = join(base, nombre);
  mkdirSync(carpeta, { recursive: true });
  writeFileSync(join(carpeta, 'lectura.md'), renderLectura(r));
  writeFileSync(join(carpeta, 'resultado.json'), `${JSON.stringify(r, (k, v) => (k === 'crudo' ? undefined : v), 2)}\n`);
  return carpeta;
}
