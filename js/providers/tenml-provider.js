/**
 * Provedor 10ML Fragrance Index (consulta ao vivo).
 *
 * Documentação: https://10ml.com/perfume-api · Termos: https://mcp.10ml.com/terms (07/11/2026)
 * Situação verificada em 09/12/2026:
 *  - gratuita, sem chave, somente leitura, CORS aberto (Access-Control-Allow-Origin: *);
 *  - uso comercial permitido e gratuito; é permitido guardar em cache os resultados obtidos;
 *  - condição: crédito visível "Data: 10ML Fragrance Index" com link para https://10ml.com/perfume-api
 *    onde quer que os dados apareçam;
 *  - sem limite fixo de requisições: ritmo moderado e aviso prévio (contact@10ml.com) antes de grande volume;
 *  - conteúdo editorial curado pelos editores da 10ML; não há fotos de frascos na API.
 *
 * Os dados NÃO são copiados para o repositório público (os termos autorizam cache, não redistribuição
 * de toda a base): o app consulta a API quando a base local não encontra o perfume.
 */
import { DataProvider } from './base-provider.js';
import { fetchJson, createCache, createLimiter } from '../utils/http.js';
import { normalize } from '../utils/text.js';
import { normalizePerformance } from '../services/performance.js';

export const TENML_CREDIT = { text: 'Data: 10ML Fragrance Index', url: 'https://10ml.com/perfume-api' };

const CONCENTRATIONS = {
  edp: 'eau-de-parfum', 'eau de parfum': 'eau-de-parfum', edt: 'eau-de-toilette', 'eau de toilette': 'eau-de-toilette',
  edc: 'eau-de-cologne', 'eau de cologne': 'eau-de-cologne', cologne: 'eau-de-cologne', parfum: 'parfum', extrait: 'extrait',
  'extrait de parfum': 'extrait', elixir: 'elixir',
};
/** Família da 10ML ("Spicy amber" = âmbar com modificador especiado) → família da taxonomia própria. */
const FAMILY_WORDS = {
  amber: 'ambarada', oriental: 'ambarada', resinous: 'ambarada', woody: 'amadeirada', wood: 'amadeirada', chypre: 'amadeirada',
  floral: 'floral', 'white floral': 'floral-branca', aromatic: 'verde-aromatica', fougere: 'verde-aromatica', green: 'verde-aromatica',
  herbal: 'verde-aromatica', gourmand: 'gourmand', sweet: 'gourmand', citrus: 'citrica', spicy: 'especiada', fruity: 'frutada',
  powdery: 'atalcada', musky: 'almiscarada', musk: 'almiscarada', leather: 'couro-fumaca', smoky: 'couro-fumaca',
  aquatic: 'aquatica-mineral', marine: 'aquatica-mineral', oud: 'oud',
};
/** Acordes da 10ML → palavras de caráter da taxonomia. */
const ACCORD_CHARACTER = {
  spicy: 'spicy', amber: 'amber', sweet: 'sweet', woody: 'woody', fruity: 'fruity', aromatic: 'herbal', herbal: 'herbal',
  'white floral': 'floral', floral: 'floral', citrus: 'citrusy', marine: 'salty', aquatic: 'fresh', fresh: 'fresh',
  resinous: 'resinous', incense: 'smoky', smoky: 'smoky', leather: 'leathery', powdery: 'powdery', musky: 'musky',
  green: 'green', gourmand: 'sweet', vanilla: 'sweet', creamy: 'creamy', earthy: 'earthy', warm: 'warm', clean: 'clean',
};
const SEASONS = new Set(['spring', 'summer', 'autumn', 'winter']);
const OCCASIONS = {
  daytime: ['dia-a-dia'], casual: ['dia-a-dia'], office: ['trabalho'], evening: ['noite'], 'date night': ['encontros'],
  'special occasion': ['eventos'],
};
const HOUSE_TYPES = { designer: 'designer', niche: 'nicho', 'middle-eastern': 'arabe', indie: 'nicho', celebrity: 'designer' };
/** Dimensão do perfil → filtro da 10ML para pré-selecionar candidatos. */
const DIM_FILTER = {
  fresco: ['style', 'fresh'], citrico: ['style', 'citrusy'], amadeirado: ['style', 'woody'], adocicado: ['style', 'sweet'],
  gourmand: ['style', 'gourmand'], floral: ['style', 'floral'], especiado: ['style', 'spicy'], ambarado: ['accords', 'amber'],
  aromatico: ['accords', 'aromatic'], aquatico: ['style', 'aquatic'], frutado: ['style', 'fruity'], atalcado: ['style', 'powdery'],
  couro: ['style', 'leathery'], oud: ['accords', 'oud'], incensado: ['style', 'smoky'], verde: ['style', 'green'], almiscarado: ['style', 'musky'],
};

const str = (v, max = 160) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const strList = (v, maxItems = 40) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, maxItems).map((x) => x.slice(0, 80).trim()).filter(Boolean) : []);
const validId = (id) => /^[a-z0-9][a-z0-9-]{1,150}$/.test(id);

