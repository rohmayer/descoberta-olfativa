/**
 * Extração de FATOS de páginas de produto de perfumaria (docs/CURATION-POLICY.md).
 * Lê só blocos rotulados: pirâmide (saída/coração/fundo), lista de notas, família olfativa, concentração e
 * público declarado. Texto corrido (descrição de venda), avaliações e composição INCI são ignorados.
 */
import { normalize } from '../../js/utils/text.js';
import { concentrationFromLabel } from '../../js/utils/concentration.js';

const ENTITIES = (() => {
  const base = { amp: '&', nbsp: ' ', quot: '"', apos: "'", rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', middot: '·', ndash: '–', mdash: '—', rarr: '→', bull: '•', raquo: '»', laquo: '«', hellip: '…', szlig: 'ß', ordm: 'º', ordf: 'ª', deg: '°', reg: '®', trade: '™', copy: '©' };
  const marks = { acute: '\u0301', grave: '\u0300', circ: '\u0302', tilde: '\u0303', uml: '\u0308', cedil: '\u0327', ring: '\u030a' };
  for (const l of 'aeiouyncAEIOUYNC') for (const [k, mark] of Object.entries(marks)) base[`${l}${k}`] = `${l}${mark}`.normalize('NFC');
  return base;
})();

/** HTML → linhas de texto (sem scripts, estilos e marcação). */
export function htmlToLines(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|td|span|strong|b)>/gi, '\n')
    .replace(/<[^>]+>/g, '\n')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"')
    .replace(/&([a-z]+);/gi, (m, e) => ENTITIES[e] ?? ENTITIES[e.toLowerCase()] ?? m)
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
}

const STAGES = [
  ['top', /^(?:notas?\s+(?:de\s+)?|na\s+|no\s+|a\s+|ao\s+)?(?:topo|saida|cabeca|abertura|notas? altas?|top(?: notes?)?|head(?: notes?)?)\b/],
  ['heart', /^(?:notas?\s+(?:de\s+)?|no\s+|na\s+|ao\s+)?(?:corpo|coracao|meio|heart(?: notes?)?|middle(?: notes?)?)\b/],
  ['base', /^(?:notas?\s+(?:de\s+)?|no\s+|na\s+|ao\s+)?(?:fundo|base(?: notes?)?|bottom(?: notes?)?)\b/],
  ['flat', /^(?:notas?(?: olfativas?)?|principais notas(?: olfativas)?|notes|fragrance notes)\b/],
];
const FAMILY = /^(?:familia(?: olfativa)?|classificacao olfativa|olfactory family|fragrance family)\b/;
const PERFUMER = /^(?:perfumista|perfumer|nariz)\b/;
const STOP = /^(?:main accords|acordes principais|principais acordes|accords|size|tamanho|ficha tecnica|compartilh|quando usar|desempenho|fixacao|projecao|composicao|composition|ingredientes|ingredients|volumetria|volume|modo de uso|como usar|aviso|o que nossos|avaliac|descricao|sobre|precaucoes|advertencia|conteudo|validade|frete|pagamento|compartilhe|calcular)/;

export const splitNotes = (s) => s
  // "Iso E Super" é um material só: protegido antes de separar por " e ".
  .replace(/\biso\s+e\s+super\b/gi, 'Iso§Super')
  .split(/\s*(?:,|·|•|;|\||\/|\s\+\s|\se\s|\sand\s|\s&\s)\s*/i)
  .map((x) => x.replace(/Iso§Super/g, 'Iso E Super').replace(/^[-–—:.\s]+|[-–—:.\s]+$/g, '').replace(/^(?:e|and|com|with)\s+/i, '').trim())
  .filter((x) => x && x.length <= 40 && !/\d{2,}/.test(x) && x.split(' ').length <= 5 && !/[→»…]|^(conhecer|ver|veja|saiba|comprar|adicionar|compartilhar|description|descri[cç][aã]o|ficha t[eé]cnica|r[oó]tulo|size|tamanho|estilo|perfume|deo parfum|eau de)\b/i.test(x));

