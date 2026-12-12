/**
 * Provedor Scento Perfume API (consulta ao vivo).
 *
 * Documentação: https://www.scento.com/developers/perfume-api
 * Repositório:  https://github.com/Scento-com/perfume-api
 *
 * Situação verificada (docs do repositório oficial, out/2026):
 *  - gratuita, sem chave de API, somente leitura, CORS aberto;
 *  - "Please cache answers, and keep your request rate reasonable" — cache permitido (1 h);
 *  - proibido copiar integralmente para reconstruir um catálogo concorrente;
 *  - atribuição: manter a linha "Scento Perfume API, scento.com" e o link scento_page.
 *
 * Usado como complemento do catálogo local (que é o snapshot aberto CC BY 4.0 da mesma base):
 * só é consultado quando a busca local encontra poucos resultados.
 * Toda resposta é tratada como dado não confiável e normalizada/validada.
 */
import { DataProvider } from './base-provider.js';
import { fetchJson, createCache, createLimiter } from '../utils/http.js';
import { normalize } from '../utils/text.js';

const CONCENTRATION_MAP = {
  'eau de parfum': 'eau-de-parfum', 'eau de toilette': 'eau-de-toilette', 'eau de cologne': 'eau-de-cologne',
  parfum: 'parfum', extrait: 'extrait', 'extrait de parfum': 'extrait', elixir: 'elixir',
};
const TIMES = { day: 'day', evening: 'evening', night: 'night' };
const SEASONS = new Set(['spring', 'summer', 'autumn', 'winter']);

const str = (v, max = 160) => (typeof v === 'string' ? v.slice(0, max).trim() : '');
const strList = (v, maxItems = 40) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(0, maxItems).map((x) => x.slice(0, 80).trim()).filter(Boolean) : []);
const safeUrl = (u) => {
  try {
    const url = new URL(u);
    return url.protocol === 'https:' && url.hostname.endsWith('scento.com') ? url.href : null;
  } catch {
    return null;
  }
};
const slugFromPage = (page) => {
  const u = safeUrl(page);
  if (!u) return null;
  const m = new URL(u).pathname.match(/\/perfumes\/([a-z0-9-]+)\/?$/i);
  return m ? m[1].toLowerCase() : null;
};

export class ScentoProvider extends DataProvider {
  constructor({ baseUrl = 'https://www.scento.com/api/perfume/v1', timeoutMs = 7000, enabled = true, ...options } = {}) {
    super({
      id: 'scento-api',
      label: 'Scento Perfume API',
      kind: 'remote',
      enabled,
      attribution: { text: 'Scento Perfume API, scento.com', url: 'https://www.scento.com/developers/perfume-api' },
      permissions: { cache: true, persistentCache: false, redistribution: false },
      ...options,
    });
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    this.cache = createCache({ namespace: 'scento', ttlMs: 3600_000, persist: true });
    this.limit = createLimiter(2);
    this.failures = 0;
    this.pausedUntil = 0;
  }

  /** Contexto da taxonomia (necessário para normalizar notas e famílias). */
  setContext({ taxonomy, model }) {
    this.model = model;
    this.familyBySource = new Map();
    for (const f of Object.values(taxonomy.families)) for (const s of f.sourceNames || []) this.familyBySource.set(normalize(s), f.id);
    this.characterWords = new Set(Object.keys(taxonomy.character));
    this.houseCategories = taxonomy.houseCategories || {};
  }

