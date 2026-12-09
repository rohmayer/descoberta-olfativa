import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, model, taxonomy, manifest, allRecords, readJson, localProvider } from './helpers.mjs';
import { ScentoProvider } from '../js/providers/scento-provider.js';
import { ManualProvider } from '../js/providers/manual-provider.js';
import { FragranticaProvider } from '../js/providers/fragrantica-provider.js';
import { NoteboxdProvider } from '../js/providers/noteboxd-provider.js';
import { CatalogService } from '../js/services/catalog-service.js';
import { DataProvider } from '../js/providers/base-provider.js';
import { APP_CONFIG } from '../js/config.js';
import { computeProfile } from '../js/engine/olfactory-profile.js';

test('catálogo: manifesto consistente com shards e índice', () => {
  const index = readJson(`data/${manifest.index}`);
  const records = allRecords();
  assert.equal(records.length, manifest.recordCount);
  assert.equal(index.rows.length, manifest.recordCount);
  assert.equal(manifest.shards.reduce((s, x) => s + x.count, 0), manifest.recordCount);
  assert.equal(new Set(records.map((r) => r.id)).size, records.length, 'ids únicos');
});

test('catálogo: sem duplicados de marca + nome + concentração', () => {
  const keys = allRecords().map((r) => `${r.brand}|${r.name}|${r.concentration || ''}`.toLowerCase());
  assert.equal(new Set(keys).size, keys.length);
});

test('catálogo: famílias e notas válidas; campos desconhecidos permanecem vazios', () => {
  const materials = new Set(taxonomy.materials.map((m) => m.id));
  for (const r of allRecords()) {
    if (r.family) assert.ok(taxonomy.families[r.family], `${r.id}: família`);
    for (const tier of ['top', 'heart', 'base', 'flat']) for (const n of r.notes[tier] || []) assert.ok(materials.has(n), `${r.id}: nota ${n}`);
    assert.ok(!('price' in r) && !('price_range' in r), `${r.id}: sem campo de preço`);
    assert.ok(r.source?.provider, `${r.id}: proveniência`);
    if (r.provenance.type === 'editorial') {
      assert.equal(r.provenance.status, 'pending_review');
      assert.ok(!['top', 'heart', 'base', 'flat'].some((t) => (r.notes[t] || []).length), 'registros editoriais sem notas inventadas');
    }
  }
});