/** Nome sem o rótulo de concentração ("Sauvage Eau de Toilette" e "Shalimar EDP" → "sauvage", "shalimar"). */
const CONC_WORDS = /\b(?:eau de parfum|eau de toilette|eau de cologne|extrait de parfum|edp|edt|edc|parfum|extrait|cologne)\b/g;
export const baseName = (name) => normalize(name).replace(CONC_WORDS, ' ').replace(/\s+/g, ' ').trim();

/** longevity/projection da 10ML (escalas 1–5) → desempenho normalizado, com crédito à fonte. */
export function tenmlPerformance(p) {
  const L = Number.isInteger(p?.longevity) ? p.longevity : null;
  const P = Number.isInteger(p?.projection) ? p.projection : null;
  return normalizePerformance({
    ...(L ? { longevity: { scale: L } } : {}),
    ...(P ? { projection: { scale: P } } : {}),
  }, '10ml');
}

export function tenmlFamily(label) {
  const n = normalize(label);
  if (!n) return null;
  if (FAMILY_WORDS[n]) return FAMILY_WORDS[n];
  if (n.endsWith('white floral')) return 'floral-branca';
  const words = n.split(' ');
  for (let i = words.length - 1; i >= 0; i--) if (FAMILY_WORDS[words[i]]) return FAMILY_WORDS[words[i]];
  return null;
}

export class TenMlProvider extends DataProvider {
  constructor({ baseUrl = 'https://mcp.10ml.com/api/v1', timeoutMs = 7000, enabled = true, useForCandidates = true, ...options } = {}) {
    super({
      id: '10ml',
      label: '10ML Fragrance Index',
      kind: 'remote',
      enabled,
      attribution: TENML_CREDIT,
      permissions: { cache: true, persistentCache: true, redistribution: false },
      ...options,
    });
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    this.useForCandidates = useForCandidates;
    this.cache = createCache({ namespace: '10ml', ttlMs: 6 * 3600_000, persist: true });
    this.limit = createLimiter(2);
    this.failures = 0;
    this.pausedUntil = 0;
  }

  setContext({ taxonomy, model }) {
    this.model = model;
    this.characterWords = new Set(Object.keys(taxonomy.character || {}));
    this.houseCategories = taxonomy.houseCategories || {};
  }

  /** Posicionamento da casa: classificação própria primeiro; senão, o tipo informado pela 10ML. */
  categoryFor(house, type) {
    return this.houseCategories?.[normalize(house)] || HOUSE_TYPES[type] || null;
  }

  isAvailable() {
    return super.isAvailable() && Date.now() >= this.pausedUntil;
  }

  async request(path, params = {}, { signal } = {}) {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
    const url = `${this.baseUrl}${path}${qs.toString() ? `?${qs}` : ''}`;
    const cached = this.cache.get(url);
    if (cached) return cached;
    try {
      const data = await this.limit(() => fetchJson(url, { timeoutMs: this.timeoutMs, signal }));
      if (!data || typeof data !== 'object') throw new Error('Resposta inválida');
      this.failures = 0;
      this.status = 'ready';
      this.cache.set(url, data);
      return data;
    } catch (err) {
      // HTTP 400 é a resposta da 10ML para "não coberto pelo índice" (ex.: casa que ela não cataloga):
      // é uma ausência legítima, não uma falha do serviço, e não deve suspender a fonte.
      // 404 em /perfumes/{nome} é "não está no índice" (resposta {"found":false}): também é ausência legítima.
      if (err.kind === 'http' && (err.status === 400 || err.status === 404)) {
        const empty = { total: 0, results: [], found: false, notCovered: true };
        this.cache.set(url, empty);
        return empty;
      }
      if (err.kind !== 'aborted') {
        this.failures++;
        this.status = 'degraded';
        if (this.failures >= 2) this.pausedUntil = Date.now() + 120_000;
      }
      throw err;
    }
  }

  async search(query, { signal } = {}) {
    const data = await this.request('/perfumes', { q: str(query, 80), limit: 20 }, { signal });
    const list = Array.isArray(data?.results) ? data.results : [];
    const items = list.map((p) => {
      const id = str(p?.id, 150);
      if (!validId(id) || !str(p.name)) return null;
      return {
        id: `10ml:${id}`,
        name: str(p.name),
        brand: str(p.house),
        family: tenmlFamily(p.family),
        category: this.categoryFor(p.house),
        provider: this.id,
        remote: true,
        sourceUrl: TENML_CREDIT.url,
        credit: TENML_CREDIT,
      };
    }).filter(Boolean);
    return { items, total: Number.isFinite(data?.total) ? data.total : items.length, hasMore: false };
  }

  async getById(id, { signal } = {}) {
    const slug = String(id).replace(/^10ml:/, '');
    if (!validId(slug)) return null;
    const data = await this.request(`/perfumes/${encodeURIComponent(slug)}`, { format: 'detailed' }, { signal });
    if (!data?.found || !data.perfume) return null;
    return this.normalizeRecord(data.perfume, data.house_info);
  }

