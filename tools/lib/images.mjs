/**
 * Validação das imagens de frascos (data/source/images.json).
 *
 * Regras (Fase 3):
 *  - Só imagens com licença aberta compatível, domínio público ou autorização expressa da marca.
 *  - A licença dos dados NÃO cobre imagens: cada imagem tem origem e permissão próprias.
 *  - Proibido Fragrantica (e sua CDN) como origem, direta ou indireta.
 *  - A imagem precisa corresponder ao perfume e à concentração exatos (matchesConcentration: true).
 *  - Arquivos são hospedados no próprio site (assets/bottles/), por desempenho e pela CSP (img-src 'self').
 */

export const IMAGE_LICENSES = new Map([
  ['Domínio público', { attribution: false }],
  ['CC0 1.0', { attribution: false }],
  ['CC BY 2.0', { attribution: true }],
  ['CC BY 3.0', { attribution: true }],
  ['CC BY 4.0', { attribution: true }],
  ['CC BY-SA 2.0', { attribution: true }],
  ['CC BY-SA 3.0', { attribution: true }],
  ['CC BY-SA 4.0', { attribution: true }],
  ['Autorização da marca', { attribution: true, authorization: true }],
]);

const BLOCKED_HOSTS = /(^|\.)(fragrantica\.(com|com\.br|ru|es|fr|de|it|pl|nl|asia)|fimgs\.net)$/i;
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
const httpsHost = (u) => { try { const x = new URL(u); return x.protocol === 'https:' ? x.hostname : null; } catch { return null; } };

/** Valida uma entrada; devolve a lista de erros (vazia se válida). */
export function validateImageEntry(e) {
  const errs = [];
  if (!e || typeof e !== 'object') return ['entrada inválida'];
  if (!e.brand || !e.name) errs.push('brand e name são obrigatórios');
  if (typeof e.src !== 'string' || !/^assets\/bottles\/[a-z0-9-]+\.(jpe?g|png|webp|avif)$/.test(e.src)) errs.push('src deve ser arquivo local em assets/bottles/ (jpg, png, webp ou avif)');
  if (!Number.isInteger(e.width) || !Number.isInteger(e.height) || e.width <= 0 || e.height <= 0) errs.push('width e height devem ser inteiros positivos');
  if (!e.alt || String(e.alt).trim().length < 5) errs.push('alt descritivo é obrigatório');
  const host = httpsHost(e.sourceUrl);
  if (!host) errs.push('sourceUrl deve ser https');
  else if (BLOCKED_HOSTS.test(host)) errs.push('origem proibida: Fragrantica não autorizou o uso de imagens');
  if (e.licenseUrl && !httpsHost(e.licenseUrl)) errs.push('licenseUrl deve ser https');
  const lic = IMAGE_LICENSES.get(e.license);
  if (!lic) errs.push(`licença não aceita: ${e.license}`);
  else {
    if (lic.attribution && (!e.author || !e.attribution)) errs.push('licença exige autor e texto de atribuição');
    if (lic.authorization && !e.authorizationRef) errs.push('autorização da marca exige authorizationRef (registro da autorização)');
  }
  if (e.matchesConcentration !== true) errs.push('a imagem precisa corresponder ao perfume e à concentração exatos (matchesConcentration: true)');
  if (!isDate(e.verifiedAt)) errs.push('verifiedAt (AAAA-MM-DD) é obrigatório');
  return errs;
}

/** Campos publicados no registro do catálogo. */
export function publicImage(e) {
  return {
    src: e.src, width: e.width, height: e.height, alt: e.alt,
    license: e.license, licenseUrl: e.licenseUrl || null, author: e.author || null,
    attribution: e.attribution || null, sourceUrl: e.sourceUrl, verifiedAt: e.verifiedAt,
  };
}
