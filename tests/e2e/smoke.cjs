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
  await ctx.route('https://mcp.10ml.com/**', (route) => route.abort('failed'));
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
  // v1.4: presença da fragrância (sem a palavra "intensidade")
  const prefsText = await page.textContent('#prefs-form');
  check(prefsText.includes('Como você prefere que seu perfume seja percebido?') && prefsText.includes('Escolha a presença que mais combina com você.'), `${label}: nova pergunta sobre presença da fragrância`);
  const presOpts = await page.$$eval('#prefs-form fieldset:first-of-type button', (b) => b.map((x) => x.textContent.trim()));
  check(JSON.stringify(presOpts) === JSON.stringify(['Discreta', 'Equilibrada', 'Marcante', 'Muito marcante', 'Depende da ocasião']), `${label}: opções de presença (${presOpts.join(', ')})`);
  check(!/intensidade/i.test(prefsText), `${label}: preferências sem "intensidade"`);
  await page.locator('#prefs-form button', { hasText: /^Marcante$/ }).click();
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

  // v1.4: resultado sem intensidade, sem confiança, sem faixa de público; cards objetivos
  const resultText = await page.textContent('#result-root');
  check(!/intensidade/i.test(resultText), `${label}: nenhuma ocorrência de "intensidade" no resultado`);
  check(/Presença preferida\s*Marcante/.test(resultText), `${label}: campo "Presença preferida: Marcante"`);
  check(resultText.includes('Você também aprecia fragrâncias de presença marcante, que deixam sua assinatura por onde passa.'), `${label}: frase natural da presença`);
  check(!/Confiança da análise/i.test(resultText) && await page.locator('.confidence, .ring').count() === 0, `${label}: sem card "Confiança da análise"`);
  check(!resultText.includes('O público sugerido pela marca não é conhecido'), `${label}: sem a faixa bege sobre público`);
  check(!/Recomendada porque/.test(resultText) && await page.locator('.rec__why').count() === 0, `${label}: cards sem parágrafos de justificativa`);
  const cards = await page.$$eval('.rec', (els) => els.map((e) => ({
    tags: [...e.querySelectorAll('.rec__tags .tag')].map((t) => t.textContent),
    facts: [...e.querySelectorAll('.rec__fact dt')].map((t) => t.firstChild.textContent),
    longest: Math.max(0, ...[...e.querySelectorAll('p, dd')].filter((x) => !x.closest('details')).map((x) => x.textContent.length)),
  })));
  check(cards.every((c) => c.tags.length >= 1 && c.facts.includes('Acordes') && c.facts.includes('Notas')), `${label}: cards com categoria, acordes e notas`);
  check(cards.filter((c) => c.tags.length >= 3).length >= 3, `${label}: categoria, família e concentração exibidas quando existem`);
  check(cards.some((c) => c.facts.includes('Clima')) && cards.some((c) => c.facts.includes('Ocasiões')), `${label}: clima e ocasiões exibidos`);
  check(cards.every((c) => c.longest < 140), `${label}: sem textos longos nos cards (${Math.max(...cards.map((c) => c.longest))} caracteres)`);
  // v1.4.6: desempenho estimado — três campos no padrão dos demais; faixas e níveis padronizados; aviso único na seção.
  await page.waitForFunction(() => ![...document.querySelectorAll('.rec__perf-value')].some((e) => e.textContent === 'Consultando…'), null, { timeout: 15000 });
  const perf = await page.$$eval('.rec', (els) => els.map((e) => {
    const rows = [...e.querySelectorAll('.rec__fact--perf')];
    const dts = [...e.querySelectorAll('.rec__fact dt')].map((t) => t.firstChild.textContent);
    const src = [...e.querySelectorAll('.rec__source')].find((x) => x.textContent.startsWith('Fixação e projeção:'));
    return {
      labels: rows.map((r) => r.querySelector('dt').textContent),
      values: rows.map((r) => r.querySelector('dd').textContent),
      afterNotes: dts.indexOf('Fixação estimada') > dts.indexOf('Notas'),
      cardNote: [...e.querySelectorAll('.rec__perf-note')].some((n) => !n.hidden),
      hasSource: Boolean(src && !src.hidden),
      numeric: /\d+\s*%|confian/i.test(rows.map((r) => r.textContent).join(' ')),
    };
  }));
  const LON = ['Até 4 horas', '4 a 6 horas', '6 a 8 horas', '8 a 10 horas', '10 a 12 horas', '12 horas ou mais', 'Sem dados suficientes'];
  const PRJ = ['Discreta', 'Moderada', 'Forte', 'Muito forte', 'Sem dados suficientes'];
  check(perf.every((c) => JSON.stringify(c.labels) === JSON.stringify(['Fixação estimada', 'Projeção estimada', 'Duração da projeção']) && c.afterNotes), `${label}: "Fixação estimada", "Projeção estimada" e "Duração da projeção" em todos os cards`);
  check(perf.every((c) => LON.includes(c.values[0]) && PRJ.includes(c.values[1]) && !c.numeric), `${label}: faixas e níveis padronizados, sem indicador numérico de confiança`);
  check(perf.filter((c) => !c.hasSource).every((c) => c.values.every((v) => v === 'Sem dados suficientes')), `${label}: sem fonte (10ML fora do ar) → "Sem dados suficientes", nada estimado pela concentração`);
  check(perf.some((c) => c.hasSource && c.values[0] !== 'Sem dados suficientes'), `${label}: ao menos um card com fixação da base (${perf.filter((c) => c.hasSource).length} de ${perf.length})`);
  check(perf.every((c) => !c.cardNote), `${label}: sem aviso repetido em cada card`);
  const notices = await page.$$eval('.perf-notice', (els) => els.filter((x) => x.offsetParent !== null).map((x) => x.textContent));
  check(notices.length === 1 && notices[0] === 'As estimativas de fixação e projeção são baseadas em informações disponíveis e relatos de utilização, podendo variar conforme a pele, o clima e a aplicação.', `${label}: aviso único e discreto na seção de recomendações, com a redação exata`);
  check(resultText.includes('O índice de afinidade mede semelhança olfativa com seu perfil e não é garantia de satisfação. Antes de comprar um frasco completo, experimente um decant/amostra fracionada para entender o comportamento na sua pele.'), `${label}: aviso de afinidade com a redação exata`);
  const groupLinks = await page.$$eval('a[data-cta="offers"]', (a) => a.filter((x) => x.offsetParent !== null).map((x) => x.href));
  const instaLinks = await page.$$eval('a[data-cta="instagram"]', (a) => a.filter((x) => x.offsetParent !== null).map((x) => x.href));
  check(groupLinks.length === 1 && groupLinks[0] === 'https://chat.whatsapp.com/C6Pg1bydRKvFms4UUFyoVg', `${label}: um botão visível do grupo, com o link real`);
  check(instaLinks.length === 1 && instaLinks[0] === 'https://www.instagram.com/rogermayer_/', `${label}: um botão visível do Instagram, com o link real`);
  check(/^v\d+\.\d+\.\d+ · catálogo /.test(await page.textContent('#footer-version')), `${label}: versão no rodapé`);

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
  await ctx.route('https://mcp.10ml.com/**', (route) => route.abort('failed'));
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
  check(await page.waitForSelector('#home-resume:not([hidden])', { timeout: 8000 }).then(() => true).catch(() => false), `${label}: teste incompleto oferece "continuar de onde parei"`);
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