/** Extrai fatos rotulados de uma lista de linhas. */
// Rótulos explícitos que algumas lojas escrevem na MESMA linha ("Família Olfativa: X Topo: a, b Corpo: c Fundo: d").
const INLINE_LABEL = /(?:fam[ií]lia olfativa|notas? de (?:topo|sa[ií]da|cabe[cç]a|cora[cç][aã]o|corpo|fundo|base)|topo|sa[ií]da|cora[cç][aã]o|corpo|fundo)\s*:/giu;
/** Quebra uma linha em várias quando ela traz dois ou mais rótulos explícitos de família/etapa. */
export function splitInlineLabels(line) {
  const hits = [...line.matchAll(INLINE_LABEL)].filter((m) => m.index === 0 || /[\s.;,]/.test(line[m.index - 1]));
  if (hits.length < 2) return [line];
  const parts = [];
  let start = 0;
  for (const m of hits) { if (m.index > start) parts.push(line.slice(start, m.index)); start = m.index; }
  parts.push(line.slice(start));
  return parts.map((x) => x.trim()).filter(Boolean);
}

export function parseProductText(rawLines) {
  const lines = rawLines.flatMap(splitInlineLabels);
  const out = { top: [], heart: [], base: [], flat: [], familyLabel: null, concentrationLabel: null, audience: null, perfumers: [] };
  let current = null; let budget = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/^[•·\-–—*>\s]+/, '');
    const n = normalize(line).replace(/[:\-–—]+$/, '').trim();
    // Rótulo e valores separados por ":" ou por travessão ("TOP NOTES – Bergamot, …").
    const sep = /^([^:–—]{2,40}?)\s*(?::|\s[–—-]\s)\s*(.*)$/.exec(line);
    if (STOP.test(n)) { current = null; continue; }
    if (PERFUMER.test(n)) {
      const after = sep ? sep[2].trim() : '';
      const val = after || (lines[i + 1] && lines[i + 1].length <= 60 && !/[.!?]/.test(lines[i + 1]) ? lines[i + 1] : '');
      if (val && !out.perfumers.length) out.perfumers = val.split(/\s*(?:,|\se\s|&|\sand\s)\s*/).map((x) => x.trim()).filter((x) => x && x.split(' ').length <= 4);
      current = null; continue;
    }
    if (FAMILY.test(n)) {
      const after = sep ? sep[2].trim() : '';
      const val = after || (lines[i + 1] && lines[i + 1].length <= 50 ? lines[i + 1] : '');
      if (val && !out.familyLabel) out.familyLabel = val.split(/\s[–—-]\s/)[0].replace(/\s*[|/]\s*/g, ' ').trim();
      current = null; continue;
    }
    const stage = STAGES.find(([, re]) => re.test(n));
    if (stage && line.length <= 300) {
      const [key] = stage;
      const values = sep && STAGES.find(([, re]) => re.test(normalize(sep[1]))) ? splitNotes(sep[2]) : [];
      // "Notas olfativas" sozinho é título de seção; só vira lista se trouxer valores.
      if (key === 'flat' && !values.length && !sep) { current = null; continue; }
      if (values.length) out[key].push(...values);
      current = values.length ? null : key; budget = 2;
      continue;
    }
    if (current && budget > 0) {
      if (line.length > 160 || /[.!?]\s+\S/.test(line)) { current = null; continue; }
      out[current].push(...splitNotes(line));
      budget--;
      if (!budget) current = null;
      continue;
    }
    if (!out.concentrationLabel && line.length <= 32) {
      const c = concentrationFromLabel(line.replace(/^concentra[cç][aã]o:\s*/i, ''));
      if (c) out.concentrationLabel = line.replace(/^concentra[cç][aã]o:\s*/i, '');
    }
    if (!out.audience && line.length <= 40) {
      const m = /^(?:fragr[aâ]ncia|perfume|p[uú]blico)\s*:?\s*(masculin|feminin|unissex|unisex)/i.exec(line);
      if (m) out.audience = /^masc/i.test(m[1]) ? 'masculino' : /^fem/i.test(m[1]) ? 'feminino' : 'unissex';
    }
  }
  for (const k of ['top', 'heart', 'base', 'flat']) out[k] = [...new Set(out[k])];
  // Produto capilar/corporal (pantenol, silicone, babosa…): não é perfume.
  out.cosmeticHints = lines.some((l) => /\b(d-?pantenol|silicone|aloe vera|queratina|zero [aá]lcool|sem [aá]lcool|hidrata[cç][aã]o)\b/i.test(l));
  // Uma lista "flat" só vale quando não há pirâmide.
  if (out.top.length || out.heart.length || out.base.length) out.flat = [];
  return out;
}