  /** Categoria de recomendação pelo posicionamento da casa (nunca pela origem). */
  categoryFor(house) {
    return this.houseCategories?.[normalize(house)] || null;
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
      if (err.kind !== 'aborted') {
        this.failures++;
        this.status = 'degraded';
        // Interrompe temporariamente após falhas seguidas (evita requisições inúteis).
        if (this.failures >= 2) this.pausedUntil = Date.now() + 120_000;
      }
      throw err;
    }
  }

  async search(query, { signal, cursor } = {}) {
    const data = await this.request('/perfumes', { q: str(query, 80), continuation: cursor }, { signal });
    const matches = Array.isArray(data?.detail?.matches) ? data.detail.matches : [];
    const items = matches
      .filter((m) => m && (m.kind === undefined || m.kind === 'perfume'))
      .map((m) => {
        const slug = slugFromPage(m.page);
        if (!slug || !str(m.name)) return null;
        return {
          id: `scento-api:${slug}`,
          name: str(m.name),
          brand: str(m.house),
          family: this.familyBySource?.get(normalize(m.family)) || null,
          category: this.categoryFor(m.house),
          provider: this.id,
          remote: true,
          sourceUrl: safeUrl(m.page),
        };
      })
      .filter(Boolean);
    const total = Number.isFinite(data?.detail?.total) ? data.detail.total : items.length;
    return { items, total, hasMore: Boolean(data?.continuation), cursor: typeof data?.continuation === 'string' ? data.continuation : null };
  }

  async getById(id, { signal } = {}) {
    const slug = String(id).replace(/^scento-api:/, '');
    if (!/^[a-z0-9-]{2,120}$/.test(slug)) return null;
    const data = await this.request(`/perfumes/${slug}`, {}, { signal });
    const d = data?.detail;
    if (!d || d.found === false || !str(d.name)) return null;
    return this.normalizeRecord(slug, d, data);
  }

  normalizeRecord(slug, d, folio) {
    const unmatched = new Set();
    const resolve = (names) => {
      const ids = [];
      for (const n of strList(names)) {
        const m = this.model?.resolveNote(n);
        if (m) { if (!ids.includes(m.id)) ids.push(m.id); } else unmatched.add(n);
      }
      return ids;
    };
    const pyr = d.pyramid && typeof d.pyramid === 'object' ? d.pyramid : {};
    const notes = { top: resolve(pyr.top), heart: resolve(pyr.heart), base: resolve(pyr.base) };
    if (!notes.top.length && !notes.heart.length && !notes.base.length) notes.flat = resolve(Array.isArray(d.notes) ? d.notes : d.signature_materials);
    const wears = d.wears && typeof d.wears === 'object' ? d.wears : {};
    const record = {
      id: `scento-api:${slug}`,
      name: str(d.name),
      brand: str(d.house),
      year: Number.isInteger(d.year) ? d.year : null,
      perfumers: strList(Array.isArray(d.perfumer) ? d.perfumer : d.perfumer ? [d.perfumer] : []),
      concentration: CONCENTRATION_MAP[normalize(d.concentration)] || null,
      category: this.categoryFor(d.house),
      audience: null,
      family: this.familyBySource?.get(normalize(d.family)) || null,
      subfamily: this.familyBySource?.get(normalize(d.subfamily)) || null,
      character: strList(d.character_words).map((w) => w.toLowerCase()).filter((w) => this.characterWords?.has(w)),
      notes,
      unmatchedNotes: [...unmatched],
      seasons: strList(wears.seasons).map((s) => s.toLowerCase()).filter((s) => SEASONS.has(s)),
      times: strList(wears.hours).map((h) => TIMES[h.toLowerCase()]).filter(Boolean),
      source: {
        provider: this.id,
        sourceId: slug,
        url: safeUrl(folio?.scento_page?.url) || `https://www.scento.com/perfumes/${slug}`,
        cite: str(folio?.cite) || this.attribution.text,
        lede: str(folio?.lede, 400),
        verifiedAt: new Date().toISOString().slice(0, 10),
      },
      provenance: { type: 'api-externa' },
    };
    if (this.model) {
      const f = this.model.vectorize(record);
      const CLIMATE = { summer: 'quente', winter: 'frio', spring: 'ameno', autumn: 'ameno' };
      const OCC = { day: ['dia-a-dia', 'trabalho'], evening: ['encontros', 'eventos'], night: ['noite', 'festas'] };
      record.climates = [...new Set(record.seasons.map((s) => CLIMATE[s]))];
      record.occasions = [...new Set(record.times.flatMap((t) => OCC[t]))];
      record.accords = this.model.topDims(f.vector, 5);
      record.intensity = this.model.estimateIntensity(record, f.vector);
      record.completeness = this.model.completeness(record);
    }
    return record;
  }

  externalLink(record) {
    return record?.source?.provider === this.id ? record.source.url : null;
  }
}