test('catálogo: cobre categorias árabe, designer e nicho; nacional só com registros verificados', () => {
  const by = manifest.stats.byCategory;
  for (const c of ['arabe', 'designer', 'nicho']) assert.ok(by[c] > 0, c);
  for (const r of allRecords().filter((x) => x.category === 'nacional')) {
    assert.ok(['verificado', 'parcial'].includes(r.provenance.status), `${r.id}: nacional sem verificação não entra em produção`);
    assert.match(r.source.url, /^https:\/\//, `${r.id}: fonte`);
  }
});

test('catálogo: registros preliminares sem evidência não estão em produção', () => {
  const ids = new Set(allRecords().map((r) => r.id));
  for (const id of ['ed-o-boticario-malbec', 'ed-natura-kaiak', 'ed-o-boticario-egeo-dolce']) assert.ok(!ids.has(id), id);
  assert.ok(!allRecords().some((r) => r.provenance.type === 'editorial' && r.provenance.status === 'pending_review'));
});

test('catálogo: perfumes.csv confere com perfumes.jsonl e não gera duplicatas', () => {
  const report = readJson('data/catalog/build-report.json');
  assert.equal(report.scentoCsvCheck.divergent.length, 0);
  assert.equal(report.scentoCsvCheck.added, 0);
  const keys = allRecords().map((r) => `${r.brand}|${r.name}|${r.concentration || ''}`.toLowerCase());
  assert.equal(new Set(keys).size, keys.length);
});

test('catálogo: atribuição da licença CC BY 4.0 registrada', () => {
  const s = manifest.sources.find((x) => x.id === 'scento-db');
  assert.equal(s.license, 'CC BY 4.0');
  assert.match(s.attribution, /Scento/);
  const lic = readFileSync(join(ROOT, 'data/source/scento/LICENSE'), 'utf8');
  assert.match(lic, /CC BY 4\.0/);
});

test('provedor local: candidatos pré-selecionados pelo índice', async () => {
  const p = localProvider();
  await p.init();
  const sauvage = allRecords().find((r) => r.name === 'Sauvage' && r.brand === 'Dior');
  const profile = computeProfile([{ record: sauvage, rating: 'amo' }], {}, model);
  const cands = await p.getCandidates(profile, { limit: 50 });
  assert.ok(cands.length >= 50 && cands.length < allRecords().length);
  assert.ok(cands.every((r) => r.id && r.notes));
});

// --------------------------------------------------------------- Scento (mock)
const SAMPLE_SEARCH = { folio: 'perfume-search', detail: { query: 'layton', kind: 'perfume', total: 2, matches: [
  { kind: 'perfume', name: 'Layton', house: 'Parfums de Marly', family: 'Wood & Root', page: 'https://www.scento.com/perfumes/layton-parfums-de-marly' },
  { kind: 'perfume', name: '<img src=x onerror=alert(1)>', house: 'Evil', family: 'X', page: 'javascript:alert(1)' },
] }, cite: 'Scento Perfume API, scento.com', continuation: null };
const SAMPLE_DETAIL = { folio: 'perfume-portrait', lede: 'Layton by Parfums de Marly...', detail: { name: 'Layton', house: 'Parfums de Marly', year: null, perfumer: null, concentration: 'eau de parfum', family: 'Wood & Root', subfamily: 'Velvet Sweet', pyramid: { top: ['Apple', 'Bergamot'], heart: ['Lavender', 'Violet'], base: ['Patchouli', 'Vanilla', 'Unobtainium'] }, notes: null, character_words: ['sweet', 'warm', 'javascript'], wears: { seasons: ['spring', 'summer'], hours: ['day', 'evening'] } }, scento_page: { url: 'https://www.scento.com/perfumes/layton-parfums-de-marly' }, cite: 'Scento Perfume API, scento.com' };

function mockFetch(routes) {
  return async (url) => {
    for (const [pattern, body] of routes) {
      if (url.includes(pattern)) {
        if (body instanceof Error) throw body;
        return { ok: true, status: 200, json: async () => body };
      }
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

test('Scento: normaliza busca e detalhe, sem inventar dados e descartando entradas inválidas', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = mockFetch([['/perfumes/layton', SAMPLE_DETAIL], ['/perfumes?', SAMPLE_SEARCH]]);
  try {
    const p = new ScentoProvider();
    p.setContext({ taxonomy, model });
    const res = await p.search('layton');
    assert.equal(res.items.length, 1, 'item com URL inválida é descartado');
    assert.equal(res.items[0].id, 'scento-api:layton-parfums-de-marly');
    assert.equal(res.items[0].family, 'amadeirada');
    const rec = await p.getById(res.items[0].id);
    assert.deepEqual(rec.notes.top, ['apple', 'bergamot']);
    assert.deepEqual(rec.unmatchedNotes, ['Unobtainium']);
    assert.equal(rec.year, null);
    assert.deepEqual(rec.perfumers, []);
    assert.deepEqual(rec.character, ['sweet', 'warm']);
    assert.equal(rec.concentration, 'eau-de-parfum');
    assert.deepEqual(rec.climates.sort(), ['ameno', 'quente']);
    assert.equal(rec.source.cite, 'Scento Perfume API, scento.com');
  } finally {
    globalThis.fetch = orig;
  }
});

test('Scento: ids inválidos não geram requisição', async () => {
  const p = new ScentoProvider();
  assert.equal(await p.getById('scento-api:../../etc'), null);
});

class FailingProvider extends DataProvider {
  constructor() { super({ id: 'falha', label: 'Fonte com falha', enabled: true }); }
  async search() { const e = new Error('timeout'); e.kind = 'timeout'; throw e; }
}
class EchoProvider extends DataProvider {
  constructor() { super({ id: 'eco', label: 'Eco', enabled: true }); }
  async search() {
    return { items: [
      { id: 'eco:1', name: 'Khamrah', brand: 'Lattafa', provider: 'eco' },
      { id: 'eco:2', name: 'Khamrah Raro', brand: 'Casa Pequena', provider: 'eco' },
      { id: 'eco:3', name: 'Perfume Sem Relação', brand: 'Lattafa', provider: 'eco' },
    ], total: 2, hasMore: false };
  }
}

test('serviço de catálogo: fallback quando uma API falha e deduplicação entre fontes', async () => {
  const service = new CatalogService({ providers: { local: localProvider(), remote: [new FailingProvider(), new EchoProvider()], links: [] }, config: APP_CONFIG });
  await service.init();
  const res = await service.search('khamrah', { includeRemote: true });
  const khamrahs = res.items.filter((i) => i.name === 'Khamrah' && i.brand === 'Lattafa');
  assert.equal(khamrahs.length, 1, 'local tem prioridade e não duplica');
  assert.equal(khamrahs[0].provider, 'local');
  assert.ok(res.items.some((i) => i.name === 'Khamrah Raro'), 'resultado externo relevante entra');
  assert.ok(!res.items.some((i) => i.name === 'Perfume Sem Relação'), 'resultado externo só da mesma marca é descartado');
  assert.deepEqual(res.remoteStatus.map((s) => s.status).sort(), ['ok', 'timeout']);
});

test('serviço de catálogo: não consulta APIs externas quando a base local basta', async () => {
  let called = 0;
  class Spy extends DataProvider {
    constructor() { super({ id: 'spy', label: 'Spy', enabled: true }); }
    async search() { called++; return { items: [], total: 0 }; }
  }
  const service = new CatalogService({ providers: { local: localProvider(), remote: [new Spy()], links: [] }, config: APP_CONFIG });
  await service.init();
  await service.search('sauvage');
  assert.equal(called, 0);
});

test('provedores sem autorização permanecem desativados', () => {
  const nb = new NoteboxdProvider({ enabled: true, proxyUrl: '' });
  assert.equal(nb.isAvailable(), false);
  const fr = new FragranticaProvider();
  assert.equal(fr.isAvailable(), false);
  assert.equal(fr.dataEnabled, false);
  assert.equal(fr.externalLink({ name: 'Layton', brand: 'Parfums de Marly' }), null, 'links desativados por padrão');
  assert.equal(APP_CONFIG.providers.fragrantica.linksEnabled, false, 'links desativados até a verificação dos termos');
  assert.equal(APP_CONFIG.providers.noteboxd.enabled, false);
  assert.equal(APP_CONFIG.providers.fragrantica.dataEnabled, false);
});

test('registro manual: usa só o informado e é identificado como do usuário', () => {
  const m = new ManualProvider();
  m.setContext({ model });
  const r = m.create({ name: '  Meu <b>Perfume</b> ', brand: 'Casa Local', category: 'nacional', dims: ['amadeirado', 'invalido'], notes: ['baunilha', 'nota-inexistente'] });
  assert.equal(r.name, 'Meu b Perfume /b');
  assert.equal(r.provenance.type, 'usuario');
  assert.deepEqual(Object.keys(r.dims), ['amadeirado']);
  assert.deepEqual(r.notes.flat, ['vanilla']);
  assert.throws(() => m.create({ name: 'Vazio', brand: 'X' }), /característica/);
});

test('configuração pública não contém credenciais', () => {
  const text = readFileSync(join(ROOT, 'js/config.js'), 'utf8');
  assert.doesNotMatch(text, /(api[_-]?key|secret|token|bearer)\s*[:=]\s*['"][^'"]+['"]/i);
});