const NON_PERFUME = /\b(kit|combo|body ?lotion|lotion|desodorante corporal|colecao|\d+ fragrancias|mini|body ?splash|hidratante|lo[cç][aã]o|sabonete|creme|[oó]leo|vela|difusor|home ?spray|aromatizador|refil|necessaire|amostra|amostras|miniatura|mini perfumes?|travel size|duo|trio|experi[eê]ncia|caixa|sacola|presente|gift|cart[aã]o|vale|capilar|cabelo|cabelos|hair|mist|body mist|shower|gel|shampoo|condicionador|esfoliante|desodorante (?:roll|aerosol|antitranspirante)|antitranspirante|perfume de ambiente|[aá]gua perfumada para roupas|cupom|chaveiro|porta)\b/i;

/** É um perfume (e não kit, cosmético ou acessório)? */
export function isPerfumeProduct({ title = '', url = '', productType = '', tags = [], facts }) {
  const text = `${title} ${productType} ${(tags || []).join(' ')}`;
  if (NON_PERFUME.test(normalize(text)) || NON_PERFUME.test(normalize(decodeURIComponent(url).replace(/[-/]/g, ' ')))) return false;
  if (facts?.cosmeticHints) return false;
  const hasFacts = facts && (facts.top.length || facts.heart.length || facts.base.length || facts.flat.length || facts.familyLabel);
  return Boolean(hasFacts || /perfum|parfum|col[oô]nia|eau de|extrait|elixir/i.test(`${text} ${url}`));
}

const CONC_IN_NAME = /\b(deo[- ]parfum|deo[- ]col[oô]nia|desodorante col[oô]nia|eau de parfum|eau de toilette|eau de cologne|extrait de parfum|extrait|elixir|parfum|edp|edt)\b/i;
const ABBR = { edp: 'Eau de Parfum', edt: 'Eau de Toilette' };

