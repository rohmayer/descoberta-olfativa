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
import { identityOf, samePerfume, dedupeItems, canonicalEntry } from './identity.js';
import { normalizePerformance, mergePerformance } from './performance.js';

/** Nome alternativo verificado → nome canônico (o nome da fonte vira apelido); completa a concentração confirmada. */
function canonicalize(item) {
  if (!item) return item;
  const entry = canonicalEntry(item);
  if (!entry || entry.name === item.name) return item;
  return { ...item, name: entry.name, aliases: [...new Set([...(item.aliases || []), item.name])], concentration: item.concentration || entry.concentration || null };
}

export class CatalogService {
  constructor({ providers, config }) {
    this.providers = providers; // { local, manual, remote: [], links: [] }
    this.config = config;
    this.performanceMemo = new Map();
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
      // Duplicados entre fontes pela identidade do perfume (identity.js): a base local prevalece, depois a
      // ordem das fontes. Concentrações conhecidas diferentes e flankers continuam separados.
      const accepted = [...local.items];
      settled.forEach((res, i) => {
        const p = providers[i];
        if (res.status === 'fulfilled') {
          const scored = res.value.items.map((it) => ({ it: canonicalize(it), score: relevant(it) })).filter((x) => x.score > 0);
          scored.sort((a, b) => b.score - a.score);
          const fresh = scored.map((x) => x.it).filter((it) => {
            if (accepted.some((a) => samePerfume(a, it))) return false;
            accepted.push(it);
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

    // Deduplicação final pela identidade do perfume (a primeira ocorrência prevalece).
    const unique = dedupeItems(items);

    return {
      items: unique,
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
    const record = canonicalize(await p.getById(item.id, { signal }));
    if (!record) return null;
    if (record.provenance?.type === 'api-externa') {
      // Se a fonte externa trouxe um perfume que existe na base local, prioriza o registro local.
      const local = await this.local.search(`${record.brand} ${record.name}`, { limit: 5 });
      const match = local.items.find((x) => samePerfume(x, record));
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
    const byIdentity = new Map();
    for (const l of lists) {
      if (l.status !== 'fulfilled') continue;
      for (const raw of l.value) {
        const r = canonicalize(raw);
        const k = identityOf(r).key;
        const same = byIdentity.get(k) || [];
        // Mesmo perfume (identity.js): a base local vem primeiro e prevalece.
        if (same.some((x) => samePerfume(x, r))) continue;
        same.push(r);
        byIdentity.set(k, same);
        out.set(`${k}|${r.concentration || ''}|${same.length}`, r);
      }
    }
    // Candidato externo que já existe na base local: usa o registro local (fonte verificada).
    const localRows = this.local.rows || [];
    if (!this.localByIdentity) {
      this.localByIdentity = new Map();
      for (const row of localRows) {
        const k = identityOf(row).key;
        if (!this.localByIdentity.has(k)) this.localByIdentity.set(k, []);
        this.localByIdentity.get(k).push(row);
      }
    }
    const swaps = [];
    for (const [key, r] of out) {
      if (r.provenance?.type !== 'api-externa') continue;
      const row = (this.localByIdentity.get(identityOf(r).key) || []).find((x) => samePerfume(x, r));
      if (row) swaps.push([key, row.id]);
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

  /**
   * Desempenho já conhecido sem consulta, gravado no catálogo pelo build: declarado pela marca e/ou consolidado
   * da base de relatos (data/source/performance/relatos.json), com a origem de cada campo.
   */
  knownPerformance(record) {
    return record?.performance ? normalizePerformance(record.performance, record.performance.source || record.source?.provider || null) : null;
  }

  /** Há como consultar desempenho fora do registro (10ML disponível)? */
  canLookupPerformance() {
    return (this.providers.remote || []).some((p) => typeof p.performanceFor === 'function' && p.isAvailable());
  }

  /** O card precisa de consulta ao vivo? Só quando falta a projeção (a 10ML só complementa a projeção). */
  needsPerformanceLookup(record) {
    return !this.knownPerformance(record)?.projection && this.canLookupPerformance();
  }

  /**
   * Desempenho estimado — SOMENTE informativo: não altera afinidade, ranking, DNA nem seleção.
   * Ordem por campo: marca → relatos consolidados → 10ML (consulta ao vivo, só a projeção, mesmo perfume e
   * mesma concentração). Sem dado seguro → null (o card mostra "Sem dados suficientes").
   */
  performanceFor(record, { signal } = {}) {
    const known = this.knownPerformance(record);
    if (known?.projection || !this.canLookupPerformance()) return Promise.resolve(known);
    const key = record?.id;
    if (key && this.performanceMemo.has(key)) return this.performanceMemo.get(key);
    const provider = (this.providers.remote || []).find((p) => typeof p.performanceFor === 'function' && p.isAvailable());
    const task = provider.performanceFor(record, { signal })
      .then((live) => mergePerformance(known, live?.projection ? { projection: live.projection, source: '10ml' } : null))
      .catch(() => { if (key) this.performanceMemo.delete(key); return known; });
    if (key) this.performanceMemo.set(key, task);
    return task;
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
