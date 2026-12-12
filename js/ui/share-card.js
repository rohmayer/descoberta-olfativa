/**
 * Imagem para Instagram Stories (1080 × 1920), gerada localmente em <canvas>.
 * Nenhuma imagem de terceiros é usada: apenas tipografia, linhas e o gráfico do perfil.
 */
import { radarPoints } from './charts.js';

const W = 1080;
const H = 1920;
/* Paleta oficial Terracota Intenso (manual V04, p. 3) e transparências das mesmas cores. */
const C = {
  carvao: '#141414', offwhite: '#F3EBDD', terracota: '#A63212', vibrante: '#E96324', espresso: '#48251D',
  soft: 'rgba(243,235,221,0.72)', faint: 'rgba(243,235,221,0.6)', line: 'rgba(243,235,221,0.3)', grid: 'rgba(243,235,221,0.16)',
  area: 'rgba(233,99,36,0.24)',
};
const SANS = 'Manrope, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = 'Newsreader, Georgia, "Times New Roman", serif';
/* Margem de 80 px em 1080 px (p. 7 e 9). Áreas seguras de Stories: nada essencial nos 220 px do topo
   nem nos 250 px da base (p. 11 e 14). */
const M = 80;
const SAFE_TOP = 220;
const SAFE_BOTTOM = H - 250;

async function ensureFonts() {
  if (!document.fonts?.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`800 120px ${SANS}`),
        document.fonts.load(`600 44px ${SANS}`),
        document.fonts.load(`500 24px ${SANS}`),
        document.fonts.load(`400 36px ${SANS}`),
        document.fonts.load(`italic 500 120px ${SERIF}`),
      ]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* usa as fontes de reserva */
  }
}

