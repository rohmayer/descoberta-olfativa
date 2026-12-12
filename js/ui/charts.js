/**
 * Gráficos em SVG (sem bibliotecas externas): radar do DNA olfativo e barras de afinidade.
 */
import { h, svg } from '../utils/dom.js';

/** Valores dos eixos do radar (0–1, relativos ao eixo mais forte). */
export function radarValues(profile, taxonomy, model) {
  const raw = taxonomy.radarAxes.map((axis) => {
    let s = 0;
    let w = 0;
    for (const [d, weight] of Object.entries(axis.dims)) {
      const i = model.dimIndex.get(d);
      if (i === undefined) continue;
      s += profile.vector[i] * weight;
      w += weight;
    }
    // Média ponderada com reforço do componente mais forte do eixo.
    const maxComp = Math.max(...Object.keys(axis.dims).map((d) => profile.vector[model.dimIndex.get(d)] || 0));
    return { id: axis.id, label: axis.label, value: w ? 0.5 * (s / w) + 0.5 * maxComp : 0 };
  });
  const max = Math.max(...raw.map((r) => r.value), 1e-9);
  return raw.map((r) => ({ ...r, value: r.value / max }));
}

export function radarPoints(values, cx, cy, radius, floor = 0.06) {
  const n = values.length;
  return values.map((v, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = radius * Math.max(floor, v.value);
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), ax: Math.cos(a), ay: Math.sin(a) };
  });
}

export function renderRadar(values, { title = 'Gráfico radar do DNA olfativo' } = {}) {
  const size = 320;
  const c = size / 2;
  const R = 108;
  const pts = radarPoints(values, c, c, R);
  const rings = [0.25, 0.5, 0.75, 1].map((k) => {
    const ring = radarPoints(values.map(() => ({ value: k })), c, c, R, 0);
    return svg('polygon', { class: 'grid', points: ring.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') });
  });
  const axes = pts.map((p) => svg('line', { class: 'axis', x1: c, y1: c, x2: (c + p.ax * R).toFixed(1), y2: (c + p.ay * R).toFixed(1) }));
  const labels = pts.map((p, i) => {
    const lx = c + p.ax * (R + 22);
    const ly = c + p.ay * (R + 18);
    const anchor = Math.abs(p.ax) < 0.2 ? 'middle' : p.ax > 0 ? 'start' : 'end';
    return svg('text', { x: lx.toFixed(1), y: (ly + 3).toFixed(1), 'text-anchor': anchor }, values[i].label);
  });
  const desc = values.map((v) => `${v.label}: ${Math.round(v.value * 100)}%`).join(', ');
  return svg('svg', { class: 'radar', viewBox: `-30 -10 ${size + 60} ${size + 20}`, role: 'img', 'aria-label': `${title}. ${desc}` },
    ...rings,
    ...axes,
    svg('polygon', { class: 'area', points: pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') }),
    ...pts.map((p) => svg('circle', { class: 'dot', cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: 2.6 })),
    ...labels,
  );
}

export function renderBars(items) {
  return h('ul', { class: 'bars' },
    items.map((it, i) => h('li', {},
      h('div', { class: 'bar__label' }, h('span', {}, it.label), h('span', {}, `${Math.round(it.value * 100)}%`)),
      h('div', { class: 'bar__track', role: 'presentation' },
        h('div', { class: 'bar__fill', style: { width: `${Math.max(2, it.value * 100)}%`, animationDelay: `${i * 70}ms` } })),
    )));
}

export function renderConfidenceRing(score) {
  const r = 38;
  const circ = 2 * Math.PI * r;
  return svg('svg', { class: 'confidence__ring', viewBox: '0 0 88 88', 'aria-hidden': 'true' },
    svg('circle', { class: 'bg', cx: 44, cy: 44, r }),
    svg('circle', { class: 'fg', cx: 44, cy: 44, r, 'stroke-dasharray': circ.toFixed(2), 'stroke-dashoffset': (circ * (1 - score)).toFixed(2) }),
    svg('text', { x: 44, y: 45 }, `${Math.round(score * 100)}`),
  );
}
