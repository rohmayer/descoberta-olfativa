/**
 * Provedor local: catálogo autorizado publicado junto com a aplicação (data/).
 *
 * Carregamento em camadas para escalar sem limite artificial de registros:
 *  1. data/perfumes.json        manifesto (poucos KB)
 *  2. data/catalog/index.json   índice compacto (nome, marca, categoria, vetor quantizado)
 *  3. data/catalog/shard-N.json registros completos, buscados apenas quando necessários
 *
 * Para catálogos muito grandes (centenas de milhares de registros), o índice pode ser
 * dividido ou substituído por um provedor com busca no servidor — ver docs/ARCHITECTURE.md.
 */
import { DataProvider } from './base-provider.js';
import { SearchIndex } from '../services/search-index.js';
import { dequantize, cosine } from '../engine/similarity.js';
import { CATEGORY_GROUPS } from '../engine/recommendation.js';

export class LocalProvider extends DataProvider {
  constructor({ baseUrl = 'data/', loader, ...options } = {}) {
    super({
      id: 'local',
      label: 'Catálogo Descoberta Olfativa',
      kind: 'local',
      enabled: true,
      permissions: { cache: true, persistentCache: true, redistribution: true },
      ...options,
    });
    this.baseUrl = baseUrl;
    this.loader = loader || (async (path) => {
      // O manifesto é sempre revalidado; índice e shards levam a versão do catálogo na URL,
      // então uma publicação nova nunca mistura arquivos antigos e novos.
      const isManifest = path === 'perfumes.json';
      const v = !isManifest && this.manifest?.catalogVersion ? `?v=${encodeURIComponent(this.manifest.catalogVersion)}` : '';
      const res = await fetch(this.baseUrl + path + v, isManifest ? { cache: 'no-cache' } : undefined);
      if (!res.ok) throw new Error(`Falha ao carregar ${path} (${res.status})`);
      return res.json();
    });
    this.shardCache = new Map();
  }

  async init() {
    if (this.ready) return this.ready;
    this.ready = (async () => {
      this.status = 'loading';
      this.manifest = await this.loader('perfumes.json');
      const [taxonomy, index] = await Promise.all([this.loader(this.manifest.taxonomy), this.loader(this.manifest.index)]);
      this.taxonomy = taxonomy;
      const f = Object.fromEntries(index.fields.map((name, i) => [name, i]));
      this.rows = index.rows.map((r) => ({
        id: r[f.id],
        name: r[f.name],
        brand: r[f.brand],
        aliases: r[f.aliases] ? String(r[f.aliases]).split('|') : [],
        category: r[f.category],
        audience: r[f.audience],
        family: r[f.family],
        shard: r[f.shard],
        vector: r[f.vector],
        popularity: r[f.popularity],
        completeness: r[f.completeness],
        region: r[f.region],
        concentration: r[f.concentration],
        image: f.image === undefined ? null : r[f.image] || null,
        provider: 'local',
      }));
      this.byId = new Map(this.rows.map((r) => [r.id, r]));
      this.index = new SearchIndex(this.rows);
      this.status = 'ready';
      return this;
    })().catch((err) => {
      this.status = 'unavailable';
      this.ready = null;
      throw err;
    });
    return this.ready;
  }

  get recordCount() {
    return this.rows ? this.rows.length : 0;
  }

  async search(query, { offset = 0, limit = 20 } = {}) {
    await this.init();
    const res = this.index.search(query, { offset, limit });
    return {
      items: res.items.map((x) => ({ ...x.ref, score: x.score })),
      total: res.total,
      hasMore: offset + limit < res.total,
    };
  }

  /** Perfumes de uma marca específica (busca por marca), ordenados por popularidade. */
  async byBrand(brand, { offset = 0, limit = 20 } = {}) {
    await this.init();
    const list = this.rows.filter((r) => r.brand === brand).sort((a, b) => (a.popularity ?? 1e9) - (b.popularity ?? 1e9) || a.id.localeCompare(b.id));
    return { items: list.slice(offset, offset + limit), total: list.length, hasMore: offset + limit < list.length };
  }

  async loadShard(n) {
    if (!this.shardCache.has(n)) {
      const file = this.manifest.shards[n].file;
      const p = this.loader(file).then((d) => new Map(d.records.map((r) => [r.id, r])));
      p.catch(() => this.shardCache.delete(n));
      this.shardCache.set(n, p);
    }
    return this.shardCache.get(n);
  }

  async getById(id) {
    await this.init();
    const row = this.byId.get(id);
    if (!row) return null;
    const shard = await this.loadShard(row.shard);
    return shard.get(id) || null;
  }

  async getMany(ids) {
    await this.init();
    const shards = [...new Set(ids.map((id) => this.byId.get(id)?.shard).filter((s) => s !== undefined))];
    const maps = await Promise.all(shards.map((s) => this.loadShard(s)));
    const all = new Map(maps.flatMap((m) => [...m]));
    return ids.map((id) => all.get(id)).filter(Boolean);
  }

  /**
   * Pré-seleção de candidatos usando apenas o índice (vetores quantizados):
   * nenhum registro completo é baixado antes de reduzir o universo.
   */
  async getCandidates(profile, { limit = 200, perGroup = 15 } = {}) {
    await this.init();
    const avoid = profile.avoidVector?.some((v) => v > 0) ? profile.avoidVector : null;
    // Perfumes só de identificação (sem dados olfativos) aparecem na busca, mas nunca como recomendação.
    const scored = this.rows.map((r) => ({ r, v: dequantize(r.vector) })).filter((x) => x.v.some((n) => n)).map(({ r, v }) => {
      let s = cosine(profile.vector, v);
      if (avoid) s -= 0.3 * Math.max(0, cosine(avoid, v));
      return { r, s };
    });
    scored.sort((a, b) => b.s - a.s || a.r.id.localeCompare(b.r.id));
    const picked = new Set(scored.slice(0, limit).map((x) => x.r.id));
    for (const g of CATEGORY_GROUPS) {
      scored.filter((x) => g.match(x.r)).slice(0, perGroup).forEach((x) => picked.add(x.r.id));
    }
    return this.getMany([...picked]);
  }
}