/** Nome limpo do produto, concentração e público quando estão no título. */
export function cleanProductName(title, brand) {
  let t = String(title || '');
  let audience = null;
  const aud = /\b(?:perfume|fragr[aâ]ncia|deo parfum|col[oô]nia)?\s*(masculin[oa]|feminin[oa]|unissex)\b/i.exec(t);
  if (aud) audience = /^masc/i.test(aud[1]) ? 'masculino' : /^fem/i.test(aud[1]) ? 'feminino' : 'unissex';
  t = t.replace(/\s*[-–|:]?\s*(?:inspira[cç][aã]o|refer[eê]ncia)\s+olfativa\b.*$/i, '');
  t = t.replace(/^\s*(?:lan[cç]amento|novo|nova|pr[eé]-venda)\s*[-–:]\s*/i, '');
  t = t.replace(/\b\d+(?:[.,]\d+)?\s*ml\b(?:\s*\/\s*\d+(?:[.,]\d+)?\s*ml\b)*/gi, '');
  t = t.replace(/\b(?:perfume|fragr[aâ]ncia)\s+(?:masculin[oa]|feminin[oa]|unissex)\b/gi, '').replace(/\b(?:masculin[oa]|feminin[oa]|unissex)\b/gi, '');
  t = t.replace(/^\s*perfume\s+/i, '');
  let concentrationLabel = null;
  const c = CONC_IN_NAME.exec(t);
  if (c) {
    const label = ABBR[c[1].toLowerCase()] || c[1];
    // "Elixir" faz parte do nome comercial ("One Black Elixir"): registra a concentração sem tirar a palavra.
    if (concentrationFromLabel(label)) { concentrationLabel = label; if (!/^elixir$/i.test(c[1])) t = t.replace(c[0], ''); }
  }
  t = t.replace(/\s*[-–|+:]\s*$/g, '').replace(/^\s*[-–|:]\s*/, '').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
  // Títulos em CAIXA ALTA viram "Título Próprio" (o nome não muda, só a caixa).
  const letters = t.replace(/[^A-Za-zÀ-ÿ]/g, '');
  if (letters.length > 3 && letters.replace(/[^A-ZÀ-Þ]/g, '').length / letters.length > 0.7) {
    t = t.toLowerCase().replace(/(^|[\s\-'’(&/])([a-zà-ÿ])/g, (m, p, c) => p + c.toUpperCase()).replace(/\b(D|L)'([a-z])/gi, (m, a, c) => `${a.toUpperCase()}'${c.toUpperCase()}`);
  }
  // Nome sem a marca no início vira apelido de busca ("Adel Caramel" → "Caramel"); o nome do título é mantido.
  let alias = null;
  if (brand) {
    const b = normalize(brand).split(' ')[0];
    const words = t.split(/\s+/);
    if (words.length > 1 && normalize(words[0]) === b) alias = words.slice(1).join(' ');
  }
  return { name: t, alias, concentrationLabel, audience };
}

/** Inspiração declarada pela própria marca no título ("Inspiração Olfativa: X") ou no endereço. */
export function inspirationFromText(title, url) {
  const t = /(?:inspira[cç][aã]o|refer[eê]ncia)\s+olfativa\s*:?\s*(.+)$/i.exec(String(title || ''));
  if (t) return t[1].replace(/\b\d+\s*ml\b.*$/i, '').trim();
  const u = /(?:inspiracao|referencia)-olfativa-([a-z0-9-]+?)(?:-\d+-?ml)?(?:-[a-z0-9]{5})?\/?$/.exec(String(url || '').split('?')[0]);
  return u ? u[1].replace(/-/g, ' ') : null;
}

/** Bloco de descrição do produto numa página Nuvemshop. */
export function productDescriptionBlock(html, id = '') {
  const byId = id ? html.indexOf(`data-store="product-description-${id}"`) : -1;
  const start = byId >= 0 ? byId : [html.indexOf('id="ns-block-description"'), html.indexOf('data-store="product-description')].filter((i) => i >= 0).sort((x, y) => x - y)[0];
  if (start == null) {
    // Temas personalizados: blocos de conteúdo do lojista ("user-content"), exceto o rodapé institucional.
    const parts = [...html.matchAll(/<div[^>]*class="(?![^"]*footer)[^"]*\buser-content\b[^"]*"[^>]*>([\s\S]*?)<\/div>/g)].map((m) => m[1]);
    return parts.length ? parts.join('\n') : null;
  }
  const rest = html.slice(start + 30);
  const ends = [/id="ns-block-(?!description)/, /data-store="(?:product-recommendations|complementary-products|related-products|product-reviews)/, /<footer\b/]
    .map((re) => { const m = re.exec(rest); return m ? m.index : -1; }).filter((i) => i >= 0);
  return rest.slice(0, ends.length ? Math.min(...ends) : 60000);
}


/**
 * Desempenho DECLARADO pela marca na página do produto (v1.4.5). Hoje reconhece o bloco "Desempenho" da Adel:
 * "Termômetro de fixação" (níveis com "· até Nh", o nível do produto marcado por "◀") e "Projeção" seguida do rótulo.
 * Só devolve o que a página marca explicitamente; nada é deduzido da concentração ou das notas.
 * @returns {{longevity?:{label:string, hoursUpTo?:number}, projection?:{label:string}}|null}
 */
export function parseDeclaredPerformance(lines) {
  const out = {};
  const i = lines.findIndex((l) => /^term[oô]metro de fixa[cç][aã]o$/i.test(l));
  if (i >= 0) {
    for (let j = i + 1; j < Math.min(lines.length, i + 20); j++) {
      const l = lines[j];
      if (!l.startsWith('◀')) continue;
      // "◀" sozinho na linha (rótulo na seguinte) ou "◀ Moderada · até 6h" na mesma linha.
      const rest = l.slice(1).trim();
      const label = (rest ? rest.split('·')[0] : lines[j + 1] || '').trim();
      const hoursLine = rest.includes('·') ? rest : lines[j + (rest ? 1 : 2)] || '';
      const h = /at[ée]\s*(\d{1,2})\s*h\b/i.exec(rest.includes('·') ? rest : hoursLine);
      if (label && label.length <= 20 && !/^·/.test(label)) {
        out.longevity = { label, ...(h ? { hoursUpTo: Number(h[1]) } : {}) };
      }
      break;
    }
  }
  const k = lines.findIndex((l) => /^proje[cç][aã]o$/i.test(l));
  if (k >= 0) {
    const label = (lines[k + 1] || '').trim();
    if (label && label.length <= 20) out.projection = { label };
  }
  return out.longevity || out.projection ? out : null;
}