// Cards tipográficos sem fotos de frascos (v1.4.4) e CTA do grupo de ofertas.
async function imagesAndCta(browser, base, { offersUrl, breakImages = false, label }) {
  const expected = offersUrl === undefined ? 'https://chat.whatsapp.com/C6Pg1bydRKvFms4UUFyoVg' : offersUrl;
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: 'block' });
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://mcp.10ml.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  if (breakImages) await ctx.route('**/assets/bottles/**', (route) => route.fulfill({ status: 404, body: '' }));
  if (offersUrl !== undefined) {
    const cfg = fs.readFileSync(path.join(ROOT, 'js', 'config.js'), 'utf8').replace(/offersGroupUrl: '[^']*'/, `offersGroupUrl: '${offersUrl || ''}'`);
    await ctx.route('**/js/config.js', (route) => route.fulfill({ status: 200, contentType: 'text/javascript', body: cfg }));
  }
  const page = await ctx.newPage();
  const errors = [];
  const bottleRequests = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { if (/\/assets\/bottles\//.test(r.url())) bottleRequests.push(r.url()); });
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

  // v1.4.4: fotos de frascos desligadas (APP_CONFIG.features.bottleImages = false). Nenhuma foto,
  // placeholder ou ícone ocupa o espaço do frasco, e nenhum arquivo de assets/bottles é baixado.
  const noBottle = async (scope) => page.locator(`${scope} .bottle, ${scope} img`).count();
  await search('chanel no 5', 'Nº 5');
  check(await noBottle('.result') === 0, `${label}: busca sem foto, placeholder ou ícone de frasco`);
  await search('sauvage', 'Sauvage');
  check(await noBottle('.result') === 0, `${label}: perfume sem imagem também sem placeholder`);
  const nameStyle = await page.locator('.result__name').first().evaluate((e) => getComputedStyle(e).fontFamily);
  check(/serif/i.test(nameStyle), `${label}: nome do perfume em tipografia serifada no resultado da busca`);

  await rate('chanel no 5', 'Nº 5', 'Amo');
  await rate('coco mademoiselle', 'Coco Mademoiselle', 'Gosto');
  await rate('la vie est belle', 'La Vie Est Belle', 'Gosto');
  check(await noBottle('.pick') === 0, `${label}: selecionados sem foto nem placeholder`);

  await page.click('#to-prefs');
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  const recs = await page.locator('.rec').count();
  check(recs > 0 && await noBottle('.rec') === 0, `${label}: recomendações tipográficas, sem foto nem placeholder (${recs})`);
  const recInfo = await page.locator('.rec').first().evaluate((el) => ({
    brand: el.querySelector('.rec__brand')?.textContent, name: el.querySelector('.rec__name')?.textContent,
    score: el.querySelector('.rec__score strong')?.textContent, tags: el.querySelectorAll('.rec__tags .tag').length,
    facts: [...el.querySelectorAll('.rec__fact dt, .rec__facts dt')].map((d) => d.textContent),
  }));
  check(recInfo.brand && recInfo.name && /%$/.test(recInfo.score || '') && recInfo.tags > 0, `${label}: card com marca, nome, afinidade e etiquetas`);
  check(bottleRequests.length === 0, `${label}: nenhuma foto de frasco baixada (${bottleRequests.length})`);
  const cta = page.locator('.cta-inline a[data-cta="offers"]');
  if (expected) {
    check(await cta.isVisible() && (await cta.getAttribute('href')) === expected && (await cta.textContent()).trim() === 'Entrar no grupo de ofertas', `${label}: CTA do grupo visível com o link configurado`);
    check((await page.textContent('.cta-inline .cta-card--offers h3')).trim() === 'Seu próximo perfume pode estar aqui.', `${label}: título do CTA`);
    const after = await page.evaluate(() => { const o = document.querySelector('.cta-inline'); const r = [...document.querySelectorAll('.rec')].pop(); return Boolean(o && r && (r.compareDocumentPosition(o) & Node.DOCUMENT_POSITION_FOLLOWING)); });
    check(after, `${label}: no celular, os cards aparecem depois das recomendações, integrados ao conteúdo`);
    const order = await page.$$eval('.cta-inline .cta-card', (c) => c.map((x) => x.className));
    check(/offers/.test(order[0]) && /insta/.test(order[1] || ''), `${label}: grupo de ofertas antes do Instagram`);
    check(await page.locator('.cta-inline a[data-cta="instagram"][href="https://www.instagram.com/rogermayer_/"]').isVisible(), `${label}: Instagram @rogermayer_ no card secundário`);
    check(await page.locator('.result-aside').isHidden(), `${label}: painel lateral oculto em tela pequena (sem duplicar CTAs)`);
  } else {
    check(await page.locator('[data-cta="offers"]').count() === 0, `${label}: sem link válido, o card do grupo fica oculto`);
  }
  check(!/R\$|preço/i.test(await page.textContent('body')), `${label}: sem preços`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(!overflow, `${label}: sem rolagem horizontal no celular`);
  check(errors.length === 0, `${label}: sem erros de JavaScript ${errors.join(' | ')}`);
  await ctx.close();
}

/** Painel lateral no desktop: acompanha a rolagem e não cobre conteúdo nem rodapé. */
async function stickySidebar(browser, base) {
  const label = 'Painel lateral (desktop)';
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: 'block' });
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://mcp.10ml.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.click('#cta-start');
  for (const [q, n] of [['sauvage', 'Sauvage'], ['aventus', 'Aventus'], ['libre', 'Libre']]) {
    await page.fill('#search-input', q);
    await page.waitForFunction((x) => [...document.querySelectorAll('.result__name')].some((e) => e.textContent === x), n, { timeout: 5000 });
    const i = await page.$$eval('.result__name', (els, x) => els.findIndex((e) => e.textContent === x), n);
    await page.locator('.result__main').nth(i).click();
    await page.locator('.result.is-open .result__rate button', { hasText: /^Amo$/ }).click();
  }
  await page.click('#to-prefs');
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  const aside = page.locator('.result-aside__inner');
  check(await aside.isVisible(), `${label}: painel visível ao lado do resultado`);
  check(await page.locator('.cta-inline').isHidden(), `${label}: versão compacta oculta no desktop (sem duplicar)`);
  const order = await page.$$eval('.result-aside .cta-card', (c) => c.map((x) => x.className));
  check(/offers/.test(order[0]) && /insta/.test(order[1] || ''), `${label}: grupo de ofertas primeiro, Instagram depois`);
  const overlapAt = async () => page.evaluate(() => {
    const a = document.querySelector('.result-aside__inner').getBoundingClientRect();
    const hits = [...document.querySelectorAll('.result-body .panel, .result-body .rec, .result-body .btn, .radar, .footer')].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width && r.height && !(r.right <= a.left || r.left >= a.right || r.bottom <= a.top || r.top >= a.bottom);
    });
    return { top: Math.round(a.top), visible: a.bottom > 0 && a.top < innerHeight, hits: hits.length };
  });
  const positions = [];
  for (const y of [0, 900, 1800, 2700, 99999]) {
    await page.evaluate((v) => window.scrollTo(0, v), y);
    await page.waitForTimeout(150);
    positions.push(await overlapAt());
  }
  check(positions.every((p) => p.hits === 0), `${label}: não sobrepõe DNA, gráficos, cards, botões nem rodapé`);
  check(positions.slice(1, 4).every((p) => p.visible && p.top >= 60 && p.top <= 120), `${label}: acompanha a rolagem (topo em ${positions.map((p) => p.top).join(', ')} px)`);
  await page.evaluate(() => window.scrollTo(0, 1200));
  const [popup] = await Promise.all([ctx.waitForEvent('page'), page.locator('.result-aside a[data-cta="offers"]').click()]);
  check(popup.url().startsWith('https://chat.whatsapp.com/C6Pg1bydRKvFms4UUFyoVg') || popup.url() === 'about:blank', `${label}: botão do grupo abre o link em nova aba`);
  await popup.close();
  check(errors.length === 0, `${label}: sem erros de JavaScript ${errors.join(' | ')}`);
  await ctx.close();
}