/** Texto com espaçamento entre letras (microtexto +220 = 0,22 em), alinhado à esquerda ou à direita. */
function spaced(ctx, text, x, y, spacingEm, align = 'left') {
  const size = parseFloat(ctx.font.match(/(\d+(?:\.\d+)?)px/)?.[1] || 24);
  const spacing = size * spacingEm;
  const chars = [...text];
  const width = chars.reduce((s, ch) => s + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
  let cx = align === 'right' ? x - width : align === 'center' ? x - width / 2 : x;
  const prev = ctx.textAlign;
  ctx.textAlign = 'left';
  for (const ch of chars) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = prev;
  return width;
}

function wrap(ctx, text, maxWidth) {
  const words = String(text || '').split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

/** Maior tamanho (até `start`) em que todas as linhas cabem em `maxWidth`. */
function fitFont(ctx, lines, font, start, maxWidth, min = 56) {
  let size = start;
  ctx.font = font(size);
  while (size > min && lines.some((l) => ctx.measureText(l).width > maxWidth)) {
    size -= 4;
    ctx.font = font(size);
  }
  return size;
}

/** Seta fina (grafismo 01). */
function arrow(ctx, x, y, w, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.moveTo(x + w - 16, y - 14);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w - 16, y + 14);
  ctx.stroke();
  ctx.restore();
}

/**
 * @param {{name, tagline, secondary, axes:Array<{label,value}>, accords:string[], notes:string[], siteLabel, handle}} data
 */
export async function drawShareCard(data) {
  await ensureFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // Fundo escuro: carvão + off-white, vibrante nos destaques (p. 4 e 14).
  ctx.fillStyle = C.carvao;
  ctx.fillRect(0, 0, W, H);

  // Cabeçalho editorial: microtextos e linha divisória.
  let y = SAFE_TOP + 20;
  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = C.vibrante;
  spaced(ctx, 'DESCOBERTA OLFATIVA', M, y, 0.22);
  ctx.fillStyle = C.faint;
  spaced(ctx, 'ROGER MAYER', W - M, y, 0.22, 'right');
  ctx.fillStyle = C.line;
  ctx.fillRect(M, y + 30, W - 2 * M, 2);

  // Rótulo e headline: Manrope 800 + ênfase em Newsreader Italic (última palavra do perfil).
  y += 108;
  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = C.soft;
  spaced(ctx, 'Meu perfil olfativo'.toUpperCase(), M, y, 0.22);

  const words = String(data.name || '').trim().split(/\s+/);
  const last = words.pop() || '';
  ctx.font = `800 112px ${SANS}`;
  const lead = words.length ? wrap(ctx, words.join(' '), W - 2 * M) : [];
  const sansSize = lead.length ? fitFont(ctx, lead, (s) => `800 ${s}px ${SANS}`, 112, W - 2 * M) : 112;
  const serifSize = fitFont(ctx, [last], (s) => `italic 500 ${s}px ${SERIF}`, Math.round(sansSize * 1.08), W - 2 * M);
  y += 40;
  ctx.fillStyle = C.offwhite;
  ctx.font = `800 ${sansSize}px ${SANS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(-0.04 * sansSize).toFixed(1)}px`;
  for (const line of lead) {
    y += Math.round(sansSize * 0.88);
    ctx.fillText(line, M, y);
  }
  y += Math.round(serifSize * (lead.length ? 0.92 : 0.88));
  ctx.fillStyle = C.vibrante;
  ctx.font = `italic 500 ${serifSize}px ${SERIF}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(-0.02 * serifSize).toFixed(1)}px`;
  ctx.fillText(last, M, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // Sublinhado curto (grafismo 12).
  y += 50;
  ctx.fillStyle = C.vibrante;
  ctx.fillRect(M, y, 84, 5);

  // Frase do perfil: Manrope 400.
  y += 22;
  ctx.font = `400 34px ${SANS}`;
  ctx.fillStyle = C.soft;
  for (const line of wrap(ctx, data.tagline || '', W - 2 * M).slice(0, 2)) {
    y += 46;
    ctx.fillText(line, M, y);
  }
  if (data.secondary) {
    y += 50;
    ctx.font = `500 28px ${SANS}`;
    ctx.fillStyle = C.faint;
    ctx.fillText(`Perfil secundário: ${data.secondary}`, M, y);
  }

  // Bloco inferior (posição fixa, acima da área segura da base).
  const footLine = SAFE_BOTTOM - 185;
  const affinityTop = footLine - 170;

  // Radar: ocupa o espaço entre o texto e as afinidades.
  const radarTop = y + 60;
  const radarBottom = affinityTop - 80;
  const R = Math.max(120, Math.min(215, (radarBottom - radarTop) / 2 - 10));
  const cy = (radarTop + radarBottom) / 2;
  const cx = W / 2;
  const values = data.axes;
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 2;
  for (const k of [0.25, 0.5, 0.75, 1]) {
    const ring = radarPoints(values.map(() => ({ value: k })), cx, cy, R, 0);
    ctx.beginPath();
    ring.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
  }
  const pts = radarPoints(values, cx, cy, R);
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + p.ax * R, cy + p.ay * R);
    ctx.stroke();
  });
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = C.area;
  ctx.fill();
  ctx.strokeStyle = C.vibrante;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = C.vibrante;
  pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); });

  ctx.font = `500 26px ${SANS}`;
  ctx.fillStyle = C.offwhite;
  pts.forEach((p, i) => {
    const lx = cx + p.ax * (R + 30);
    const ly = cy + p.ay * (R + 30) + 9;
    ctx.textAlign = Math.abs(p.ax) < 0.2 ? 'center' : p.ax > 0 ? 'left' : 'right';
    ctx.fillText(values[i].label, lx, ly);
  });
  ctx.textAlign = 'left';

  // Afinidades: microtexto + Manrope 600; notas em Manrope 400.
  let ty = affinityTop;
  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = C.vibrante;
  spaced(ctx, 'PRINCIPAIS AFINIDADES', M, ty, 0.22);
  ty += 60;
  ctx.fillStyle = C.offwhite;
  const accords = data.accords.join(' · ');
  const accSize = fitFont(ctx, [accords], (s) => `600 ${s}px ${SANS}`, 46, W - 2 * M, 30);
  ctx.font = `600 ${accSize}px ${SANS}`;
  ctx.fillText(accords, M, ty);
  if (data.notes.length) {
    ty += 50;
    ctx.fillStyle = C.soft;
    ctx.font = `400 32px ${SANS}`;
    ctx.fillText(wrap(ctx, `Notas: ${data.notes.join(', ')}`, W - 2 * M)[0] || '', M, ty);
  }

  // Rodapé: linha divisória, convite, endereço e assinatura com seta fina (p. 12 e 14).
  ctx.fillStyle = C.line;
  ctx.fillRect(M, footLine, W - 2 * M, 2);
  ctx.font = `400 36px ${SANS}`;
  ctx.fillStyle = C.soft;
  ctx.fillText('Descubra o seu em', M, footLine + 62);
  ctx.font = `600 36px ${SANS}`;
  ctx.fillStyle = C.offwhite;
  ctx.fillText(data.siteLabel, M, footLine + 110);
  ctx.font = `500 24px ${SANS}`;
  ctx.fillStyle = C.offwhite;
  spaced(ctx, String(data.handle || '').toUpperCase(), M, SAFE_BOTTOM - 10, 0.22);
  arrow(ctx, W - M - 84, SAFE_BOTTOM - 19, 84, C.vibrante);

  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    if (canvas.toBlob) canvas.toBlob((b) => resolve(b), 'image/png');
    else resolve(null);
  });
}
