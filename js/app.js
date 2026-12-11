/**
 * Controlador da aplicação: estado, navegação, provedores e telas.
 */
import { APP_CONFIG } from './config.js';
import { $, $$, h, replace, announce } from './utils/dom.js';
import { createStore } from './utils/storage.js';
import { LocalProvider } from './providers/local-provider.js';
import { ScentoProvider } from './providers/scento-provider.js';
import { TenMlProvider, TENML_CREDIT } from './providers/tenml-provider.js';
import { NoteboxdProvider } from './providers/noteboxd-provider.js';
import { FragranticaProvider } from './providers/fragrantica-provider.js';
import { ManualProvider } from './providers/manual-provider.js';
import { CatalogService } from './services/catalog-service.js';
import { createFeatureModel } from './engine/features.js';
import { computeProfile, DEFAULT_ENGINE_CONFIG } from './engine/olfactory-profile.js';
import { rankRecommendations } from './engine/recommendation.js';
import { createLabeler } from './engine/narrative.js';
import { createSelectionView } from './ui/selection-view.js';
import { createPreferencesView } from './ui/preferences-view.js';
import { createResultView } from './ui/result-view.js';

const VIEWS = ['inicio', 'perfumes', 'preferencias', 'analise', 'resultado'];
const emptyState = () => ({ version: 2, status: 'em-andamento', selections: [], prefs: { intensity: null, liked: [], avoided: [], occasions: [], climates: [], audience: [] } });
// Mantém apenas as preferências conhecidas (descarta campos obsoletos de versões anteriores).
const PRESENCE_IDS = ['discreta', 'moderada', 'intensa', 'extrema', 'depende'];
// Rótulos de versões anteriores ou já convertidos → id interno da presença.
const PRESENCE_MIGRATION = { equilibrada: 'moderada', marcante: 'intensa', 'muito-marcante': 'extrema', 'extremamente-intensa': 'extrema', 'depende-da-ocasiao': 'depende' };
const pickPrefs = (p = {}) => {
  const base = emptyState().prefs;
  for (const k of Object.keys(base)) if (p[k] !== undefined) base[k] = p[k];
  if (base.intensity && !PRESENCE_IDS.includes(base.intensity)) base.intensity = PRESENCE_MIGRATION[base.intensity] || null;
  return base;
};

