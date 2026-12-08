/**
 * Teste de ponta a ponta (Playwright + Chromium).
 * Uso: npm run test:e2e   (requer o pacote "playwright" e um Chromium instalado)
 *
 * Cobre: jornada completa em celular, navegador interno do Instagram (user agent),
 * API externa indisponível, desktop, persistência só de testes incompletos (dois usuários seguidos), imagem 1080×1920 e acessibilidade básica.
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const IG_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 330.0.0.0 (iPhone14,3; iOS 17_5; pt_BR)';

function serve() {
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(req.url.split('?')[0]);
    const file = path.join(ROOT, url === '/' ? 'index.html' : url);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((r) => server.listen(0, () => r(server)));
}

let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? 'ok' : 'FALHOU'} - ${msg}`); if (!cond) failures++; };

async function journey(browser, base, contextOptions, label) {
  const ctx = await browser.newContext(contextOptions);
  // API externa indisponível: toda chamada para scento.com falha.
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.click('#cta-start');

  const rate = async (q, name, label2) => {
    await page.fill('#search-input', q);
    await page.waitForFunction((n) => [...document.querySelectorAll('.result__name')].some((e) => e.textContent === n), name, { timeout: 5000 });
    const idx = await page.$$eval('.result__name', (els, n) => els.findIndex((e) => e.textContent === n), name);
    await page.locator('.result__main').nth(idx).click();
    await page.locator('.result.is-open .result__rate button', { hasText: new RegExp(`^${label2}$`) }).click();
    await page.waitForFunction((n) => [...document.querySelectorAll('.pick__name')].some((e) => e.textContent === n), name);
  };
  await rate('savuage', 'Sauvage', 'Amo'); // erro de digitação
  await rate('aventus', 'Aventus', 'Amo');
  await rate('acqua di gio', 'Acqua di Giò', 'Gosto'); // sem acento
  await rate('khamrah', 'Khamrah', 'Não gosto'); // árabe
  await rate('libre', 'Libre', 'Gosto'); // feminino
  check((await page.$$('.pick')).length === 5, `${label}: cinco perfumes selecionados`);

  // duplicidade: avaliar novamente não duplica
  await page.fill('#search-input', 'sauvage');
  await page.waitForSelector('.result__status');
  await page.locator('.result__main').first().click();
  await page.locator('.result.is-open .result__rate button', { hasText: /^Gosto$/ }).click();
  check((await page.$$('.pick')).length === 5, `${label}: seleção duplicada é evitada`);

  // perfume não encontrado + API externa fora do ar
  await page.fill('#search-input', 'perfume que nao existe xyz');
  await page.waitForSelector('text=Nenhum perfume encontrado', { timeout: 10000 });
  check(true, `${label}: perfume não encontrado é comunicado`);
  check(await page.isVisible('text=A fonte externa não respondeu'), `${label}: indisponibilidade da API externa é comunicada`);

  // perfume nacional ainda não catalogado: ausência comunicada, sem dado inventado
  await page.fill('#search-input', 'malbec');
  await page.waitForSelector('text=Nenhum perfume encontrado', { timeout: 10000 });
  check(true, `${label}: perfume sem fonte verificada não aparece (cadastro manual disponível)`);

  // registro manual
  await page.click('#open-manual');
  await page.fill('#m-name', 'Meu Perfume Autoral');
  await page.fill('#m-brand', 'Ateliê Local');
  await page.locator('#modal button', { hasText: /^Amadeirado$/ }).click();
  await page.locator('#modal button[type=submit]').click();
  check((await page.$$('.pick')).length === 6, `${label}: registro manual adicionado`);
  check(await page.isVisible('text=Informado por você'), `${label}: registro manual identificado`);

  // fontes e metodologia: atribuição CC BY 4.0 e ausência de links do Fragrantica
  await page.click('#open-about');
  await page.waitForSelector('#modal:not([hidden])');
  const about = await page.textContent('#modal-body');
  check(about.includes('Scento — https://www.scento.com/perfume-database') && about.includes('CC BY 4.0') && /versão \d{4}\.\d{2}\.\d{2}/.test(about), `${label}: atribuição, licença e versão da Scento exibidas`);
  check(about.includes('Alterações realizadas'), `${label}: indicação de alterações exibida`);
  await page.locator('#modal .modal__close').click();
  check(await page.locator('a[href*="fragrantica"]').count() === 0, `${label}: nenhum link para o Fragrantica`);

  await page.click('#to-prefs');
  await page.locator('#prefs-form button', { hasText: /^Moderada$/ }).click();
  await page.locator('#prefs-form button', { hasText: /^Gourmand$/ }).click();
  await page.locator('#prefs-form button', { hasText: /^Gourmand$/ }).click(); // evito
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  const title = await page.textContent('#result-title');
  check(Boolean(title && title.length > 3), `${label}: perfil exibido (${title})`);
  const recs = await page.$$eval('.rec__name', (e) => e.map((x) => x.textContent));
  check(recs.length === 6, `${label}: seis recomendações iniciais`);
  check(!recs.some((n) => ['Sauvage', 'Aventus', 'Acqua di Giò', 'Khamrah', 'Libre'].includes(n)), `${label}: avaliados não são recomendados`);
  const bodyText = await page.textContent('body');
  check(!/R\$|preço|orçamento/i.test(bodyText), `${label}: nenhuma menção a preço na interface`);
  check(await page.isVisible('.radar'), `${label}: gráfico radar`);

  // teste concluído: respostas persistidas apagadas; resultado só em memória
  const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('descoberta-olfativa')));
  check(stored.length === 0, `${label}: respostas apagadas do armazenamento após o resultado (${stored.join(',')})`);

  // imagem para Stories
  const size = await page.evaluate(async () => {
    const { drawShareCard } = await import('./js/ui/share-card.js');
    const c = await drawShareCard({ name: 'Teste', tagline: 't', secondary: null, axes: [{ label: 'A', value: 1 }, { label: 'B', value: 0.5 }, { label: 'C', value: 0.2 }], accords: ['X'], notes: [], siteLabel: 's', handle: '@h' });
    return [c.width, c.height];
  });
  check(size[0] === 1080 && size[1] === 1920, `${label}: imagem 1080×1920 gerada localmente`);

  // acessibilidade básica: botões com nome acessível, imagens com alt, idioma
  const a11y = await page.evaluate(() => ({
    unnamed: [...document.querySelectorAll('button')].filter((b) => !(b.textContent.trim() || b.getAttribute('aria-label'))).length,
    noAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
    lang: document.documentElement.lang,
  }));
  check(a11y.unnamed === 0 && a11y.noAlt === 0 && a11y.lang === 'pt-BR', `${label}: acessibilidade básica (nomes, alt, idioma)`);

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, `${label}: sem rolagem horizontal`);

  await page.locator('.share-actions .btn--primary').click();
  if (contextOptions.userAgent === IG_UA) {
    await page.waitForSelector('#modal:not([hidden]) .share-full', { timeout: 8000 });
    check(true, `${label}: navegador do Instagram recebe a imagem para salvar com toque longo`);
  }
  // fechar e reabrir após concluir: experiência nova
  await page.reload();
  await page.waitForSelector('#view-inicio:not([hidden])');
  check(await page.isHidden('#home-resume'), `${label}: reabrir após concluir não oferece "continuar"`);
  check(errors.length === 0, `${label}: sem erros de JavaScript ${errors.join(' | ')}`);
  await ctx.close();
}

/** Dois usuários seguidos no mesmo navegador/dispositivo e regras de persistência. */
async function persistence(browser, base) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], userAgent: IG_UA });
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  // dado obsoleto da v1.0 com respostas de outra pessoa: nunca é restaurado
  await ctx.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('descoberta-olfativa:v1', JSON.stringify({ version: 1, selections: [{ record: { id: 'x', name: 'Antigo', brand: 'X', notes: {} }, rating: 'amo' }], prefs: {} }));
    }
  });
  const label = 'Persistência';
  let page = await ctx.newPage();
  const pickCount = () => page.$$eval('.pick', (e) => e.length);
  const rate = async (q, name, r) => {
    await page.fill('#search-input', q);
    await page.waitForFunction((n) => [...document.querySelectorAll('.result__name')].some((e) => e.textContent === n), name, { timeout: 5000 });
    const idx = await page.$$eval('.result__name', (els, n) => els.findIndex((e) => e.textContent === n), name);
    await page.locator('.result__main').nth(idx).click();
    await page.locator('.result.is-open .result__rate button', { hasText: new RegExp(`^${r}$`) }).click();
    await page.waitForFunction((n) => [...document.querySelectorAll('.pick__name')].some((e) => e.textContent === n), name);
  };
  await page.goto(base);
  check(await page.isHidden('#home-resume'), `${label}: dados de versões anteriores não são restaurados`);
  check(await page.evaluate(() => localStorage.getItem('descoberta-olfativa:v1')) === null, `${label}: chave obsoleta removida`);

  // usuário A: teste incompleto é retomado após fechar e reabrir
  await page.click('#cta-start');
  await rate('sauvage', 'Sauvage', 'Amo');
  await rate('khamrah', 'Khamrah', 'Gosto');
  await page.close();
  page = await ctx.newPage();
  await page.goto(base);
  check(await page.isVisible('#home-resume'), `${label}: teste incompleto oferece "continuar de onde parei"`);
  await page.click('#home-resume button');
  check(await pickCount() === 2, `${label}: progresso incompleto restaurado`);

  // A conclui o teste (um item de cache de catálogo deve sobreviver à limpeza)
  await page.evaluate(() => sessionStorage.setItem('do:scento:teste-cache', 'mantido'));
  await page.click('#to-prefs');
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  check(await page.evaluate(() => localStorage.getItem('descoberta-olfativa:progresso:v2')) === null, `${label}: concluído → respostas apagadas`);
  check(await page.evaluate(() => sessionStorage.getItem('do:scento:teste-cache')) === 'mantido', `${label}: cache de catálogo preservado`);

  // voltar pelo histórico do navegador não recupera o teste concluído
  await page.goBack();
  await page.waitForTimeout(300);
  check(await pickCount() === 0, `${label}: histórico do navegador não restaura respostas`);

  // retorno ao início após concluir: experiência nova
  await page.goto(`${base}#inicio`);
  await page.waitForSelector('#view-inicio:not([hidden])');
  check(await page.isHidden('#home-resume'), `${label}: início após concluir não oferece "continuar"`);

  // usuário B no mesmo dispositivo
  await page.close();
  page = await ctx.newPage();
  await page.goto(base);
  await page.click('#cta-start');
  check(await pickCount() === 0, `${label}: segundo usuário começa sem as seleções do anterior`);
  await rate('aventus', 'Aventus', 'Amo');
  await page.goto(`${base}#resultado`);
  await page.reload();
  await page.waitForSelector('#view-preferencias:not([hidden]), #view-inicio:not([hidden])');
  check(!(await page.isVisible('#view-resultado:not([hidden])')), `${label}: endereço #resultado não reabre resultado sem cálculo`);

  // refazer análise limpa tudo
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  await page.locator('button', { hasText: /^Refazer a análise$/ }).click();
  await page.waitForSelector('#view-perfumes:not([hidden])');
  check(await pickCount() === 0, `${label}: refazer análise limpa as seleções`);
  await ctx.close();
}