/** Fonte externa 10ML (respostas reais gravadas): resultado, crédito visível e sem selo "Externo". */
async function externalSource(browser, base) {
  const label = 'Fonte externa 10ML';
  const fx = (f) => fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', f), 'utf8');
  const ctx = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  await ctx.route('https://mcp.10ml.com/**', (route) => {
    const u = route.request().url();
    const body = u.includes('/perfumes/french-avenue-vulcan-feu') ? fx('10ml-detail-vulcan-feu.json')
      : /[?&]q=vulcan/.test(u) ? fx('10ml-search-vulcan-feu.json') : '{"total":0,"results":[]}';
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.click('#cta-start');
  await page.fill('#search-input', 'vulcan feu');
  await page.waitForFunction(() => [...document.querySelectorAll('.result__name')].some((e) => e.textContent === 'Vulcan Feu'), null, { timeout: 8000 });
  const listText = await page.textContent('#search-results');
  check(!/Externo/.test(listText), `${label}: sem selo "Externo" nos resultados`);
  check(await page.locator('#search-footer a.credit-link[href="https://10ml.com/perfume-api"]', { hasText: 'Data: 10ML Fragrance Index' }).isVisible(), `${label}: crédito "Data: 10ML Fragrance Index" visível com link`);
  const i = await page.$$eval('.result__name', (els) => els.findIndex((e) => e.textContent === 'Vulcan Feu'));
  await page.locator('.result__main').nth(i).click();
  await page.locator('.result.is-open .result__rate button', { hasText: /^Amo$/ }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('.pick__name')].some((e) => e.textContent === 'Vulcan Feu'), null, { timeout: 8000 });
  check(await page.locator('.pick a.credit-link', { hasText: 'Data: 10ML Fragrance Index' }).count() === 1, `${label}: perfume selecionado mostra o crédito da fonte`);
  check(errors.length === 0, `${label}: sem erros de JavaScript ${errors.join(' | ')}`);
  await ctx.close();
}

/** v1.4.6: projeção via 10ML simulada (todo perfume consultado "existe" como Eau de Parfum, longevidade 4 e projeção 3). */
async function performanceCards(browser, base) {
  const label = 'Desempenho estimado (10ML simulada)';
  // Registros sem concentração não recebem o dado de nenhuma versão (ver TenMlProvider.performanceFor).
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await ctx.route('https://www.scento.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.googleapis.com/**', (route) => route.abort('failed'));
  await ctx.route('https://fonts.gstatic.com/**', (route) => route.abort('failed'));
  const asked = [];
  await ctx.route('https://mcp.10ml.com/**', (route) => {
    const u = new URL(route.request().url());
    const m = /\/perfumes\/([^/]+)$/.exec(u.pathname);
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (m && u.searchParams.get('house')) {
      const name = decodeURIComponent(m[1]);
      asked.push(name);
      return json(200, { found: true, exact: true, perfume: { id: 'stub-perfume', name, house: u.searchParams.get('house'), concentration: 'EDP', longevity: 4, projection: 3 } });
    }
    if (m) return json(404, { found: false });
    return json(200, { total: 0, results: [] });
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await page.click('#cta-start');
  for (const [q, r] of [['sauvage', 'Amo'], ['aventus', 'Amo']]) {
    await page.fill('#search-input', q);
    await page.waitForFunction((t) => [...document.querySelectorAll('.result__name')].some((e) => e.textContent.toLowerCase().startsWith(t)), q, { timeout: 10000 });
    await page.locator('.result__main').first().click();
    await page.locator('.result.is-open .result__rate button', { hasText: new RegExp(`^${r}$`) }).click();
  }
  await page.click('#to-prefs');
  await page.click('#to-result');
  await page.waitForSelector('#view-resultado:not([hidden]) .rec', { timeout: 15000 });
  await page.waitForFunction(() => ![...document.querySelectorAll('.rec__perf-value')].some((e) => e.textContent === 'Consultando…'), null, { timeout: 15000 });
  const cards = await page.$$eval('.rec', (els) => els.map((e) => ({
    edp: [...e.querySelectorAll('.rec__tags .tag')].some((t) => t.textContent === 'Eau de Parfum'),
    values: [...e.querySelectorAll('.rec__perf-value')].map((d) => d.textContent),
    credit: Boolean(e.querySelector('.rec__perf-note:not([hidden]) a[href="https://10ml.com/perfume-api"]')),
    catalog: [...e.querySelectorAll('.rec__source')].some((x) => !x.hidden && x.textContent.startsWith('Fixação e projeção:')),
  })));
  const viaTenml = cards.filter((c) => c.credit);
  check(viaTenml.length >= 1, `${label}: card com projeção da 10ML (${viaTenml.length} de ${cards.length})`);
  check(viaTenml.every((c) => c.values[1] === 'Moderada' && c.edp), `${label}: só a mesma concentração (Eau de Parfum) recebe a projeção, com crédito "Data: 10ML Fragrance Index"`);
  check(viaTenml.filter((c) => !c.catalog).every((c) => c.values[0] === 'Sem dados suficientes' && c.values[2] === 'Sem dados suficientes'), `${label}: escala de longevidade da 10ML não vira horas; duração sem dados`);
  check(cards.filter((c) => !c.edp && !c.catalog).every((c) => c.values.every((v) => v === 'Sem dados suficientes')), `${label}: outra concentração ou concentração não informada → "Sem dados suficientes"`);
  check(asked.length > 0 && asked.length <= 24, `${label}: consulta só os cards exibidos (${asked.length} consultas)`);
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
    await imagesAndCta(browser, base, { label: 'Cards e CTA sem link', offersUrl: '' });
    await imagesAndCta(browser, base, { label: 'CTA com o link real' });
    await stickySidebar(browser, base);
    await externalSource(browser, base);
    await performanceCards(browser, base);
    await imagesAndCta(browser, base, { label: 'Arquivos de frascos indisponíveis', breakImages: true });
  } finally {
    await browser.close();
    server.close();
  }
  console.log(failures ? `\n${failures} verificação(ões) falharam` : '\nTodas as verificações passaram');
  process.exit(failures ? 1 : 0);
})();