export async function startApp() {
  // Respostas de versões anteriores nunca são restauradas.
  for (const k of APP_CONFIG.legacyStorageKeys || []) createStore(k).clear();
  const store = createStore(APP_CONFIG.storageKey);
  const saved = store.load();
  const resumable = saved && saved.version === 2 && saved.status === 'em-andamento' && Array.isArray(saved.selections);
  if (saved && !resumable) store.clear();
  const app = {
    config: APP_CONFIG,
    engineConfig: DEFAULT_ENGINE_CONFIG,
    state: resumable ? { ...emptyState(), selections: saved.selections, prefs: pickPrefs(saved.prefs) } : emptyState(),
    // Resultado do teste concluído: existe só na memória desta página.
    completed: null,
    // O progresso só é salvo enquanto o teste está incompleto.
    save: () => { if (!app.completed) store.save(app.state); },
  };
  /** Encerra o teste concluído: apaga respostas da memória e do armazenamento (catálogo e caches são preservados). */
  app.resetTest = () => {
    app.state = emptyState();
    app.completed = null;
    store.clear();
    resultView?.clear?.();
  };

  // ---------------------------------------------------------------- UI utilitária
  let toastTimer;
  app.toast = (msg) => {
    const t = $('#toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 2600);
  };

  let lastFocus = null;
  app.openModal = (content, focusEl) => {
    lastFocus = document.activeElement;
    replace($('#modal-body'), content);
    $('#modal').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(() => (focusEl || $('.modal__close')).focus(), 30);
  };
  app.closeModal = () => {
    $('#modal').hidden = true;
    document.body.style.overflow = '';
    lastFocus?.focus?.();
  };
  $$('[data-close]').forEach((el) => el.addEventListener('click', app.closeModal));
  document.addEventListener('keydown', (e) => {
    if ($('#modal').hidden) return;
    if (e.key === 'Escape') app.closeModal();
    if (e.key === 'Tab') {
      const f = $$('#modal button, #modal a, #modal input, #modal select, #modal textarea').filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  // ---------------------------------------------------------------- Dados
  const cfg = APP_CONFIG.providers;
  const local = new LocalProvider({ baseUrl: cfg.local.baseUrl });
  const scento = new ScentoProvider(cfg.scento);
  const tenml = new TenMlProvider(cfg.tenml);
  const noteboxd = new NoteboxdProvider(cfg.noteboxd);
  const fragrantica = new FragranticaProvider(cfg.fragrantica);
  app.manual = new ManualProvider();
  app.catalog = new CatalogService({ providers: { local, manual: app.manual, remote: [scento, tenml, noteboxd], links: [fragrantica] }, config: APP_CONFIG });

  try {
    await app.catalog.init();
  } catch (err) {
    replace($('#main'), h('div', { class: 'container' },
      h('h2', { class: 'view__title' }, 'Não foi possível carregar o catálogo'),
      h('p', { class: 'view__lead' }, 'Verifique sua conexão e recarregue a página.'),
      h('button', { type: 'button', class: 'btn btn--primary', onclick: () => location.reload() }, 'Tentar novamente')));
    throw err;
  }
  {
    // Identificador discreto da versão publicada (app + catálogo efetivamente carregado).
    const m = local.manifest;
    const [, count, hash] = String(m.catalogVersion || '').split('+');
    const fv = $('#footer-version');
    if (fv) fv.textContent = `v${APP_CONFIG.appVersion} · catálogo ${hash || m.catalogVersion} · ${Number(count || m.recordCount).toLocaleString('pt-BR')} perfumes`;
  }
  app.taxonomy = local.taxonomy;
  app.model = createFeatureModel(app.taxonomy);
  app.labels = createLabeler(app.taxonomy);
  scento.setContext({ taxonomy: app.taxonomy, model: app.model });
  tenml.setContext({ taxonomy: app.taxonomy, model: app.model });
  app.manual.setContext({ model: app.model });

  // ---------------------------------------------------------------- Telas
  const selection = createSelectionView(app);
  const prefsView = createPreferencesView(app);
  const resultView = createResultView(app);

  function setActive(view) {
    VIEWS.forEach((v) => { $(`#view-${v}`).hidden = v !== view; });
    document.body.classList.toggle('is-home', view === 'inicio');
    $('#topbar').hidden = view === 'inicio';
    const order = ['perfumes', 'preferencias', 'resultado'];
    const idx = order.indexOf(view === 'analise' ? 'resultado' : view);
    $$('.stepper li').forEach((li, i) => {
      li.classList.toggle('is-active', i === idx);
      li.classList.toggle('is-done', i < idx);
      if (i === idx) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  const LOADING_TEXTS = ['Lendo as notas dos seus perfumes…', 'Cruzando famílias e acordes…', 'Comparando com o catálogo…', 'Compondo seu perfil olfativo…'];

  async function showResult() {
    setActive('analise');
    let i = 0;
    const txt = $('#loading-text');
    txt.textContent = LOADING_TEXTS[0];
    const timer = setInterval(() => { i = (i + 1) % LOADING_TEXTS.length; txt.textContent = LOADING_TEXTS[i]; }, 650);
    const started = performance.now();
    try {
      const entries = app.state.selections.map((s) => ({ record: s.record, rating: s.rating, relation: s.relation }));
      const profile = computeProfile(entries, app.state.prefs, app.model, app.engineConfig);
      const candidates = profile.hasSignal ? await app.catalog.getCandidates(profile) : [];
      const recs = rankRecommendations(profile, candidates, app.state.prefs, app.model, entries.map((e) => e.record));
      const wait = Math.max(0, 1400 - (performance.now() - started));
      await new Promise((r) => setTimeout(r, wait));
      resultView.render({ profile, recs });
      // Resultado gerado com sucesso: as respostas persistidas são apagadas; o resultado fica só em memória.
      app.completed = { at: Date.now() };
      store.clear();
      setActive('resultado');
      $('#result-title')?.focus?.();
      announce(profile.hasSignal ? `Seu perfil: ${profile.archetypes.primary.name}` : 'Resultado indisponível: faltam avaliações positivas');
    } catch (err) {
      console.error(err);
      app.toast('Algo deu errado ao calcular o resultado. Tente novamente.');
      setActive('preferencias');
    } finally {
      clearInterval(timer);
    }
  }

  app.navigate = (view, { push = true } = {}) => {
    if (!VIEWS.includes(view) || view === 'analise') view = 'inicio';
    // Teste concluído: sair do resultado (início, voltar do navegador, outra etapa) inicia uma experiência nova.
    if (app.completed) {
      if (view === 'resultado') { setActive('resultado'); return undefined; }
      app.resetTest();
    }
    if ((view === 'preferencias' || view === 'resultado') && !app.state.selections.length) view = 'perfumes';
    if (push && location.hash !== `#${view}`) history.pushState({ view }, '', `#${view}`);
    if (view === 'resultado') return showResult();
    if (view === 'perfumes') { selection.render(); if (matchMedia('(hover: hover)').matches) selection.focus(); }
    if (view === 'preferencias') prefsView.render();
    if (view === 'inicio') $('#home-resume').hidden = !app.state.selections.length;
    setActive(view);
    return undefined;
  };

  /** Reabre o teste recém-concluído para edição (volta a ser um teste em andamento). */
  app.editAnswers = () => {
    app.completed = null;
    resultView.clear();
    app.save();
    app.navigate('perfumes');
  };

  app.restart = () => {
    if (!app.completed && app.state.selections.length && !confirm('Começar uma nova análise? Suas avaliações atuais serão apagadas deste aparelho.')) return;
    app.resetTest();
    app.navigate('perfumes');
  };

  document.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav && !nav.disabled) {
      e.preventDefault();
      app.navigate(nav.dataset.nav);
    }
  });
  $('#to-result').addEventListener('click', () => app.navigate('resultado'));
  // Botão principal do início: sempre um teste novo. Quem quiser retomar usa "Continuar de onde parei".
  $('#cta-start').addEventListener('click', () => { app.resetTest(); app.navigate('perfumes'); });
  window.addEventListener('popstate', () => app.navigate(location.hash.slice(1) || 'inicio', { push: false }));

  $('#clear-data').addEventListener('click', () => {
    if (!confirm('Apagar todas as suas avaliações e preferências deste aparelho?')) return;
    app.resetTest();
    app.toast('Dados apagados.');
    app.navigate('inicio');
  });
  $('#open-about').addEventListener('click', () => app.openModal(aboutContent(app)));

  // Página restaurada do cache do navegador (voltar/avançar) depois de um teste concluído: começa do zero.
  window.addEventListener('pageshow', (e) => {
    if (e.persisted && app.completed) { app.resetTest(); history.replaceState({ view: 'inicio' }, '', '#inicio'); app.navigate('inicio', { push: false }); }
  });

  // Abertura do site: um resultado nunca é reaberto a partir do endereço; sem teste em andamento, começa no início.
  let initial = location.hash.slice(1) || 'inicio';
  if (initial === 'resultado' || initial === 'analise') initial = app.state.selections.length ? 'preferencias' : 'inicio';
  if (initial !== location.hash.slice(1)) history.replaceState({ view: initial }, '', `#${initial}`);
  app.navigate(initial, { push: false });
  return app;
}

function aboutContent(app) {
  const m = app.catalog.local.manifest;
  const scento = (m.sources || []).find((x) => x.id === 'scento-db');
  return h('div', {},
    h('h2', { id: 'modal-title' }, 'Metodologia, fontes e privacidade'),
    h('h3', {}, 'Como o perfil é calculado'),
    h('p', {}, 'Cada perfume é convertido em um vetor de 17 características olfativas a partir da família, do caráter (acordes) e das notas da pirâmide — família e acordes pesam mais do que notas isoladas. As avaliações têm pesos Amo +3, Gosto +1 e Não gosto −2. Características recorrentes em vários perfumes positivos ganham relevância; características negativas só são penalizadas quando se repetem entre os perfumes rejeitados e não aparecem fortemente entre os aprovados.'),
    h('p', {}, 'As recomendações combinam similaridade de cosseno com o seu perfil, a presença das notas recorrentes nas suas escolhas e, quando informados, presença da fragrância, clima, ocasião e público. Respostas iguais produzem sempre o mesmo resultado. O resultado descreve preferências olfativas — não é diagnóstico psicológico nem traço de personalidade.'),
    h('h3', {}, 'Fontes dos dados'),
    h('ul', {},
      h('li', {}, `Catálogo local: ${m.recordCount.toLocaleString('pt-BR')} fragrâncias. Base principal: `,
        h('a', { href: 'https://www.scento.com/perfume-database', target: '_blank', rel: 'noopener' }, 'Scento — https://www.scento.com/perfume-database'),
        `, licença `, h('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.pt-br', target: '_blank', rel: 'noopener' }, 'CC BY 4.0'),
        `, versão ${scento?.version || '—'}, obtida do `, h('a', { href: 'https://github.com/Scento-com/perfume-dataset', target: '_blank', rel: 'noopener' }, 'repositório oficial'), '.'),
      h('li', {}, 'Alterações realizadas sobre a base da Scento: notas e matérias-primas traduzidas para o português; famílias mapeadas para a taxonomia própria; concentrações normalizadas; registros duplicados removidos; acordes, presença, clima e ocasião estimados pelo algoritmo. Descrições textuais da fonte não são reproduzidas.'),
      h('li', {}, 'Pesquisa complementar: ', h('a', { href: 'https://www.scento.com/developers/perfume-api', target: '_blank', rel: 'noopener' }, 'Scento Perfume API'), ' (termos de uso da Scento), consultada apenas quando a base local traz poucos resultados. Somente o termo pesquisado é enviado e as respostas não são incorporadas à base.'),
      h('li', {}, 'Pesquisa e recomendações complementares: ', h('a', { href: TENML_CREDIT.url, target: '_blank', rel: 'noopener' }, TENML_CREDIT.text), ' (uso comercial gratuito com crédito, termos de 07/11/2026). Consultada quando a base local não encontra o perfume e para ampliar as recomendações. Somente o termo pesquisado ou as características predominantes do perfil são enviados; nada é salvo no catálogo publicado.'),
      h('li', {}, 'Perfumaria brasileira: catálogo próprio por marca em construção. Só entram perfumes com fonte verificável (preferencialmente o site oficial da marca), URL e data da consulta — por exemplo, as notas publicadas pela L\'Occitane au Brésil. Perfumes ainda não catalogados podem ser cadastrados manualmente — nesse caso os dados são os informados por você.'),
      h('li', {}, 'Base aberta complementar: ',
        h('a', { href: 'https://fragrancehunter.ai/studies/fragrance-notes-dataset', target: '_blank', rel: 'noopener' }, 'Fragrance Hunter — Fragrance Notes Dataset'),
        ' (licença ', h('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.pt-br', target: '_blank', rel: 'noopener' }, 'CC BY 4.0'),
        ', versão de 01/12/2026). Notas publicadas pelas marcas ou por varejistas, com a página de origem indicada em cada perfume. Alterações: títulos de varejo limpos (embalagem e público removidos), concentração extraída do título, notas traduzidas e mapeadas para a taxonomia própria; acordes da Fragrance Hunter usados como características. Usada só para perfumes que ainda não estavam no catálogo.'),
      h('li', {}, 'Chanel: notas, ano e perfumista de artigos da ',
        h('a', { href: 'https://en.wikipedia.org/', target: '_blank', rel: 'noopener' }, 'Wikipédia em inglês'),
        ' (colaboradores da Wikipédia, licença ', h('a', { href: 'https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br', target: '_blank', rel: 'noopener' }, 'CC BY-SA 4.0'),
        '), identificados como dados parciais. O link de cada artigo aparece no cartão do perfume.'),
      h('li', {}, 'Fotos de frascos: desativadas nesta versão. Os cards mostram só informações olfativas e editoriais (família, concentração, acordes, notas, clima e ocasiões); nenhuma foto é carregada.'),
      h('li', {}, 'Popularidade no Brasil: classificação editorial preliminar, sem números de vendas, avaliações ou buscas. Serve apenas para dar preferência a perfumes conhecidos quando a afinidade é muito próxima (a partir de 80% e até 7 pontos de diferença); não altera o perfil nem a afinidade exibida.'),
      h('li', {}, 'Fragrantica e Noteboxd: integrações desativadas. Nenhum dado dessas fontes é utilizado.')),
    h('p', {}, 'A licença CC BY 4.0 aplica-se aos dados da Scento. O código, o design e os textos da Descoberta Olfativa são autorais e não estão sob essa licença.'),
    h('p', {}, 'Acordes predominantes, climas e ocasiões exibidos nos perfumes são derivados pelo algoritmo a partir dos dados da fonte e identificados como estimativas. Público (masculino/feminino) só é indicado quando declarado no próprio nome comercial ou pela marca; perfumes sem público conhecido nunca são excluídos das recomendações. O índice de afinidade é uma estimativa de semelhança olfativa, não uma probabilidade de você gostar do perfume.'),
    h('p', {}, 'Fixação, projeção e duração da projeção nos cards são estimativas informativas, apresentadas em faixas. Vêm, nesta ordem, da própria marca (página oficial do produto), de uma base de relatos públicos de uso de fontes independentes (lojas, blogs, fóruns e avaliações de consumidores), consolidados pela mediana e pela faixa mais recorrente, com no mínimo dois relatos por campo, e, só para a projeção, do 10ML Fragrance Index (mesmo perfume, mesma concentração). Nada é deduzido da concentração, das notas nem do perfume original de um contratipo. Sem relatos suficientes, o card mostra “Sem dados suficientes”. Esses campos não alteram a afinidade, o ranking de popularidade, o DNA olfativo nem a escolha das recomendações.'),
    h('h3', {}, 'Privacidade'),
    h('p', {}, 'Não há cadastro, login ou coleta de dados pessoais. Enquanto o teste está em andamento, suas avaliações ficam somente no armazenamento local do seu navegador, para você poder continuar de onde parou; ao gerar o resultado, elas são apagadas. Também podem ser apagadas a qualquer momento em “Apagar meus dados”. As fontes tipográficas são carregadas do Google Fonts.'),
    h('p', { class: 'panel__note' }, 'Marcas e nomes de perfumes pertencem aos seus respectivos titulares e são citados apenas para identificação.'));
}
