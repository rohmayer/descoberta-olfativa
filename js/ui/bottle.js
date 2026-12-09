/**
 * Miniatura do frasco. Só exibe imagens registradas em data/source/images.json
 * (licença ou autorização verificada, perfume e concentração exatos). Sem imagem
 * autorizada — ou se o arquivo falhar ao carregar — mostra um placeholder neutro.
 * A imagem nunca é cortada nem distorcida (object-fit: contain em caixa fixa).
 */
import { h, svg } from '../utils/dom.js';
import { APP_CONFIG } from '../config.js';

/** Fotos de frascos ligadas? (APP_CONFIG.features.bottleImages) */
export const imagesEnabled = () => Boolean(APP_CONFIG.features?.bottleImages);

const placeholder = () => svg('svg', { viewBox: '0 0 24 32', 'aria-hidden': 'true', focusable: 'false' },
  svg('path', { d: 'M9 2h6v3H9z M10 5h4v3h-4z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.2', 'stroke-linejoin': 'round' }),
  svg('rect', { x: '4', y: '8', width: '16', height: '21', rx: '3', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.2' }),
  svg('path', { d: 'M8 19h8', stroke: 'currentColor', 'stroke-width': '1', opacity: '.6' }));

/** Aceita o objeto `image` do registro completo ou o `src` do índice de busca. */
export function imageSrc(image) {
  const src = typeof image === 'string' ? image : image?.src;
  return typeof src === 'string' && /^assets\/bottles\/[a-z0-9-]+\.(jpe?g|png|webp|avif)$/.test(src) ? src : null;
}

/**
 * @param {object|string|null} image
 * @param {{ size?: 'sm'|'md'|'lg', alt?: string }} opts
 */
export function bottle(image, { size = 'md', alt = '' } = {}) {
  // Fotos desligadas: nada é renderizado (nem placeholder) e nenhuma imagem é baixada.
  if (!imagesEnabled()) return null;
  const src = imageSrc(image);
  const cls = `bottle bottle--${size}${src ? ' bottle--img' : ''}`;
  if (!src) return h('span', { class: cls, 'data-placeholder': 'true' }, placeholder());
  const box = h('span', { class: cls });
  const img = h('img', {
    src, loading: 'lazy', decoding: 'async',
    width: typeof image === 'object' ? image.width : null, height: typeof image === 'object' ? image.height : null,
    onerror: () => { box.classList.remove('bottle--img'); box.dataset.placeholder = 'true'; box.replaceChildren(placeholder()); },
  });
  img.setAttribute('alt', (typeof image === 'object' && image?.alt) || alt || ''); // sempre presente
  box.append(img);
  return box;
}

/** Crédito curto quando a licença pede atribuição (ou como cortesia para domínio público). */
export function bottleCredit(image) {
  if (!imagesEnabled()) return null;
  if (!image || typeof image !== 'object' || !imageSrc(image) || !image.attribution) return null;
  return h('p', { class: 'bottle-credit' },
    image.sourceUrl ? h('a', { href: image.sourceUrl, target: '_blank', rel: 'noopener noreferrer' }, image.attribution) : image.attribution);
}
