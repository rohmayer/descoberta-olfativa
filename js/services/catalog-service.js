/**
 * Camada de abstração de fornecedores de dados.
 *
 * Fluxo de pesquisa:
 *  1. consulta a base local autorizada (instantânea, funciona offline após o 1º acesso);
 *  2. se houver poucos resultados, consulta fontes externas habilitadas, com timeout,
 *     cancelamento e controle de concorrência;
 *  3. normaliza, elimina duplicados (prioridade para a base local) e pagina.
 *
 * Fluxo de recomendação: cada provedor pré-seleciona candidatos a partir do perfil;
 * o motor de recomendação calcula o ranking final.
 */
import { normalize } from '../utils/text.js';
import { parseQuery, relevanceScore, isExactMatch } from './relevance.js';
import { BRAND_SEARCH_ALIASES } from './search-index.js';

const dedupeKey = (item) => `${normalize(item.brand)}|${normalize(item.name)}|${item.concentration || ''}`;
const looseKey = (item) => `${normalize(item.brand)}|${normalize(item.name)}`;

export class CatalogService {
  constructor({ providers, config }) {
    this.providers = providers; // { local, manual, remote: [], links: [] }
    this.config = config;
  }

  get local() {
    return this.providers.local;
  }

  async init() {
    await this.local.init();
  }

  remoteProviders() {
    return (this.providers.remote || []).filter((p) => p.isAvailable());
  }

  /**
   * @param {string} query
   * @param {{offset?:number, signal?:AbortSignal, includeRemote?:boolean}} opts
   */
  async search(query, { offset = 0, signal, includeRemote = 'auto' } = {}) {
    const limit = this.config.search.pageSize;
    const local = await this.local.search(query, { offset, limit });
    const remoteStatus = [];
    let items = local.items;
    let total = local.total;

    const parsed = parseQuery(query);
    const exact = (it) => isExactMatch(parsed, it, BRAND_SEARCH_ALIASES[normalize(it.brand)] || []);
    // Fontes externas: quando a base local traz poucos resultados OU nenhum é exatamente o perfume pedido
    // (ex.: "hawas" trazendo só "Hawas Ice"; "opium ysl" trazendo só "Black Opium").
    const wantRemote = includeRemote === true
      || (includeRemote === 'auto' && offset === 0 && normalize(query).length >= this.config.search.remoteMinChars
        && (local.total < this.config.search.remoteThreshold || !local.items.some(exact)));

    if (wantRemote) {
      const providers = this.remoteProviders();
      // Provedores habilitados mas temporariamente suspensos após falhas seguidas.
      for (const p of this.providers.remote || []) {
        if (p.enabled && !providers.includes(p)) remoteStatus.push({ provider: p.id, label: p.label, status: 'unavailable' });
      }
      const settled = await Promise.allSettled(providers.map((p) => p.search(query, { signal })));
      // Mesma regra de relevância textual da base local: fontes externas costumam devolver
      // resultados aproximados (mesma marca, palavra genérica em comum), que são descartados.
      const relevant = (it) => relevanceScore(parsed, it, BRAND_SEARCH_ALIASES[normalize(it.brand)] || []);
      const seen = new Set(local.items.map(looseKey));
      settled.forEach((res, i) => {
        const p = providers[i];
        if (res.status === 'fulfilled') {
          const scored = res.value.items.map((it) => ({ it, score: relevant(it) })).filter((x) => x.score > 0);
          scored.sort((a, b) => b.score - a.score);
          const fresh = scored.map((x) => x.it).filter((it) => {
            const k = looseKey(it);
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
          });
          const discarded = res.value.items.length - scored.length;
          items = items.concat(fresh);
          total += fresh.length;
          remoteStatus.push({ provider: p.id, label: p.label, status: 'ok', count: fresh.length, discarded });
        } else if (res.reason?.kind !== 'aborted') {
          remoteStatus.push({ provider: p.id, label: p.label, status: res.reason?.kind === 'timeout' ? 'timeout' : 'error' });
        }
      });
    }

    // Nome exato primeiro (de qualquer fonte), depois os demais na ordem de relevância.
    if (wantRemote) items = [...items.filter(exact), ...items.filter((it) => !exact(it))];

    // Deduplicação final (mesma marca, nome e concentração).
    const unique = new Map();
    for (const it of items) if (!unique.has(dedupeKey(it))) unique.set(dedupeKey(it), it);

    return {
      items: [...unique.values()],
      total,
      hasMore: local.hasMore,
      nextOffset: offset + limit,
      remoteStatus,
      remoteQueried: wantRemote,
    };
  }

  providerFor(item) {
    if (!item) return null;
    if (item.provider === 'local' || !item.provider) return this.local;
    if (item.provider === 'manual') return this.providers.manual;
    return (this.providers.remote || []).find((p) => p.id === item.provider) || null;
  }

  /** Converte um resultado de busca no registro completo. */
  async resolve(item, { signal } = {}) {
    const p = this.providerFor(item);
    if (!p) return null;
    const record = await p.getById(item.id, { signal });
    if (!record) return null;
    if (record.provenance?.type === 'api-externa') {
      // Se a fonte externa trouxe um perfume que existe na base local, prioriza o registro local.
      const local = await this.local.search(`${record.brand} ${record.name}`, { limit: 3 });
      const match = local.items.find((x) => looseKey(x) === looseKey(record));
      if (match) return this.local.getById(match.id);
    }
    return record;
  }

  async getCandidates(profile, opts = {}) {
    const lists = await Promise.allSettled([
      this.local.getCandidates(profile, opts),
      ...this.remoteProviders().filter((p) => p.useForCandidates).map((p) => p.getCandidates(profile, opts)),
    ]);
    const out = new Map();
    const byName = new Map();
    for (const l of lists) {
      if (l.status !== 'fulfilled') continue;
      for (const r of l.value) {
        const k = looseKey(r);
        const same = byName.get(k) || [];
        // Mesmo perfume quando a concentração coincide ou uma delas é desconhecida (a base local vem primeiro).
        if (same.some((x) => !x.concentration || !r.concentration || x.concentration === r.concentration)) continue;
        same.push(r);
        byName.set(k, same);
        out.set(`${k}|${r.concentration || ''}`, r);
      }
    }
    // Candidato externo que já existe na base local: usa o registro local (fonte verificada).
    const localRows = this.local.rows || [];
    if (!this.localByName) this.localByName = new Map(localRows.map((row) => [looseKey(row), row]));
    const swaps = [];
    for (const [key, r] of out) {
      if (r.provenance?.type !== 'api-externa') continue;
      const row = this.localByName.get(looseKey(r));
      if (row && (!row.concentration || !r.concentration || row.concentration === r.concentration)) swaps.push([key, row.id]);
    }
    if (swaps.length) {
      const recs = await this.local.getMany(swaps.map(([, id]) => id));
      const byId = new Map(recs.map((x) => [x.id, x]));
      const present = new Set([...out.values()].map((x) => x.id));
      for (const [key, id] of swaps) {
        out.delete(key);
        if (byId.has(id) && !present.has(id)) { out.set(`local|${id}`, byId.get(id)); present.add(id); }
      }
    }
    return [...out.values()];
  }

  externalLinks(record) {
    const links = [];
    if (record?.source?.url) links.push({ label: record.source.provider === 'scento-api' || record.source.provider === 'scento-db' ? 'Ver na Scento' : 'Ver fonte', url: record.source.url });
    for (const p of this.providers.links || []) {
      const url = p.externalLink(record);
      if (url) links.push({ label: `Consultar no ${p.label}`, url, external: true });
    }
    return links;
  }
}
