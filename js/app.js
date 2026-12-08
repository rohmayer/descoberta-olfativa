/**
 * Controlador da aplicação: estado, navegação, provedores e telas.
 */
import { APP_CONFIG } from './config.js';
import { $, $$, h, replace, announce } from './utils/dom.js';
import { createStore } from './utils/storage.js';
import { LocalProvider } from './providers/local-provider.js';
import { ScentoProvider } from './providers/scento-provider.js';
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
const emptyState = () => ({ version: 1, selections: [], prefs: { intensity: null, liked: [], avoided: [], occasions: [], climates: [], audience: [] } });
// Mantém apenas as preferências conhecidas (descarta campos de versões anteriores, como faixa de preço).
const pickPrefs = (p = {}) => { const base = emptyState().prefs; for (const k of Object.keys(base)) if (p[k] !== undefined) base[k] = p[k]; return base; };

export async function startApp() {
  const store = createStore(APP_CONFIG.storageKey);
  const saved = store.load();
  const app = {
    config: APP_CONFIG,
    engineConfig: DEFAULT_ENGINE_CONFIG,
    state: saved && saved.version === 1 ? { ...emptyState(), ...saved, prefs: pickPrefs(saved.prefs) } : emptyState(),
    save: () => store.save(app.state),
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
  const noteboxd = new NoteboxdProvider(cfg.noteboxd);
  const fragrantica = new FragranticaProvider(cfg.fragrantica);
  app.manual = new ManualProvider();
  app.catalog = new CatalogService({ providers: { local, manual: app.manual, remote: [scento, noteboxd], links: [fragrantica] }, config: APP_CONFIG });

  try {
    await app.catalog.init();
  } catch (err) {
    replace($('#main'), h('div', { class: 'container' },
      h('h2', { class: 'view__title' }, 'Não foi possível carregar o catálogo'),
      h('p', { class: 'view__lead' }, 'Verifique sua conexão e recarregue a página.'),
      h('button', { type: 'button', class: 'btn btn--primary', onclick: () => location.reload() }, 'Tentar novamente')));
    throw err;
  }
  app.taxonomy = local.taxonomy;
  app.model = createFeatureModel(app.taxonomy);
  app.labels = createLabeler(app.taxonomy);
  scento.setContext({ taxonomy: app.taxonomy, model: app.model });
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
    if ((view === 'preferencias' || view === 'resultado') && !app.state.selections.length) view = 'perfumes';
    if (push && location.hash !== `#${view}`) history.pushState({ view }, '', `#${view}`);
    if (view === 'resultado') return showResult();
    if (view === 'perfumes') { selection.render(); if (matchMedia('(hover: hover)').matches) selection.focus(); }
    if (view === 'preferencias') prefsView.render();
    if (view === 'inicio') $('#home-resume').hidden = !app.state.selections.length;
    setActive(view);
    return undefined;
  };

  app.restart = () => {
    if (!confirm('Começar uma nova análise? Suas avaliações atuais serão apagadas deste aparelho.')) return;
    app.state = emptyState();
    store.clear();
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
  window.addEventListener('popstate', () => app.navigate(location.hash.slice(1) || 'inicio', { push: false }));

  $('#clear-data').addEventListener('click', () => {
    if (!confirm('Apagar todas as suas avaliações e preferências deste aparelho?')) return;
    app.state = emptyState();
    store.clear();
    app.toast('Dados apagados.');
    app.navigate('inicio');
  });
  $('#open-about').addEventListener('click', () => app.openModal(aboutContent(app)));

  app.navigate(location.hash.slice(1) || 'inicio', { push: false });
  return app;
}

function aboutContent(app) {
  const m = app.catalog.local.manifest;
  const scento = (m.sources || []).find((x) => x.id === 'scento-db');
  return h('div', {},
    h('h2', { id: 'modal-title' }, 'Metodologia, fontes e privacidade'),
    h('h3', {}, 'Como o perfil é calculado'),
    h('p', {}, 'Cada perfume é convertido em um vetor de 17 características olfativas a partir da família, do caráter (acordes) e das notas da pirâmide — família e acordes pesam mais do que notas isoladas. As avaliações têm pesos Amo +3, Gosto +1 e Não gosto −2. Características recorrentes em vários perfumes positivos ganham relevância; características negativas só são penalizadas quando se repetem entre os perfumes rejeitados e não aparecem fortemente entre os aprovados.'),
    h('p', {}, 'As recomendações combinam similaridade de cosseno com o seu perfil, a presença das notas recorrentes nas suas escolhas e, quando informados, intensidade, clima, ocasião e público. Respostas iguais produzem sempre o mesmo resultado. O resultado descreve preferências olfativas — não é diagnóstico psicológico nem traço de personalidade.'),
    h('h3', {}, 'Fontes dos dados'),
    h('ul', {},
      h('li', {}, `Catálogo local: ${m.recordCount.toLocaleString('pt-BR')} fragrâncias. Base principal: `,
        h('a', { href: 'https://www.scento.com/perfume-database', target: '_blank', rel: 'noopener' }, 'Scento — https://www.scento.com/perfume-database'),
        `, licença `, h('a', { href: 'https://creativecommons.org/licenses/by/4.0/deed.pt-br', target: '_blank', rel: 'noopener' }, 'CC BY 4.0'),
        `, versão ${scento?.version || '—'}, obtida do `, h('a', { href: 'https://github.com/Scento-com/perfume-dataset', target: '_blank', rel: 'noopener' }, 'repositório oficial'), '.'),
      h('li', {}, 'Alterações realizadas sobre a base da Scento: notas e matérias-primas traduzidas para o português; famílias mapeadas para a taxonomia própria; concentrações normalizadas; registros duplicados removidos; acordes, intensidade, clima e ocasião estimados pelo algoritmo. Descrições textuais da fonte não são reproduzidas.'),
      h('li', {}, 'Pesquisa complementar: ', h('a', { href: 'https://www.scento.com/developers/perfume-api', target: '_blank', rel: 'noopener' }, 'Scento Perfume API'), ' (termos de uso da Scento), consultada apenas quando a base local traz poucos resultados. Somente o termo pesquisado é enviado e as respostas não são incorporadas à base.'),
      h('li', {}, 'Perfumaria brasileira: catálogo próprio por marca em construção. Só entram perfumes com fonte verificável (preferencialmente o site oficial da marca), URL e data da consulta. Perfumes ainda não catalogados podem ser cadastrados manualmente — nesse caso os dados são os informados por você.'),
      h('li', {}, 'Fragrantica e Noteboxd: integrações desativadas. Nenhum dado dessas fontes é utilizado.')),
    h('p', {}, 'A licença CC BY 4.0 aplica-se aos dados da Scento. O código, o design e os textos da Descoberta Olfativa são autorais e não estão sob essa licença.'),
    h('p', {}, 'Intensidade, acordes predominantes, climas e ocasiões exibidos nos perfumes são derivados pelo algoritmo a partir dos dados da fonte e identificados como estimativas. Público (masculino/feminino) só é indicado quando declarado no próprio nome comercial ou pela marca. O índice de afinidade é uma estimativa de semelhança olfativa, não uma probabilidade de você gostar do perfume.'),
    h('h3', {}, 'Privacidade'),
    h('p', {}, 'Não há cadastro, login ou coleta de dados pessoais. Suas avaliações ficam somente no armazenamento local do seu navegador e podem ser apagadas a qualquer momento em “Apagar meus dados”. As fontes tipográficas são carregadas do Google Fonts.'),
    h('p', { class: 'panel__note' }, 'Marcas e nomes de perfumes pertencem aos seus respectivos titulares e são citados apenas para identificação.'));
}
