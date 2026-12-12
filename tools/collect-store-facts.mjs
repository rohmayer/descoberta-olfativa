#!/usr/bin/env node
/**
 * Coleta de FATOS de catálogos de lojas oficiais (política de curadoria v1.4.3, docs/CURATION-POLICY.md).
 *
 *   NODE_USE_ENV_PROXY=1 node tools/collect-store-facts.mjs --loja=azza [--limite=20] [--aplicar]
 *   NODE_USE_ENV_PROXY=1 node tools/collect-store-facts.mjs --todas --aplicar
 *
 * O que lê: nome, concentração, notas (saída/coração/fundo ou lista), família declarada, público declarado e
 * inspiração declarada pela própria marca. O que NUNCA lê: descrições e textos de venda, avaliações,
 * composição INCI, preços e fotos.
 * Regras: só lojas cuja ficha (data/source/brands) não registra "coleta-automatizada" nem "uso-nao-aprovado";
 * robots.txt respeitado; uma página a cada ~1,5 s; páginas guardadas em private/coleta/cache (fora do Git)
 * para não repetir pedidos. Campos cobertos por restrição da ficha ficam fora (revisão por campo).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { createFeatureModel } from '../js/engine/features.js';
import { normalize } from '../js/utils/text.js';
import { convertRecord, reviewFields, publishableRecord } from './lib/curation.mjs';
import { validateBrandFile } from './lib/brand-records.mjs';
import { parseProductText, cleanProductName, isPerfumeProduct, inspirationFromText, htmlToLines, productDescriptionBlock } from './lib/store-facts.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const arg = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=');
const APPLY = args.includes('--aplicar');
const LIMIT = Number(arg('limite')) || Infinity;
const TODAY = new Date().toISOString().slice(0, 10);
const UA = 'Mozilla/5.0 (compatible; DescobertaOlfativa/1.0; catálogo de fatos olfativos)';
const DELAY = 1500;

/** Lojas oficiais. pathFilter: trecho exigido no endereço (lojas que vendem outros produtos). */
export const STORES = {
  azza: { platform: 'nuvemshop', host: 'www.azzaparfums.com.br', file: 'br/azza-parfums.json' },
  adel: { platform: 'nuvemshop', host: 'www.useadel.com.br', file: 'br/adel-perfumes.json' },
  thera: { platform: 'nuvemshop', host: 'www.theracosmeticos.com.br', file: 'br/thera-perfumes.json', pathFilter: /\/produtos\/(perfume|deo|colonia)/ },
  lab8: { platform: 'nuvemshop', host: 'lab8oficial.com.br', file: 'br/lab8.json' },
  // v1.4.4: produtos no domínio raiz (sem www), liberado no ambiente a pedido do proprietário.
  'agua-de-cheiro': {
    platform: 'nuvemshop', host: 'aguadecheiro.com.br', file: 'br/agua-de-cheiro.json',
    // O nome da marca entra no título ("Água de Cheiro Tenerife", "Tenerife - Clássicos Água de Cheiro") e
    // "Momentos" é a linha de 30 ml do mesmo perfume (volume não cria perfume).
    nameCleanup: [/^\s*[áa]gua de cheiro\s+/i, /\s+[-–]\s+(?:cl[áa]ssicos\s+)?[áa]gua de cheiro\s*$/i, /\s+momentos\s*$/i, [/\bNigths\b/, 'Nights']],
  },
  sapientiae: { platform: 'nuvemshop', host: 'www.sapientiaeniche.com.br', file: 'br/sapientiae-niche.json' },
  'maison-viegas': { platform: 'nuvemshop', host: 'maisonviegas.com.br', file: 'br/maison-viegas.json' },
  inthebox: { platform: 'shopify', host: 'intheboxperfumes.com.br', file: 'br/in-the-box.json' },
  amyi: { platform: 'shopify', host: 'amyi.co', file: 'br/amyi.json' },
  'paris-corner': { platform: 'shopify', host: 'www.pariscornerperfumes.com', file: 'intl/paris-corner.json' },
  rayhaan: { platform: 'shopify', host: 'rayhaanperfumes.me', file: 'intl/rayhaan.json' },
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cacheDir = join(ROOT, 'private/coleta/cache');
let lastFetch = 0;
async function get(url, { json = false } = {}) {
  const host = new URL(url).host;
  const p = join(cacheDir, host, `${createHash('sha1').update(url).digest('hex')}.${json ? 'json' : 'html'}`);
  if (existsSync(p)) return json ? JSON.parse(readFileSync(p, 'utf8')) : readFileSync(p, 'utf8');
  const wait = lastFetch + DELAY - Date.now();
  if (wait > 0) await sleep(wait);
  lastFetch = Date.now();
  const res = await fetch(url, { headers: { 'user-agent': UA, accept: json ? 'application/json' : 'text/html' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
  if (res.status === 403 || res.status === 429) throw Object.assign(new Error(`HTTP ${res.status} (bloqueio de acesso: a coleta para aqui, sem contornar)`), { stop: true });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const body = await res.text();
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, body);
  return json ? JSON.parse(body) : body;
}

/** robots.txt simples (User-agent: *): lista de prefixos proibidos. */
async function robots(host) {
  try {
    const txt = await get(`https://${host}/robots.txt`);
    const out = []; let star = false;
    for (const line of txt.split('\n')) {
      const [k, ...v] = line.split(':'); const val = v.join(':').trim();
      if (/^user-agent$/i.test(k.trim())) star = val === '*';
      else if (star && /^disallow$/i.test(k.trim()) && val) out.push(val);
    }
    return (path) => !out.some((rule) => {
      const re = new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}`);
      return re.test(path);
    });
  } catch { return () => true; }
}

async function listNuvemshop(store) {
  const xml = await get(`https://${store.host}/sitemap.xml`);
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim())
    .filter((u) => u.startsWith(`https://${store.host}/produtos/`) && (!store.pathFilter || store.pathFilter.test(u)));
  return [...new Set(urls)];
}

function ldProduct(html, url) {
  const same = (x) => [x?.url, x?.['@id'], x?.mainEntityOfPage?.['@id']].some((u) => u && u.replace(/\/$/, '') === url.replace(/\/$/, ''));
  for (const m of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const d = JSON.parse(m[1]);
      for (const x of [d, ...(d['@graph'] || [])]) if (x?.['@type'] === 'Product' && same(x)) return x;
    } catch { /* bloco inválido */ }
  }
  return null;
}

async function collectNuvemshop(store, allowed) {
  const out = [];
  for (const url of (await listNuvemshop(store)).slice(0, LIMIT)) {
    if (!allowed(new URL(url).pathname)) continue;
    let html;
    try { html = await get(url); } catch (e) { if (e.stop) { console.log(`  ${e.message}`); break; } console.log(`  ${url}: ${e.message}`); continue; }
    // Título e descrição do PRODUTO DA PÁGINA (h1 com data-store="product-name-<id>"); vitrines de outros
    // produtos na mesma página (JSON-LD, carrosséis) nunca são usadas.
    const h1 = /<h1[^>]*data-store="product-name-(\d+)"[^>]*>([\s\S]*?)<\/h1>/.exec(html);
    if (!h1) { console.log(`  ${url}: título do produto não encontrado; página ignorada`); continue; }
    const title = htmlToLines(h1[2]).join(' ');
    const block = productDescriptionBlock(html, h1[1]);
    if (!block) { console.log(`  ${url}: bloco de descrição não encontrado; página ignorada`); continue; }
    const ld = ldProduct(html, url);
    out.push({ url, title, lines: htmlToLines(block), gtin: ld?.gtin13 || ld?.gtin || null });
  }
  return out;
}

async function collectShopify(store) {
  const out = [];
  for (let page = 1; page < 20 && out.length < LIMIT; page++) {
    let d;
    try { d = await get(`https://${store.host}/products.json?limit=250&page=${page}`, { json: true }); } catch (e) { console.log(`  ${e.message}`); break; }
    if (!d.products?.length) break;
    for (const p of d.products) {
      const variant = p.variants?.[0];
      out.push({ url: `https://${store.host}/products/${p.handle}`, title: p.title, lines: htmlToLines(p.body_html || ''), productType: p.product_type || '', tags: p.tags || [], gtin: variant?.barcode || null });
    }
  }
  return out.slice(0, LIMIT);
}

const taxonomy = JSON.parse(readFileSync(join(ROOT, 'data/olfactory-taxonomy.json'), 'utf8'));
const model = createFeatureModel(taxonomy);
const ctx = {
  dims: new Set(taxonomy.dimensions.map((d) => (typeof d === 'string' ? d : d.id))),
  families: new Set(Object.keys(taxonomy.families)),
  characters: new Set(Object.keys(taxonomy.character)),
  resolveNote: (n) => model.resolveNote(n),
};

async function run(id) {
  const store = STORES[id];
  const path = join(ROOT, 'data/source/brands', store.file);
  const brandFile = JSON.parse(readFileSync(path, 'utf8'));
  const restr = brandFile.sourcePolicy?.restrictions || [];
  if (restr.includes('coleta-automatizada') || restr.includes('uso-nao-aprovado')) { console.log(`${id}: ficha registra restrição a coleta automatizada; nada coletado.`); return null; }
  const allowed = await robots(store.host);
  console.log(`${id}: coletando ${store.host}…`);
  const pages = store.platform === 'shopify' ? await collectShopify(store) : await collectNuvemshop(store, allowed);
  const stats = { pages: pages.length, perfumes: 0, complete: 0, identification: 0, skipped: 0, unmatched: new Map() };
  const records = [];
  const seen = new Set();
  for (const pg of pages) {
    const facts = parseProductText(pg.lines);
    if (!isPerfumeProduct({ title: pg.title, url: pg.url, productType: pg.productType, tags: pg.tags, facts })) { stats.skipped++; continue; }
    const cleaned = cleanProductName(pg.title, brandFile.brand);
    const { alias, concentrationLabel, audience } = cleaned;
    let { name } = cleaned;
    for (const c of store.nameCleanup || []) name = (Array.isArray(c) ? name.replace(c[0], c[1]) : name.replace(c, '')).trim();
    if (!name) { stats.skipped++; continue; }
    const concLabel = concentrationLabel || facts.concentrationLabel;
    const rec = {
      name, aliases: alias ? [alias] : [], brand: brandFile.brand, category: brandFile.category, url: pg.url, verified_at: TODAY,
      provider: 'coleta-pagina-da-marca', provenance: 'curadoria-marca',
      concentration: concLabel || undefined,
      family_source_label: facts.familyLabel || undefined,
      top_notes: facts.top.join(';'), heart_notes: facts.heart.join(';'), base_notes: facts.base.join(';'), notes: facts.flat.join(';'),
      audience: audience || facts.audience || undefined,
      perfumers: facts.perfumers.join(';') || undefined,
    };
    const conv = convertRecord(rec, { model, brandFile, lotDate: TODAY });
    const key = `${normalize(conv.record.name)}|${conv.record.concentration || ''}`;
    // Mesmo perfume em duas páginas (outro volume): fica a página com mais notas reconhecidas.
    if (seen.has(key)) {
      const prev = records.findIndex((r) => `${normalize(r.name)}|${r.concentration || ''}` === key);
      const count = (r) => Object.values(r?.notes || {}).flat().length;
      if (prev < 0 || conv.noteIds.length <= count(records[prev])) continue;
      const [gone] = records.splice(prev, 1); stats.perfumes--;
      if (Object.values(gone.notes || {}).flat().length || gone.family) stats.complete--; else stats.identification--;
    }
    seen.add(key);
    const insp = inspirationFromText(pg.title, pg.url);
    if (insp) conv.record.inspiredBy = { brand: null, name: insp, evidence: 'declarado pela marca no título ou endereço da página' };
    if (conv.record.inspiredBy && conv.noteIds.length) conv.record.verification.contratipoNotesFromBrand = true;
    if (conv.record.origin == null && brandFile.country === 'Brazil') conv.record.origin = 'Brazil';
    conv.record.verification.method = 'extracao-automatica-pagina-oficial';
    conv.record.verification.note = 'Fatos extraídos automaticamente da página oficial do produto (nome, concentração, notas, família e público declarados); textos descritivos, avaliações e fotos não foram copiados nem publicados.';
    if (pg.gtin && /^\d{8,14}$/.test(String(pg.gtin))) conv.record.gtin = String(pg.gtin);
    for (const u of conv.unmatched) stats.unmatched.set(u, (stats.unmatched.get(u) || 0) + 1);
    const review = reviewFields(conv.record, brandFile, { method: 'extracao-automatica-pagina-oficial' });
    const pub = publishableRecord(conv.record, review);
    delete pub.curation;
    pub.verification = { ...pub.verification, status: 'verificado' };
    if (review.dataLevel === 'identificacao' && !concLabel && !/perfum|parfum|col[oô]nia|eau de/i.test(`${pg.title} ${pg.url}`)) { stats.skipped++; continue; }
    records.push(pub);
    if (args.includes('--depurar')) console.log(JSON.stringify({ title: pg.title, name: pub.name, c: pub.concentration, fam: pub.familySourceLabel, notes: pub.notes, un: pub.unmatchedNotes, insp: pub.inspiredBy?.name, aud: pub.audience }));
    stats.perfumes++;
    if (review.dataLevel === 'identificacao') stats.identification++; else stats.complete++;
  }
  if (APPLY) {
    // Registros já existentes com fonte (lotes revisados à mão) têm prioridade; os sem fonte (v1.0) são substituídos.
    // Registros automáticos anteriores da mesma página são refeitos (o nome pode ter mudado com o parser).
    const urlOf = (x) => x.sources?.[0]?.url;
    const fresh = new Set(records.map(urlOf).filter(Boolean));
    brandFile.records = brandFile.records.filter((x) => !(x.verification?.method === 'extracao-automatica-pagina-oficial' && fresh.has(urlOf(x))));
    const k = (x) => `${normalize(x.name)}|${x.concentration || ''}`;
    const byKey = new Map(brandFile.records.map((r, i) => [k(r), i]));
    for (const r of records) {
      const i = byKey.get(k(r));
      if (i == null) { brandFile.records.push(r); byKey.set(k(r), brandFile.records.length - 1); }
      // Substitui registros sem fonte (v1.0) e os pendentes antigos; mantém os revisados à mão (lotes).
      else if (!brandFile.records[i].sources?.length || brandFile.records[i].verification?.status === 'pendente' || brandFile.records[i].verification?.method === 'extracao-automatica-pagina-oficial') brandFile.records[i] = r;
    }
    brandFile.sourcePolicy.collectedAt = TODAY;
    const v = validateBrandFile(brandFile, ctx, store.file);
    if (v.errors.length) {
      // Registros que a validação recusa (ex.: nota INCI) são retirados, nunca publicados com erro.
      const bad = new Set(v.errors.map((e) => Number((/#(\d+) /.exec(e) || [])[1]) - 1));
      brandFile.records = brandFile.records.filter((_, i) => !bad.has(i));
      console.log(`  ${bad.size} registro(s) retirado(s) pela validação: ${v.errors.slice(0, 3).join(' | ')}`);
    }
    writeFileSync(path, `${JSON.stringify(brandFile, null, 2)}\n`);
  }
  const top = [...stats.unmatched.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  console.log(`  páginas ${stats.pages} · perfumes ${stats.perfumes} (completos ${stats.complete}, só identificação ${stats.identification}) · descartados ${stats.skipped}`);
  if (top.length) console.log(`  notas sem correspondência mais comuns: ${top.map(([n, c]) => `${n} (${c})`).join(', ')}`);
  return { id, ...stats, unmatched: Object.fromEntries(stats.unmatched) };
}

const ids = args.includes('--todas') ? Object.keys(STORES) : [arg('loja')].filter(Boolean);
if (!ids.length || ids.some((i) => !STORES[i])) { console.error(`Use --loja=<${Object.keys(STORES).join('|')}> ou --todas`); process.exit(2); }
const report = [];
for (const id of ids) {
  try { const r = await run(id); if (r) report.push(r); } catch (e) { console.log(`${id}: erro ${e.message}`); }
}
mkdirSync(join(ROOT, 'private/coleta'), { recursive: true });
writeFileSync(join(ROOT, 'private/coleta', `relatorio-${TODAY}.json`), `${JSON.stringify(report, null, 2)}\n`);