  /** Candidatos para recomendação: até dois filtros pelas dimensões predominantes do perfil. */
  async getCandidates(profile, { signal } = {}) {
    const dims = (profile?.accords || []).filter((d) => DIM_FILTER[d]).slice(0, 2);
    const lists = await Promise.allSettled(dims.map((d) => {
      const [param, value] = DIM_FILTER[d];
      return this.request('/perfumes', { [param]: value, format: 'detailed', limit: 20 }, { signal });
    }));
    const out = [];
    for (const l of lists) {
      if (l.status !== 'fulfilled') continue;
      for (const p of l.value?.results || []) {
        const r = this.normalizeRecord(p, null);
        if (r) out.push(r);
      }
    }
    return out;
  }

  normalizeRecord(p, houseInfo) {
    const id = str(p?.id, 150);
    if (!validId(id) || !str(p.name)) return null;
    const unmatched = new Set();
    const resolve = (names) => {
      const ids = [];
      for (const n of strList(names)) {
        const m = this.model?.resolveNote(n);
        if (m) { if (!ids.includes(m.id)) ids.push(m.id); } else unmatched.add(n);
      }
      return ids;
    };
    const pyr = p.pyramid && typeof p.pyramid === 'object' ? p.pyramid : null;
    const notes = pyr ? { top: resolve(pyr.top), heart: resolve(pyr.heart), base: resolve(pyr.base) } : { top: [], heart: [], base: [] };
    if (!notes.top.length && !notes.heart.length && !notes.base.length) notes.flat = resolve(p.key_notes);
    const audience = { men: 'masculino', women: 'feminino', unisex: 'unissex' }[p.gender] || null;
    const record = {
      id: `10ml:${id}`,
      name: str(p.name),
      brand: str(p.house),
      year: null,
      perfumers: strList(p.perfumers),
      concentration: CONCENTRATIONS[normalize(p.concentration)] || null,
      category: this.categoryFor(p.house, houseInfo?.type),
      audience,
      family: tenmlFamily(p.family),
      subfamily: null,
      character: strList(p.accords).map((a) => ACCORD_CHARACTER[normalize(a)]).filter((w) => w && (!this.characterWords?.size || this.characterWords.has(w))),
      notes,
      unmatchedNotes: [...unmatched],
      seasons: strList(p.seasons).map((s) => s.toLowerCase()).filter((s) => SEASONS.has(s)),
      times: [],
      source: {
        provider: this.id,
        sourceId: id,
        url: TENML_CREDIT.url,
        cite: TENML_CREDIT.text,
        familyLabel: str(p.family),
        verifiedAt: new Date().toISOString().slice(0, 10),
      },
      credit: TENML_CREDIT,
      provenance: { type: 'api-externa', status: pyr ? 'completo' : 'parcial' },
    };
    // Desempenho (informativo, só nos perfis editoriais completos da 10ML): não entra no vetor nem na afinidade.
    const perf = tenmlPerformance(p);
    if (perf) record.performance = perf;
    if (this.model) {
      const f = this.model.vectorize(record);
      const CLIMATE = { summer: 'quente', winter: 'frio', spring: 'ameno', autumn: 'ameno' };
      record.climates = [...new Set(record.seasons.map((s) => CLIMATE[s]))];
      record.occasions = [...new Set(strList(p.occasions).flatMap((o) => OCCASIONS[normalize(o)] || []))];
      record.accords = this.model.topDims(f.vector, 5);
      record.intensity = this.model.estimateIntensity(record, f.vector);
      record.completeness = this.model.completeness(record);
    }
    return record;
  }

  /**
   * Desempenho estimado de um registro de OUTRA fonte (v1.4.5, informativo): procura o mesmo perfume na 10ML
   * (mesma casa, mesmo nome sem o rótulo de concentração e MESMA concentração). Registro sem concentração não
   * recebe dado: o desempenho de uma versão não é atribuído a outra. Sem correspondência segura → null.
   */
  async performanceFor(record, { signal } = {}) {
    if (record?.source?.provider === this.id) return record.performance || null;
    if (!record?.name || !record?.brand || !record.concentration) return null;
    const data = await this.request(`/perfumes/${encodeURIComponent(str(record.name, 80))}`, { house: str(record.brand, 80), format: 'detailed' }, { signal });
    const first = data?.found && data.perfume;
    if (!first || normalize(first.house) !== normalize(record.brand)) return null;
    const base = baseName(record.name);
    const candidates = [first];
    // Outras concentrações do mesmo perfume (ex.: "Sauvage" devolve a EDP; a EDT está em other_versions).
    for (const id of strList(first.other_versions, 6)) {
      if (!validId(id)) continue;
      try {
        const v = await this.request(`/perfumes/${encodeURIComponent(id)}`, { format: 'detailed' }, { signal });
        if (v?.found && v.perfume) candidates.push(v.perfume);
      } catch (err) { if (err.kind === 'aborted') throw err; }
    }
    const same = candidates.filter((p) => normalize(p.house) === normalize(record.brand) && baseName(p.name) === base);
    const match = same.find((p) => CONCENTRATIONS[normalize(p.concentration)] === record.concentration);
    return match ? tenmlPerformance(match) : null;
  }

  externalLink(record) {
    return record?.source?.provider === this.id ? TENML_CREDIT.url : null;
  }
}
