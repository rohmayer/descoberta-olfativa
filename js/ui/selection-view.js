/**
 * Etapa 1 — pesquisa, seleção e avaliação de perfumes.
 */
import { $, h, replace, clear, announce, debounce } from '../utils/dom.js';
import { CATEGORY_LABELS, CONCENTRATION_LABELS, RATING_LABELS, RELATION_LABELS, PROVENANCE_LABELS } from './labels.js';
import { sanitizeInput } from '../utils/text.js';
import { MANUAL_CATEGORIES } from '../providers/manual-provider.js';
import { bottle } from './bottle.js';
import { evidenceLevel } from '../engine/recommendation.js';

const ICON_CHEV = () => h('svg', { class: 'result__chev', viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: 'M9 6l6 6-6 6', __svg: true }));
const ICON_X = () => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', __svg: true }, h('path', { d: 'M6 6l12 12M18 6L6 18', __svg: true }));

export function createSelectionView(app) {
  /**
   * Nota discreta para perfumes selecionados com poucos dados olfativos (v1.4.4).
   * busca: não influencia o DNA. familia: influência reduzida (peso pela evidência no perfil).
   */
  const EVIDENCE_NOTES = {
    busca: 'Sem dados olfativos publicados · não influencia o seu DNA olfativo',
    familia: 'Só a família olfativa publicada · influência reduzida no seu DNA olfativo',
  };
  function evidenceNote(r) {
    const level = r.searchOnly ? 'busca' : app.model ? evidenceLevel(r, app.model) : null;
    const text = EVIDENCE_NOTES[level];
    return text ? h('div', { class: 'pick__flags' }, h('span', { class: 'tag tag--muted', 'data-evidence': level }, text)) : null;
  }

  const input = $('#search-input');
  const resultsEl = $('#search-results');
  const footerEl = $('#search-footer');
  const spinner = $('#search-spinner');
  let current = { query: '', items: [], offset: 0, hasMore: false, remote: [] };
  let openId = null;
  let controller = null;
  let seq = 0;

  const selectedKey = (item) => item.id;
  const findSelection = (id) => app.state.selections.find((s) => s.record.id === id);

  async function runSearch(query, { append = false } = {}) {
    const q = sanitizeInput(query, 80);
    if (q.length < app.config.search.minChars) {
      current = { query: q, items: [], offset: 0, hasMore: false, remote: [] };
      clear(resultsEl);
      clear(footerEl);
      spinner.hidden = true;
      return;
    }
    controller?.abort();
    controller = new AbortController();
    const my = ++seq;
    spinner.hidden = false;
    try {
      const offset = append ? current.offset : 0;
      const res = await app.catalog.search(q, { offset, signal: controller.signal });
      if (my !== seq) return;
      current = {
        query: q,
        items: append ? current.items.concat(res.items) : res.items,
        offset: res.nextOffset,
        hasMore: res.hasMore,
        remote: append ? current.remote : res.remoteStatus,
        total: res.total,
      };
      renderResults();
      if (!append) announce(res.total ? `${res.total} resultado${res.total > 1 ? 's' : ''} para ${q}` : `Nenhum resultado para ${q}`);
    } catch (err) {
      if (my !== seq || err?.name === 'AbortError') return;
      replace(resultsEl, h('p', { class: 'notice' }, 'Não foi possível pesquisar agora. Verifique sua conexão e tente novamente.'));
    } finally {
      if (my === seq) spinner.hidden = true;
    }
  }

  const debounced = debounce((v) => runSearch(v), app.config.search.debounceMs);
  input.addEventListener('input', (e) => debounced(e.target.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      debounced.cancel();
      runSearch(input.value);
    } else if (e.key === 'ArrowDown') {
      const first = resultsEl.querySelector('.result__main');
      if (first) { e.preventDefault(); first.focus(); }
    }
  });
  resultsEl.addEventListener('keydown', (e) => {
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    const buttons = [...resultsEl.querySelectorAll('.result__main')];
    const i = buttons.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    if (e.key === 'ArrowDown') buttons[Math.min(buttons.length - 1, i + 1)].focus();
    else if (i === 0) input.focus();
    else buttons[i - 1].focus();
  });

  function metaLine(item) {
    // completeness 0 = só identificação (sem notas publicadas): localizável, sem influência no perfil.
    return [item.brand, CATEGORY_LABELS[item.category], CONCENTRATION_LABELS[item.concentration], item.completeness === 0 ? 'sem notas publicadas' : null].filter(Boolean).join(' · ');
  }

  function ratingButtons(currentRating, onRate, small = false) {
    return Object.entries(RATING_LABELS).map(([k, label]) => h('button', {
      type: 'button',
      class: `chip ${small ? 'chip--sm' : ''} rate-${k === 'nao-gosto' ? 'nao' : k}`,
      'aria-pressed': String(currentRating === k),
      onclick: () => onRate(k),
    }, label));
  }

  function renderResults() {
    clear(resultsEl);
    if (!current.items.length) {
      resultsEl.append(h('div', { class: 'empty' },
        h('p', {}, `Nenhum perfume encontrado para “${current.query}”.`),
        h('p', { class: 'results__note' }, 'Confira a grafia, tente só o nome ou só a marca — ou informe o perfume manualmente.'),
        h('button', { type: 'button', class: 'btn btn--ghost btn--sm', style: { marginTop: '.75rem' }, onclick: () => openManual(current.query) }, 'Informar manualmente')));
    }
    current.items.forEach((item) => {
      const sel = findSelection(item.id);
      const isOpen = openId === item.id;
      const row = h('div', { class: `result ${isOpen ? 'is-open' : ''} ${sel ? 'is-selected' : ''}` },
        h('button', {
          type: 'button', class: 'result__main', 'aria-expanded': String(isOpen),
          onclick: () => { openId = isOpen ? null : item.id; renderResults(); if (!isOpen) resultsEl.querySelector('.result.is-open .chip')?.focus(); },
        },
        bottle(item.image, { size: 'md', alt: `Frasco de ${item.name}` }),
        h('span', { class: 'result__text' },
          h('span', { class: 'result__name' }, item.name),
          h('span', { class: 'result__meta' }, metaLine(item)),
          sel ? h('span', { class: 'result__status' }, `Na sua seleção · ${RATING_LABELS[sel.rating]}`) : null),
        ICON_CHEV()),
        isOpen ? h('div', { class: 'result__rate', role: 'group', 'aria-label': `Avaliar ${item.name}` }, ratingButtons(sel?.rating, (r) => addItem(item, r))) : null);
      resultsEl.append(row);
    });

    clear(footerEl);
    if (current.hasMore) {
      footerEl.append(h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: () => runSearch(current.query, { append: true }) }, 'Carregar mais resultados'));
    }
    const remoteOk = current.remote.filter((r) => r.status === 'ok');
    const remoteFail = current.remote.filter((r) => r.status !== 'ok');
    if (remoteOk.length) footerEl.append(h('p', { class: 'results__note' }, `Também consultamos uma fonte externa (${remoteOk.map((r) => r.label).join(', ')}), porque a base local trouxe poucos resultados. Somente o termo pesquisado é enviado.`));
    // Crédito visível exigido pelos termos de fontes externas (ex.: "Data: 10ML Fragrance Index").
    const credits = new Map(current.items.filter((it) => it.credit?.url).map((it) => [it.credit.url, it.credit]));
    for (const c of credits.values()) footerEl.append(h('p', { class: 'results__note' }, h('a', { class: 'credit-link', href: c.url, target: '_blank', rel: 'noopener noreferrer' }, c.text)));
    if (remoteFail.length) footerEl.append(h('p', { class: 'results__note' }, 'A fonte externa não respondeu a tempo. Exibindo apenas a base local.'));
  }

  async function addItem(item, rating) {
    const existing = findSelection(item.id);
    if (existing) {
      existing.rating = rating;
      app.save();
      renderSelection();
      renderResults();
      announce(`${item.name}: ${RATING_LABELS[rating]}`);
      return;
    }
    let record = null;
    try {
      spinner.hidden = false;
      record = await app.catalog.resolve(item);
    } catch {
      record = null;
    } finally {
      spinner.hidden = true;
    }
    if (!record) {
      app.toast('Não foi possível carregar os dados deste perfume. Tente novamente.');
      return;
    }
    if (app.state.selections.some((s) => s.record.id === record.id)) {
      app.toast('Este perfume já está na sua seleção.');
      return;
    }
    app.state.selections.push({ record, rating, relation: null, addedAt: app.state.selections.length });
    app.save();
    openId = null;
    renderSelection();
    renderResults();
    announce(`${record.name} adicionado: ${RATING_LABELS[rating]}`);
    app.toast(`${record.name} · ${RATING_LABELS[rating]}`);
  }

  function renderSelection() {
    const list = $('#selection-list');
    clear(list);
    const sels = app.state.selections;
    $('#selection-count').textContent = String(sels.length);
    $('#selection-empty').hidden = sels.length > 0;
    sels.forEach((s) => {
      const r = s.record;
      const prov = r.provenance?.type;
      list.append(h('li', { class: 'pick' },
        h('div', { class: 'pick__head' },
          bottle(r.image, { size: 'sm', alt: `Frasco de ${r.name}` }),
          h('div', { class: 'pick__title' },
            h('span', { class: 'pick__name' }, r.name),
            h('span', { class: 'pick__brand' }, [r.brand, CATEGORY_LABELS[r.category], CONCENTRATION_LABELS[r.concentration]].filter(Boolean).join(' · '))),
          h('button', { type: 'button', class: 'pick__remove', 'aria-label': `Remover ${r.name}`, onclick: () => removeItem(r.id) }, ICON_X())),
        h('div', { class: 'pick__row', role: 'group', 'aria-label': `Avaliação de ${r.name}` },
          h('span', { class: 'pick__label' }, 'Sua avaliação'),
          h('div', { class: 'chips' }, ratingButtons(s.rating, (k) => { s.rating = k; app.save(); renderSelection(); renderResults(); }, true))),
        h('div', { class: 'pick__row', role: 'group', 'aria-label': `Relação com ${r.name}` },
          h('span', { class: 'pick__label' }, 'Sua relação (opcional)'),
          h('div', { class: 'chips' }, Object.entries(RELATION_LABELS).map(([k, label]) => h('button', {
            type: 'button', class: 'chip chip--sm', 'aria-pressed': String(s.relation === k),
            onclick: () => { s.relation = s.relation === k ? null : k; app.save(); renderSelection(); },
          }, label)))),
        evidenceNote(r),
        r.credit ? h('div', { class: 'pick__flags' }, h('a', { class: 'credit-link', href: r.credit.url, target: '_blank', rel: 'noopener noreferrer' }, r.credit.text))
          : prov && prov !== 'fonte-licenciada' ? h('div', { class: 'pick__flags' }, h('span', { class: 'tag tag--muted' }, r.source?.sourceType === 'base-aberta-licenciada' || prov === 'base-aberta' ? 'Fonte aberta · dados parciais' : prov === 'api-externa' ? (r.source?.cite || PROVENANCE_LABELS[prov]) : (PROVENANCE_LABELS[prov] || prov))) : null,
      ));
    });

    const positives = sels.filter((s) => (s.rating === 'amo' || s.rating === 'gosto') && !s.record.searchOnly).length;
    const hint = $('#selection-hint');
    const min = app.engineConfig.minPositiveRecommended;
    if (!sels.length) {
      hint.textContent = `Recomendamos ao menos ${min} avaliações positivas.`;
      hint.classList.remove('is-ok');
    } else if (positives < min) {
      const left = min - positives;
      hint.textContent = `Mais ${left} avaliação${left > 1 ? 'ões' : ''} positiva${left > 1 ? 's' : ''} deixa${left > 1 ? 'm' : ''} a análise mais consistente. Você também pode continuar agora.`;
      hint.classList.remove('is-ok');
    } else {
      hint.textContent = 'Ótimo: avaliações suficientes para uma análise consistente.';
      hint.classList.add('is-ok');
    }
    $('#to-prefs').disabled = sels.length === 0;
  }

  function removeItem(id) {
    const i = app.state.selections.findIndex((s) => s.record.id === id);
    if (i < 0) return;
    const [removed] = app.state.selections.splice(i, 1);
    app.save();
    renderSelection();
    renderResults();
    announce(`${removed.record.name} removido`);
  }

  // ------------------------------------------------ Registro manual
  function openManual(prefill = '') {
    const dims = [['fresco', 'Fresco'], ['citrico', 'Cítrico'], ['amadeirado', 'Amadeirado'], ['adocicado', 'Adocicado'], ['gourmand', 'Gourmand'], ['floral', 'Floral'], ['especiado', 'Especiado'], ['ambarado', 'Ambarado'], ['aromatico', 'Aromático'], ['aquatico', 'Aquático'], ['frutado', 'Frutado'], ['atalcado', 'Atalcado'], ['couro', 'Couro'], ['oud', 'Oud'], ['incensado', 'Incensado'], ['verde', 'Verde'], ['almiscarado', 'Almiscarado']];
    const chosen = new Set();
    let rating = 'amo';
    const err = h('p', { class: 'form-error', role: 'alert' });
    const datalist = h('datalist', { id: 'notes-list' }, app.taxonomy.materials.map((m) => h('option', { value: m.pt })));
    const nameIn = h('input', { id: 'm-name', maxlength: 80, required: true, value: prefill, autocomplete: 'off' });
    const brandIn = h('input', { id: 'm-brand', maxlength: 60, autocomplete: 'off' });
    const catSel = h('select', { id: 'm-cat' }, MANUAL_CATEGORIES.map((c) => h('option', { value: c }, CATEGORY_LABELS[c] || c)));
    const famSel = h('select', { id: 'm-fam' }, h('option', { value: '' }, 'Não sei'), Object.values(app.taxonomy.families).map((f) => h('option', { value: f.id }, f.label)));
    const notesIn = h('input', { id: 'm-notes', list: 'notes-list', autocomplete: 'off', placeholder: 'Ex.: bergamota, baunilha, oud' });
    const rateGroup = h('div', { class: 'chips' });
    const drawRate = () => replace(rateGroup, ratingButtons(rating, (k) => { rating = k; drawRate(); }, true));
    drawRate();

    const body = h('form', { novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      try {
        const notes = notesIn.value.split(/[,;]/).map((x) => x.trim()).filter(Boolean);
        const record = app.manual.create({ name: nameIn.value, brand: brandIn.value, category: catSel.value, family: famSel.value, dims: [...chosen], notes });
        if (app.state.selections.some((s) => s.record.id === record.id)) throw new Error('Este perfume já está na sua seleção.');
        app.state.selections.push({ record, rating, relation: null });
        app.save();
        renderSelection();
        app.closeModal();
        app.toast(`${record.name} adicionado (informado por você)`);
      } catch (ex) {
        err.textContent = ex.message;
      }
    } },
    h('h2', { id: 'modal-title' }, 'Informar um perfume'),
    h('p', {}, 'Use apenas o que você conhece. Nada é inventado: o perfume entra na análise somente com as características informadas, identificado como “informado por você”, e fica apenas no seu navegador.'),
    h('div', { class: 'field' }, h('label', { for: 'm-name' }, 'Nome do perfume'), nameIn),
    h('div', { class: 'field' }, h('label', { for: 'm-brand' }, 'Marca'), brandIn),
    h('div', { class: 'field' }, h('label', { for: 'm-cat' }, 'Categoria'), catSel),
    h('div', { class: 'field' }, h('label', { for: 'm-fam' }, 'Família olfativa (opcional)'), famSel),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Características que você percebe'),
      h('div', { class: 'chips' }, dims.map(([id, label]) => {
        const b = h('button', { type: 'button', class: 'chip chip--sm', 'aria-pressed': 'false', onclick: () => {
          if (chosen.has(id)) chosen.delete(id); else chosen.add(id);
          b.setAttribute('aria-pressed', String(chosen.has(id)));
        } }, label);
        return b;
      }))),
    h('div', { class: 'field' }, h('label', { for: 'm-notes' }, 'Notas conhecidas (opcional, separadas por vírgula)'), notesIn, datalist),
    h('div', { class: 'field' }, h('span', { class: 'field__label' }, 'Sua avaliação'), rateGroup),
    err,
    h('button', { type: 'submit', class: 'btn btn--primary', style: { width: '100%' } }, 'Adicionar à seleção'));
    app.openModal(body, nameIn);
  }

  $('#open-manual').addEventListener('click', () => openManual(input.value));

  return {
    render() {
      renderSelection();
      if (current.items.length) renderResults();
    },
    focus() {
      setTimeout(() => input.focus({ preventScroll: true }), 60);
    },
  };
}