// Fase 3: miniaturas de frascos (imagem autorizada, placeholder, falha de carregamento) e CTA do grupo de ofertas.
async function imagesAndCta(browser, base, { offersUrl = null, breakImages = false, label }) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  if (breakImages) await ctx.route('**/assets/bottles/**', (route) => route.fulfill({ status: 404, body: '' }));
  if (offersUrl) {
    const cfg = fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8').replace("offersGroupUrl: ''", `offersGroupUrl: '${offersUrl}'`);
    await ctx.route('**/js/config.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: cfg }));
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.click('#cta-start');
  const search = async (q, name) => {
    await page.fill('#search-input', q);
    await page.waitForFunction((n) => [...document.querySelectorAll('.result__name')].some((e) => e.textContent === n), name, { timeout: 5000 });
    return page.$$eval('.result__name', (els, n) => els.findIndex((e) => e.textContent === n), name);
  };
  const rate = async (q, name, label2) => {
    const idx = await search(q, name);
    await page.locator('.result__main').nth(idx).click();
    await page.locator('.result.is-open .result__rate button', { hasText: new RegExp(`^${label2}$`) }).click();
    await page.waitForFunction((n) => [...document.querySelectorAll('.pick__name')].some((e) => e.textContent === n), name);
  };

  let idx = await search('chanel no 5', 'Nº 5');
  const row = page.locator('.result').nth(idx);
  if (!breakImages) {
    await page.waitForFunction((i) => { const img = document.querySelectorAll('.result')[i]?.querySelector('.bottle img'); return img && img.complete && img.naturalWidth > 0; }, idx, { timeout: 5000 });
    const info = await row.locator('.bottle img').evaluate((img) => ({ lazy: img.loading, fit: getComputedStyle(img).objectFit, alt: img.alt, w: img.naturalWidth, h: img.naturalHeight, src: img.getAttribute('src') }));
    check(info.lazy === 'lazy' && info.fit === 'contain' && info.alt.includes('Nº 5') && info.src.startsWith('assets/bottles/'), `${label}: sugestão de busca com imagem autorizada, lazy, sem corte nem distorção`);
  } else {
    await page.waitForFunction((i) => document.querySelectorAll('.result')[i]?.querySelector('.bottle[data-placeholder] svg'), idx, { timeout: 5000 });
    check(await row.locator('.bottle img').count() === 0, `${label}: imagem indisponível vira placeholder neutro`);
  }
  idx = await search('sauvage', 'Sauvage');
  check(await page.locator('.result').nth(idx).locator('.bottle[data-placeholder] svg').count() === 1, `${label}: perfume sem imagem autorizada exibe placeholder`);

  await rate('chanel no 5', 'Nº 5', 'Amo');
  await rate('coco mademoiselle', 'Coco Mademoiselle', 'Gosto');
  await rate('la vie est belle', 'La Vie Est Belle', 'Gosto');
  check(await page.locator('.pick .bottle').count() === 3, `${label}: lista de selecionados com miniatura ou placeholder`);
  if (!breakImages) check(await page.locator('.pick .bottle img').count() === 1, `${label}: só o Nº 5 EDP usa foto na seleção`);

  await page.click('#to-prefs');
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  const recs = await page.locator('.rec').count();
  check(recs > 0 && await page.locator('.rec .bottle').count() === recs, `${label}: recomendações com miniatura ou placeholder (${recs})`);
  const cta = page.locator('#offers-cta');
  if (offersUrl) {
    check(await cta.isVisible() && (await cta.getAttribute('href')) === offersUrl && (await cta.textContent()).trim() === 'Quero entrar no grupo de ofertas', `${label}: CTA do grupo visível com o link configurado`);
    check((await page.textContent('#offers-title')).trim() === 'Agora você sabe o que procurar.', `${label}: título do CTA`);
    const after = await page.evaluate(() => { const o = document.querySelector('.offers'); const r = [...document.querySelectorAll('.rec')].pop(); return Boolean(o && r && (r.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(after, `${label}: CTA aparece depois das recomendações`);
    check(await page.locator('.offers a[href*="instagram.com/rogermayer_"]').count() === 1, `${label}: Instagram @rogermayer_ mantido no CTA`);
  } else {
    check(await page.locator('.offers').count() === 0 && await cta.count() === 0, `${label}: sem link válido, a seção do grupo fica oculta`);
  }
  check(!/R\$|preço/i.test(await page.textContent('body')), `${label}: sem preços`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, `${label}: sem rolagem horizontal no celular`);
  check(errors.length === 0, `${label}: sem erros de JavaScript ${errors.join(' | ')}`);
  await ctx.close();
}

(async () => {
  const server = await serve();
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  try {
    await journey(browser, base, { ...devices['iPhone 13'], userAgent: IG_UA }, 'Instagram (iPhone)');
    await journey(browser, base, { ...devices['Pixel 7'] }, 'Android (Chrome)');
    await journey(browser, base, { viewport: { width: 1280, height: 900 } }, 'Desktop');
    await persistence(browser, base);
    await imagesAndCta(browser, base, { label: 'Imagens e CTA sem link' });
    await imagesAndCta(browser, base, { label: 'CTA com link', offersUrl: 'https://example.com/grupo-de-teste' });
    await imagesAndCta(browser, base, { label: 'Imagens indisponíveis', breakImages: true });
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} verificação(ões) falharam` : '\nTodas as verificações passaram');
  process.exit(failures ? 1 : 0);
})();
