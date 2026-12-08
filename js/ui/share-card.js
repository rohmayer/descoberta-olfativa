/**
 * Imagem para Instagram Stories (1080 × 1920), gerada localmente em <canvas>.
 * Nenhuma imagem de terceiros é usada: apenas tipografia, linhas e o gráfico do perfil.
 */
import { radarPoints } from './charts.js';

const W = 1080;
const H = 1920;
const C = { ink: '#101210', ink2: '#141816', gold: '#C8AC7D', paper: '#F5F2EB', muted: 'rgba(245,242,235,0.62)', line: 'rgba(200,172,125,0.35)' };
const SERIF = '"Cormorant Garamond", "Cormorant", Garamond, "Times New Roman", serif';
const SANS = 'Manrope, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

async function ensureFonts() {
  if (!document.fonts?.load) return;
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`400 120px ${SERIF}`),
        document.fonts.load(`italic 400 60px ${SERIF}`),
        document.fonts.load(`500 30px ${SANS}`),
      ]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch {
    /* usa fontes do sistema */
  }
}

function spaced(ctx, text, x, y, spacing) {
  // letter-spacing manual (compatível com Safari antigo)
  const chars = [...text];
  const width = chars.reduce((s, ch) => s + ctx.measureText(ch).width, 0) + spacing * (chars.length - 1);
  let cx = x - width / 2;
  for (const ch of chars) {
    ctx.fillText(ch, cx + ctx.measureText(ch).width / 2, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

function wrap(ctx, text, maxWidth) {
  const words = text.split(' ');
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

function fitFont(ctx, text, weight, family, start, maxWidth, min = 60) {
  let size = start;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > min && ctx.measureText(text).width > maxWidth) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  return size;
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
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Fundo
  const bg = ctx.createRadialGradient(W / 2, 520, 80, W / 2, 760, 1300);
  bg.addColorStop(0, '#1a221d');
  bg.addColorStop(0.55, C.ink2);
  bg.addColorStop(1, C.ink);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Moldura
  ctx.strokeStyle = C.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(54, 54, W - 108, H - 108);

  // Assinatura
  ctx.fillStyle = C.gold;
  ctx.font = `500 30px ${SANS}`;
  spaced(ctx, 'ROGER MAYER', W / 2, 190, 14);
  ctx.fillStyle = C.muted;
  ctx.font = `500 26px ${SANS}`;
  spaced(ctx, 'DESCOBERTA OLFATIVA', W / 2, 240, 9);

  ctx.fillStyle = C.gold;
  ctx.fillRect(W / 2 - 40, 290, 80, 2);

  // Título
  ctx.fillStyle = C.muted;
  ctx.font = `italic 400 52px ${SERIF}`;
  ctx.fillText('Meu perfil olfativo', W / 2, 380);

  ctx.fillStyle = C.paper;
  const nameLines = (() => {
    ctx.font = `400 124px ${SERIF}`;
    const lines = wrap(ctx, data.name, W - 220);
    if (lines.length > 2) return [data.name];
    return lines;
  })();
  let y = 500;
  for (const line of nameLines) {
    fitFont(ctx, line, 400, SERIF, 116, W - 200);
    ctx.fillText(line, W / 2, y);
    y += 112;
  }

  ctx.fillStyle = C.gold;
  ctx.font = `italic 400 42px ${SERIF}`;
  for (const line of wrap(ctx, data.tagline || '', W - 260).slice(0, 2)) {
    ctx.fillText(line, W / 2, y - 6);
    y += 52;
  }
  if (data.secondary) {
    ctx.fillStyle = C.muted;
    ctx.font = `500 28px ${SANS}`;
    ctx.fillText(`Perfil secundário: ${data.secondary}`, W / 2, y + 14);
    y += 50;
  }

  // Radar (tamanho ajustado ao espaço restante entre o título e o rodapé)
  const R = Math.max(160, Math.min(240, (H - 700 - y) / 2));
  const cy = y + 70 + R;
  const values = data.axes;
  ctx.strokeStyle = 'rgba(245,242,235,0.14)';
  ctx.lineWidth = 1.5;
  for (const k of [0.25, 0.5, 0.75, 1]) {
    const ring = radarPoints(values.map(() => ({ value: k })), W / 2, cy, R, 0);
    ctx.beginPath();
    ring.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.stroke();
  }
  const pts = radarPoints(values, W / 2, cy, R);
  pts.forEach((p) => {
    ctx.beginPath();
    ctx.moveTo(W / 2, cy);
    ctx.lineTo(W / 2 + p.ax * R, cy + p.ay * R);
    ctx.stroke();
  });
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fillStyle = 'rgba(200,172,125,0.24)';
  ctx.fill();
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = C.gold;
  pts.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill(); });

  ctx.font = `500 27px ${SANS}`;
  ctx.fillStyle = C.paper;
  pts.forEach((p, i) => {
    const lx = W / 2 + p.ax * (R + 40);
    const ly = cy + p.ay * (R + 34) + 10;
    ctx.textAlign = Math.abs(p.ax) < 0.2 ? 'center' : p.ax > 0 ? 'left' : 'right';
    ctx.fillText(values[i].label, lx, ly);
  });
  ctx.textAlign = 'center';

  // Afinidades
  let ty = cy + R + 120;
  ctx.fillStyle = C.gold;
  ctx.font = `500 26px ${SANS}`;
  spaced(ctx, 'PRINCIPAIS AFINIDADES', W / 2, ty, 7);
  ctx.fillStyle = C.paper;
  ctx.font = `400 48px ${SERIF}`;
  ty += 66;
  for (const line of wrap(ctx, data.accords.join(' · '), W - 220).slice(0, 1)) {
    ctx.fillText(line, W / 2, ty);
    ty += 56;
  }
  if (data.notes.length) {
    ctx.fillStyle = C.muted;
    ctx.font = `italic 400 38px ${SERIF}`;
    for (const line of wrap(ctx, `Notas: ${data.notes.join(', ')}`, W - 240).slice(0, 1)) {
      ctx.fillText(line, W / 2, ty + 4);
    }
  }

  // Rodapé
  ctx.fillStyle = C.gold;
  ctx.fillRect(W / 2 - 40, H - 300, 80, 2);
  ctx.fillStyle = C.paper;
  ctx.font = `400 40px ${SERIF}`;
  ctx.fillText('Descubra o seu em', W / 2, H - 230);
  ctx.font = `500 32px ${SANS}`;
  ctx.fillStyle = C.gold;
  ctx.fillText(data.siteLabel, W / 2, H - 180);
  ctx.fillStyle = C.muted;
  ctx.font = `500 30px ${SANS}`;
  ctx.fillText(data.handle, W / 2, H - 120);

  return canvas;
}

export function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    if (canvas.toBlob) canvas.toBlob((b) => resolve(b), 'image/png');
    else resolve(null);
  });
}
