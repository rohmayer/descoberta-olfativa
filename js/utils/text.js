/**
 * Utilitários de texto: normalização, tokenização, distância de edição e escape.
 * Módulo puro (sem DOM) — usado no navegador, nos testes e no build do catálogo.
 */

/** Remove acentos, caixa e pontuação, preservando letras e números. */
export function normalize(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’`´]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function tokenize(value) {
  const n = normalize(value);
  return n ? n.split(' ') : [];
}

/** Identificador estável a partir de texto livre. */
export function slugify(value) {
  return normalize(value).replace(/\s+/g, '-');
}

/**
 * Distância de Damerau-Levenshtein (transposição adjacente) com limite.
 * Retorna max+1 assim que a distância ultrapassa o limite (curto-circuito).
 */
export function editDistance(a, b, max = 2) {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev2 = null;
  let prev = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    const cur = new Array(lb + 1);
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prev2[j - 2] + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = cur;
  }
  return prev[lb];
}

/** Tolerância de erros proporcional ao tamanho da palavra digitada. */
export function typoBudget(token) {
  if (token.length <= 3) return 0;
  if (token.length <= 6) return 1;
  return 2;
}

const HTML_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escapa texto para inserção segura em HTML (defesa contra XSS). */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

/** Limita e limpa texto digitado pelo usuário. */
export function sanitizeInput(value, maxLength = 120) {
  return String(value ?? '')
    .replace(/[\u0000-\u001f\u007f<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/** Junta itens em português: "a, b e c". */
export function joinPt(items) {
  const list = items.filter(Boolean);
  if (list.length <= 1) return list.join('');
  return `${list.slice(0, -1).join(', ')} e ${list[list.length - 1]}`;
}

export function capitalize(value) {
  const s = String(value ?? '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
