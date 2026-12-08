/**
 * Testes AO VIVO da Scento Perfume API (sem mocks).
 *
 * Executar:  npm run test:live
 * (em ambientes com proxy HTTP, o script define NODE_USE_ENV_PROXY=1 para o fetch do Node.)
 *
 * Fazem poucas requisições sequenciais (cerca de 10), respeitando os termos da API:
 * https://www.scento.com/terms-of-service#perfume-api — sem sobrecarga e sem cópia integral.
 * Se a rede não alcançar www.scento.com, os testes FALHAM informando o bloqueio:
 * nunca reportam sucesso sem resposta real.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ScentoProvider } from '../../js/providers/scento-provider.js';
import { CatalogService } from '../../js/services/catalog-service.js';
import { APP_CONFIG } from '../../js/config.js';
import { taxonomy, model, localProvider } from '../helpers.mjs';

const BASE = APP_CONFIG.providers.scento.baseUrl;
const provider = () => {
  const p = new ScentoProvider({ ...APP_CONFIG.providers.scento, timeoutMs: 15000 });
  p.setContext({ taxonomy, model });
  return p;
};

test('ao vivo: endpoint oficial responde com JSON e CORS aberto', async () => {
  let res;
  try {
    res = await fetch(`${BASE}/perfumes?q=sauvage`, { headers: { Accept: 'application/json', Origin: 'https://rohmayer.github.io' } });
  } catch (err) {
    assert.fail(`Sem acesso a www.scento.com (${err.cause?.code || err.message}). Autorize o domínio na rede do ambiente.`);
  }
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /application\/json/);
  const acao = res.headers.get('access-control-allow-origin');
  assert.ok(acao === '*' || acao === 'https://rohmayer.github.io', `CORS: ${acao}`);
  const body = await res.json();
  assert.equal(body.cite, 'Scento Perfume API, scento.com', 'linha de citação da API preservada');
});

test('ao vivo: busca por nome retorna perfumes normalizados com URL da Scento', async () => {
  const res = await provider().search('sauvage');
  assert.ok(res.items.length >= 1);
  const s = res.items.find((i) => i.name === 'Sauvage' && i.brand === 'Dior');
  assert.ok(s, 'Dior Sauvage encontrado');
  assert.match(s.sourceUrl, /^https:\/\/www\.scento\.com\/perfumes\//);
  assert.ok(res.items.every((i) => i.id.startsWith('scento-api:') && i.provider === 'scento-api'));
});

test('ao vivo: busca por marca', async () => {
  const res = await provider().search('lattafa');
  assert.ok(res.items.length >= 1, 'marca Lattafa retorna perfumes');
  assert.ok(res.items.some((i) => i.brand === 'Lattafa'));
});

test('ao vivo: detalhe retorna notas olfativas resolvidas na taxonomia e atribuição', async () => {
  const r = await provider().getById('scento-api:sauvage-dior');
  assert.ok(r, 'registro retornado');
  const notes = ['top', 'heart', 'base', 'flat'].flatMap((t) => r.notes[t] || []);
  assert.ok(notes.length >= 3, `notas: ${notes.join(', ')}`);
  assert.ok(r.family, 'família mapeada');
  assert.match(r.source.url, /^https:\/\/www\.scento\.com\//);
  assert.ok(r.source.cite, 'citação preservada');
  assert.ok(r.completeness > 0 && r.completeness <= 1);
});

test('ao vivo: ausência de resultados é tratada sem erro', async () => {
  const res = await provider().search('zzqxperfumeinexistente');
  assert.equal(res.items.length, 0);
  assert.equal(res.total, 0);
});

test('ao vivo: timeout curto gera erro de timeout tratado', async () => {
  const p = new ScentoProvider({ ...APP_CONFIG.providers.scento, timeoutMs: 1 });
  p.setContext({ taxonomy, model });
  await assert.rejects(p.search('naxos-timeout-test'), (e) => e.kind === 'timeout' || e.kind === 'network');
  assert.equal(p.status, 'degraded');
});

test('ao vivo: endpoint indisponível (404) gera erro HTTP e suspende após falhas', async () => {
  const p = new ScentoProvider({ ...APP_CONFIG.providers.scento, baseUrl: 'https://www.scento.com/api/perfume/v0-inexistente', timeoutMs: 15000 });
  p.setContext({ taxonomy, model });
  await assert.rejects(p.search('a1'), (e) => e.kind === 'http' || e.kind === 'parse');
  await assert.rejects(p.search('a2'));
  assert.equal(p.isAvailable(), false, 'circuit breaker ativo');
});

test('ao vivo: catálogo híbrido não duplica perfumes já presentes na base local', async () => {
  const service = new CatalogService({ providers: { local: localProvider(), remote: [provider()], links: [] }, config: APP_CONFIG });
  await service.init();
  const res = await service.search('sauvage', { includeRemote: true });
  const ok = res.remoteStatus.find((s) => s.provider === 'scento-api');
  assert.equal(ok?.status, 'ok', 'API consultada com sucesso');
  const keys = res.items.map((i) => `${i.brand}|${i.name}`.toLowerCase());
  assert.equal(new Set(keys).size, keys.length, 'sem duplicatas');
});
