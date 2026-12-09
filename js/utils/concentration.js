/**
 * Concentrações do catálogo, incluindo as denominações comerciais brasileiras.
 *
 * "Deo Parfum" e "Deo Colônia" são categorias comerciais declaradas pelas marcas (Avatim, LAB 8,
 * Natura, O Boticário, Eudora, L'Occitane au Brésil…). Não equivalem oficialmente a Eau de Parfum nem a
 * Eau de Cologne e NUNCA são convertidas para elas: o rótulo da marca é preservado. Na estimativa de
 * presença, não têm peso próprio (o algoritmo usa o valor neutro), porque a marca não declara o teor.
 */
import { normalize } from './text.js';

export const CONCENTRATION_IDS = Object.freeze([
  'eau-de-cologne', 'deo-colonia', 'eau-de-toilette', 'deo-parfum', 'eau-de-parfum', 'parfum', 'extrait', 'elixir',
]);
export const CONCENTRATIONS = new Set(CONCENTRATION_IDS);

const LABEL_PATTERNS = [
  [/^(deo|desodorante)[ -]?parfum$|^desodorante perfume$/, 'deo-parfum'],
  [/^(deo|desodorante)[ -]?colonia$/, 'deo-colonia'],
  [/^(eau de parfum|edp)$/, 'eau-de-parfum'],
  [/^(eau de toilette|edt)$/, 'eau-de-toilette'],
  [/^(eau de cologne|edc)$/, 'eau-de-cologne'],
  [/^(extrait de parfum|extrait|extrato|extrait parfum)$/, 'extrait'],
  [/^parfum$/, 'parfum'],
  [/^elixir$/, 'elixir'],
];

/**
 * Converte o rótulo de concentração de uma fonte no id do catálogo, ou null se não for reconhecido
 * ("Desodorante colônia" → "deo-colonia"; "Deo Parfum" → "deo-parfum"; "eau-de-parfum" → "eau-de-parfum").
 * Rótulos desconhecidos não são adivinhados.
 */
export function concentrationFromLabel(label) {
  if (label == null || label === '') return null;
  if (CONCENTRATIONS.has(label)) return label;
  const n = normalize(String(label)).replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [re, id] of LABEL_PATTERNS) if (re.test(n)) return id;
  return null;
}
