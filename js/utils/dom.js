/**
 * Helpers de DOM. Conteúdo dinâmico é sempre inserido como texto (textContent),
 * nunca como HTML — proteção estrutural contra XSS.
 */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/**
 * Cria um elemento. Atributos `on*` recebem funções; `class`, `dataset`, `style` (objeto) e
 * booleanos são tratados; filhos podem ser string, número, Node, array ou null.
 */
export function h(tag, attrs = {}, ...children) {
  const el = tag === 'svg' || attrs.__svg ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false || k === '__svg') continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.setAttribute('class', v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'href' || k === 'src') el.setAttribute(k, safeUrl(v));
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

export function svg(tag, attrs = {}, ...children) {
  return h(tag, { ...attrs, __svg: true }, ...children);
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Permite apenas http(s), mailto, caminhos relativos, âncoras e blobs/data de imagem gerados localmente. */
export function safeUrl(url) {
  const s = String(url ?? '');
  if (/^(https?:|mailto:|#|\.{0,2}\/|blob:|data:image\/(png|jpeg);)/i.test(s) || /^[\w./-]+$/.test(s)) return s;
  return '#';
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function replace(el, ...children) {
  clear(el);
  append(el, children);
  return el;
}

/** Anuncia mensagens para leitores de tela. */
export function announce(message) {
  const live = document.getElementById('sr-live');
  if (!live) return;
  live.textContent = '';
  setTimeout(() => { live.textContent = message; }, 30);
}

export function debounce(fn, ms) {
  let t;
  const d = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  d.cancel = () => clearTimeout(t);
  return d;
}
