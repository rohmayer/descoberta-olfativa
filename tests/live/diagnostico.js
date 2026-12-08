// Diagnóstico ao vivo no navegador (CORS real a partir da origem publicada). Sem mocks.
import { ScentoProvider } from '../../js/providers/scento-provider.js';
import { APP_CONFIG } from '../../js/config.js';
import { createFeatureModel } from '../../js/engine/features.js';

const out = document.getElementById('out');
const log = (ok, msg) => { const li = document.createElement('li'); li.className = ok ? 'ok' : 'fail'; li.textContent = `${ok ? '✔' : '✘'} ${msg}`; out.append(li); };

async function run() {
  out.textContent = '';
  const taxonomy = await (await fetch('../../data/olfactory-taxonomy.json')).json();
  const model = createFeatureModel(taxonomy);
  const p = new ScentoProvider({ ...APP_CONFIG.providers.scento, timeoutMs: 15000 });
  p.setContext({ taxonomy, model });
  const step = async (name, fn) => { try { log(true, `${name}: ${await fn()}`); } catch (e) { log(false, `${name}: ${e.message || e}`); } };
  log(true, `Origem: ${location.origin} · Endpoint: ${p.baseUrl}`);
  await step('Busca por nome (CORS)', async () => { const r = await p.search('sauvage'); if (!r.items.length) throw new Error('sem resultados'); return `${r.items.length} resultados, 1º: ${r.items[0].name} — ${r.items[0].brand}`; });
  await step('Busca por marca', async () => { const r = await p.search('lattafa'); if (!r.items.some((i) => i.brand === 'Lattafa')) throw new Error('marca ausente'); return `${r.items.length} resultados`; });
  await step('Notas olfativas', async () => { const r = await p.getById('scento-api:sauvage-dior'); const n = ['top', 'heart', 'base', 'flat'].flatMap((t) => r?.notes?.[t] || []); if (n.length < 3) throw new Error('notas ausentes'); return `${n.length} notas, família ${r.family}; fonte ${r.source.url}; ${r.source.cite}`; });
  await step('Sem resultados', async () => { const r = await p.search('zzqxperfumeinexistente'); if (r.items.length) throw new Error('esperava vazio'); return 'tratado (0 itens)'; });
  await step('Perfume fora da base local (Naxos)', async () => { const r = await p.search('naxos'); return r.items.length ? `${r.items[0].name} — ${r.items[0].brand}` : 'não encontrado'; });
  await step('Timeout', async () => { const t = new ScentoProvider({ ...APP_CONFIG.providers.scento, timeoutMs: 1 }); try { await t.search('timeout-check'); throw new Error('não expirou'); } catch (e) { if (e.kind !== 'timeout' && e.kind !== 'network') throw e; return `erro tratado (${e.kind})`; } });
}
document.getElementById('run').addEventListener('click', run);
