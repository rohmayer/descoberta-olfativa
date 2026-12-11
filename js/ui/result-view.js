/**
 * Etapa 3 — resultado: perfil, DNA olfativo, confiança, recomendações e compartilhamento.
 */
import { $, h, svg, replace } from '../utils/dom.js';
import { joinPt, capitalize } from '../utils/text.js';
import { describeProfile, OCCASION_LABELS, CLIMATE_LABELS } from '../engine/narrative.js';
import { INTENSITY_LABELS } from '../engine/olfactory-profile.js';
import { renderRadar, renderBars, radarValues } from './charts.js';
import { drawShareCard, canvasToBlob } from './share-card.js';
import { CATEGORY_LABELS, CONCENTRATION_LABELS, PROVENANCE_LABELS } from './labels.js';
import { bottle, bottleCredit } from './bottle.js';
import { performanceTexts, PERFORMANCE_NOTICE, NO_DATA } from '../services/performance.js';
import { TENML_CREDIT } from '../providers/tenml-provider.js';

// Selo exibido só para os níveis superiores (curadoria editorial; ver Metodologia).
const POPULARITY_TAGS = { 'muito-popular': 'Muito popular no Brasil', popular: 'Popular no Brasil', entusiastas: 'Reconhecido por entusiastas' };

/** Endereço do grupo de ofertas: somente https válido; caso contrário a seção fica oculta. */
export function offersGroupLink(config) {
  const u = String(config?.offersGroupUrl || '').trim();
  if (!u) return null;
  try { const url = new URL(u); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}

/** Aviso de afinidade (redação definida pelo proprietário: não alterar). */
export const AFFINITY_NOTICE = 'O índice de afinidade mede semelhança olfativa com seu perfil e não é garantia de satisfação. Antes de comprar um frasco completo, experimente um decant/amostra fracionada para entender o comportamento na sua pele.';

export function createResultView(app) {
  const root = $('#result-root');
  let last = null;
  let shareCanvas = null;

  function chipList(items) {
    return items.length ? h('div', { class: 'chips' }, items.map((t) => h('span', { class: 'chip chip--sm', style: { cursor: 'default' } }, t))) : h('p', { class: 'panel__note' }, 'Sem evidências suficientes.');
  }

  function recCard(item) {
    const r = item.record;
    const L = app.labels;
    const noteIds = [...new Set([...(item.reasons?.sharedNotes || []), ...(r.notes?.top || []), ...(r.notes?.heart || []), ...(r.notes?.base || []), ...(r.notes?.flat || [])])].slice(0, 5);
    const links = app.catalog.externalLinks(r);
    const accords = (r.accords || []).slice(0, 4).map((d) => capitalize(L.dim(d)));
    const climates = (r.climates || []).map((c) => capitalize((CLIMATE_LABELS[c] || c).replace('clima ', '')));
    const occasions = (r.occasions || []).slice(0, 3).map((o) => capitalize(OCCASION_LABELS[o] || o));
    // Acordes, clima e ocasiões dos registros são calculados pelo algoritmo a partir das notas e da fonte.
    const fact = (label, values, estimate) => (values.length
      ? h('div', { class: 'rec__fact' }, h('dt', {}, label, estimate ? h('span', { class: 'rec__est' }, 'estimativa') : null), h('dd', {}, values.join(' · ')))
      : null);
    const perf = performanceBlock(r);
    return h('article', { class: 'rec' },
      h('div', { class: 'rec__head' },
        bottle(r.image, { size: 'lg', alt: `Frasco de ${r.name}` }),
        h('div', { class: 'rec__top' },
          h('div', { class: 'rec__title' },
            h('p', { class: 'rec__brand' }, r.brand),
            h('h4', { class: 'rec__name' }, r.name)),
          h('div', { class: 'rec__score', 'aria-label': `Afinidade olfativa estimada de ${item.affinity}%` },
            h('strong', {}, `${item.affinity}%`), h('span', {}, 'afinidade')))),
      h('div', { class: 'rec__tags' },
        r.category ? h('span', { class: 'tag' }, CATEGORY_LABELS[r.category] || r.category) : null,
        r.family ? h('span', { class: 'tag tag--muted' }, L.family(r.family)) : null,
        r.concentration ? h('span', { class: 'tag tag--muted' }, CONCENTRATION_LABELS[r.concentration] || r.concentration) : null,
        POPULARITY_TAGS[r.popularityBR?.tier] ? h('span', { class: 'tag tag--pop' }, POPULARITY_TAGS[r.popularityBR.tier]) : null),
      h('dl', { class: 'rec__facts' },
        fact('Acordes', accords, r.provenance?.type !== 'base-aberta'),
        fact('Notas', noteIds.map((n) => L.note(n)), false),
        fact('Clima', climates, true),
        fact('Ocasiões', occasions, true),
        perf.rows),
      perf.note,
      // Crédito visível quando a fonte exige (10ML: "Data: 10ML Fragrance Index", com link).
      r.credit ? h('p', { class: 'rec__credit' }, h('a', { href: r.credit.url, target: '_blank', rel: 'noopener noreferrer' }, r.credit.text)) : null,
      h('details', { class: 'rec__more' },
        h('summary', {}, 'Fonte dos dados'),
        sourceLine(r),
        perf.source,
        bottleCredit(r.image),
        links.length ? h('div', { class: 'rec__links' }, links.map((l) => h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.label))) : null),
    );
  }

  /**
   * Desempenho estimado (v1.4.6): "Fixação estimada", "Projeção estimada" e "Duração da projeção", sempre visíveis.
   * Informativo: não participa da afinidade, do ranking, do DNA nem da seleção. Ordem por campo: a própria marca →
   * base de relatos consolidados → 10ML (consulta ao vivo, só a projeção). Sem dado seguro → "Sem dados suficientes".
   * O aviso sobre a variação fica uma única vez na seção de recomendações (PERFORMANCE_NOTICE), não em cada card.
   */
  function performanceBlock(r) {
    const known = app.catalog.knownPerformance?.(r) || null;
    const pending = Boolean(app.catalog.needsPerformanceLookup?.(r));
    const cell = () => h('dd', { class: 'rec__perf-value' });
    const cells = { longevity: cell(), projection: cell(), projectionDuration: cell() };
    const row = (label, el) => h('div', { class: 'rec__fact rec__fact--perf' }, h('dt', {}, label), el);
    const rows = [row('Fixação estimada', cells.longevity), row('Projeção estimada', cells.projection), row('Duração da projeção', cells.projectionDuration)];
    const credit = h('p', { class: 'rec__perf-note', hidden: true });
    const source = h('p', { class: 'rec__source', hidden: true });
    const fill = (p, waiting = false) => {
      const t = performanceTexts(p);
      for (const k of Object.keys(cells)) {
        const empty = t[k] === NO_DATA;
        // Enquanto a 10ML responde, só a projeção ausente fica "Consultando…".
        cells[k].textContent = waiting && empty && k === 'projection' ? 'Consultando…' : t[k];
        cells[k].classList.toggle('rec__perf-value--empty', empty);
      }
      const origins = new Set(Object.values(p?.sources || {}));
      // Crédito exigido pelos termos da 10ML onde os dados dela aparecem.
      if (origins.has('10ml')) {
        replace(credit, 'Projeção: ', h('a', { href: TENML_CREDIT.url, target: '_blank', rel: 'noopener noreferrer' }, TENML_CREDIT.text), '.');
        credit.hidden = false;
      } else credit.hidden = true;
      const parts = [];
      if (origins.has('marca')) parts.push('informado pela própria marca no site oficial');
      if (origins.has('relatos')) parts.push('consolidado de relatos públicos de uso de fontes independentes');
      if (parts.length) { replace(source, `Fixação e projeção: ${parts.join('; ')}.`); source.hidden = false; } else source.hidden = true;
    };
    fill(known, pending);
    if (pending) app.catalog.performanceFor(r).then((p) => fill(p)).catch(() => fill(known));
    return { rows, note: credit, source };
  }

  // "no site oficial da marca" ou "pela varejista Nordstrom" (sem o rótulo interno da base).
  function openSourceLabel(src) {
    if (src.sourceType === 'site-oficial') return 'no site oficial da marca';
    const name = String(src.sourceName || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return name ? `pela varejista ${name}` : 'por uma varejista';
  }

  function sourceLine(r) {
    if (r.source?.provider === '10ml') {
      return h('p', { class: 'rec__source' }, 'Fonte dos dados: perfil editorial do ',
        h('a', { href: r.credit?.url || r.source.url, target: '_blank', rel: 'noopener noreferrer' }, '10ML Fragrance Index'),
        r.source.familyLabel ? ` (família original: ${r.source.familyLabel})` : '', '. Acordes, clima e ocasiões adaptados pelo algoritmo.');
    }
    const curated = r.provenance?.type === 'curadoria-marca';
    const src = curated ? (r.source?.sources || [])[0] : null;
    const when = curated && r.source?.verifiedAt ? `, consultada em ${r.source.verifiedAt.split('-').reverse().join('/')}` : '';
    const partial = curated && r.provenance?.status === 'parcial' ? ' — dados parciais' : '';
    if (r.provenance?.type === 'base-aberta' && r.source?.dataset) {
      // Base aberta (ex.: Fragrance Hunter, CC BY 4.0): atribuição da base e da página de onde vieram as notas.
      return h('p', { class: 'rec__source' }, 'Fonte dos dados: ',
        h('a', { href: r.source.datasetUrl, target: '_blank', rel: 'noopener noreferrer' }, r.source.dataset.split(' — ')[0]),
        ` (${r.source.license})`, r.source.url ? ', notas publicadas ' : '',
        r.source.url ? h('a', { href: r.source.url, target: '_blank', rel: 'noopener noreferrer' }, openSourceLabel(r.source)) : '',
        ' — dados parciais.');
    }
    if (src?.type === 'base-aberta-licenciada') {
      // Fonte aberta de terceiros (ex.: Wikipédia, CC BY-SA): atribuição com link e licença.
      return h('p', { class: 'rec__source' }, 'Fonte dos dados: ',
        h('a', { href: src.url, target: '_blank', rel: 'noopener noreferrer' }, src.title || src.url),
        src.license ? ` (${src.license})` : '', `${partial}${when}.`);
    }
    return h('p', { class: 'rec__source' }, `Fonte dos dados: ${PROVENANCE_LABELS[r.provenance?.type] || 'não informada'}${partial}${when}.`);
  }

  function renderRecs(container, recs, filter = 'todas') {
    const list = filter === 'todas' ? recs.items : (recs.byCategory.find((g) => g.id === filter)?.items || []);
    let shown = filter === 'todas' ? 6 : list.length;
    const grid = h('div', { class: 'recs' });
    const more = h('div', { class: 'results__footer' });
    const draw = () => {
      replace(grid, list.slice(0, shown).map(recCard));
      replace(more, shown < list.length ? h('button', { type: 'button', class: 'btn btn--ghost btn--sm', onclick: () => { shown += 6; draw(); } }, 'Ver mais sugestões') : null);
    };
    draw();
    replace(container, grid, more);
  }

  function shareData(profile) {
    const L = app.labels;
    const a = profile.archetypes;
    return {
      name: a.primary.name,
      tagline: a.primary.tagline,
      secondary: a.secondary?.name || null,
      axes: radarValues(profile, app.taxonomy, app.model),
      accords: profile.accords.slice(0, 4).map((d) => capitalize(L.dim(d))),
      notes: profile.topNotes.slice(0, 4).map((n) => L.note(n.id).toLowerCase()),
      siteLabel: app.config.siteLabel,
      handle: app.config.instagramHandle,
    };
  }

  async function getShareCanvas() {
    if (!shareCanvas) shareCanvas = await drawShareCard(shareData(last.profile));
    return shareCanvas;
  }

  const isInAppBrowser = () => /Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent || '');

  async function shareImage() {
    try {
      const canvas = await getShareCanvas();
      const blob = await canvasToBlob(canvas);
      const file = blob && typeof File === 'function' ? new File([blob], 'meu-perfil-olfativo.png', { type: 'image/png' }) : null;
      if (file && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Meu perfil olfativo', text: `Meu perfil olfativo: ${last.profile.archetypes.primary.name}. Descubra o seu: ${app.config.siteUrl}` });
        return;
      }
      if (navigator.share) {
        await navigator.share({ title: 'Descoberta Olfativa', text: `Meu perfil olfativo: ${last.profile.archetypes.primary.name}. Descubra o seu:`, url: app.config.siteUrl });
        return;
      }
      showImage(canvas);
    } catch (err) {
      if (err?.name !== 'AbortError') showImage(await getShareCanvas());
    }
  }

  async function saveImage() {
    const canvas = await getShareCanvas();
    if (isInAppBrowser()) return showImage(canvas);
    const blob = await canvasToBlob(canvas);
    if (!blob) return showImage(canvas);
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: 'meu-perfil-olfativo.png' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    app.toast('Imagem salva. Se não aparecer, mantenha pressionada a pré-visualização.');
  }

  function showImage(canvas) {
    const img = h('img', { class: 'share-full', src: canvas.toDataURL('image/png'), alt: `Imagem do perfil olfativo ${last.profile.archetypes.primary.name} para Stories` });
    app.openModal(h('div', {},
      h('h2', { id: 'modal-title' }, 'Sua imagem para Stories'),
      h('p', {}, isInAppBrowser() ? 'Toque e segure a imagem para salvá-la. No navegador do Instagram, o download direto pode não estar disponível.' : 'Toque e segure (ou clique com o botão direito) para salvar a imagem.'),
      img));
  }

  async function copyLink() {
    const text = app.config.siteUrl;
    try {
      await navigator.clipboard.writeText(text);
      app.toast('Link copiado.');
    } catch {
      const ta = h('textarea', { readonly: true, style: { position: 'fixed', opacity: '0' } });
      ta.value = text;
      document.body.append(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { ok = false; }
      ta.remove();
      app.toast(ok ? 'Link copiado.' : text);
    }
  }

  function render({ profile, recs }) {
    last = { profile, recs };
    shareCanvas = null;
    const L = app.labels;
    const a = profile.archetypes;

    if (!profile.hasSignal) {
      replace(root,
        h('div', { class: 'result-hero' },
          h('p', { class: 'result-hero__kicker' }, 'Seu resultado'),
          h('h2', { class: 'result-hero__name', id: 'result-title' }, 'Ainda faltam pistas'),
          h('p', { class: 'result-hero__tagline' }, 'Precisamos de ao menos uma avaliação positiva ou de características que você aprecia.')),
        h('div', { class: 'result-body' },
          h('div', { class: 'panel prose' }, describeProfile(profile, L).map((t) => h('p', {}, t))),
          h('div', { style: { textAlign: 'center' } }, h('button', { type: 'button', class: 'btn btn--primary', onclick: () => app.navigate('perfumes') }, 'Avaliar perfumes'))));
      return;
    }

    const radar = radarValues(profile, app.taxonomy, app.model);
    const families = profile.familyAffinity.slice(0, 6);
    const maxFam = families[0]?.value || 1;
    // Presença preferida: só a resposta da pessoa (sem resposta, o campo não aparece).
    const presence = profile.intensity.source === 'informada' ? INTENSITY_LABELS[profile.intensity.level] : null;
    const climates = profile.climates.values.length ? profile.climates.values.map((c) => CLIMATE_LABELS[c] || c) : [];
    const occasions = profile.occasions.values.length ? profile.occasions.values.map((o) => OCCASION_LABELS[o] || o) : [];
    const conf = profile.confidence;
    const avoidedAll = [...new Set([...profile.avoidedDims, ...profile.explicitAvoided])];

    const recsContainer = h('div');
    const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Filtrar recomendações por categoria' });
    const groups = [{ id: 'todas', label: 'Todas' }, ...recs.byCategory.map((g) => ({ id: g.id, label: g.label.replace('Perfumaria ', '') }))];
    const drawTabs = (active) => replace(tabs, groups.map((g) => h('button', {
      type: 'button', role: 'tab', class: 'chip chip--sm', 'aria-selected': String(g.id === active), 'aria-pressed': String(g.id === active),
      onclick: () => { drawTabs(g.id); renderRecs(recsContainer, recs, g.id); },
    }, capitalize(g.label))));
    drawTabs('todas');
    if (!recs.insufficient) renderRecs(recsContainer, recs);

    const preview = h('img', { class: 'share-preview', alt: 'Pré-visualização da imagem para Stories' });
    getShareCanvas().then((c) => { preview.src = c.toDataURL('image/png'); }).catch(() => { preview.remove(); });

    const future = Object.entries(app.config.futureLinks).filter(([, v]) => v);
    const FUTURE_LABELS = { educationalContent: 'Conteúdos educativos', recommendationLinks: 'Links de recomendações', affiliateProgram: 'Programa de afiliados', decantStore: 'Loja de decants', consulting: 'Consultoria olfativa' };

    replace(root,
      h('header', { class: 'result-hero' },
        h('p', { class: 'result-hero__kicker' }, 'Seu perfil olfativo predominante'),
        h('h2', { class: 'result-hero__name', id: 'result-title' }, a.primary.name),
        h('p', { class: 'result-hero__tagline' }, a.primary.tagline),
        a.secondary ? h('p', { class: 'result-hero__secondary' }, 'Perfil secundário: ', h('strong', {}, a.secondary.name)) : null),

      h('div', { class: 'result-layout' },
      h('div', { class: 'result-body' },
        h('section', { class: 'panel prose', 'aria-label': 'Descrição personalizada' }, describeProfile(profile, L).map((t) => h('p', {}, t))),

        h('h3', { class: 'section-title' }, 'Seu DNA olfativo'),
        h('p', { class: 'section-lead' }, 'Calculado a partir das famílias, acordes e notas dos perfumes que você avaliou.'),
        h('div', { class: 'grid-2' },
          h('section', { class: 'panel' }, h('p', { class: 'panel__kicker' }, 'Radar'), h('h4', { class: 'panel__title' }, 'Equilíbrio olfativo'), renderRadar(radar)),
          h('section', { class: 'panel' }, h('p', { class: 'panel__kicker' }, 'Famílias'), h('h4', { class: 'panel__title' }, 'Afinidade por família'),
            renderBars(families.map((f) => ({ label: f.label, value: f.value / maxFam }))),
            h('p', { class: 'panel__note' }, 'Valores relativos à família de maior afinidade.'))),

        h('section', { class: 'panel' },
          h('dl', { class: 'kv' },
            h('div', {}, h('dt', {}, 'Principais acordes'), h('dd', {}, chipList(profile.accords.map((d) => capitalize(L.dim(d)))))),
            h('div', {}, h('dt', {}, 'Notas de maior afinidade'), h('dd', {}, chipList(profile.topNotes.slice(0, 6).map((n) => `${L.note(n.id)}${n.count > 1 ? ` · ${n.count}×` : ''}`)))),
            h('div', {}, h('dt', {}, 'Características secundárias'), h('dd', {}, chipList(profile.secondary.map((d) => capitalize(L.dim(d)))))),
            h('div', {}, h('dt', {}, 'Possivelmente evitadas'), h('dd', {}, chipList([...avoidedAll.map((d) => capitalize(L.dim(d))), ...profile.avoidedNotes.slice(0, 3).map((n) => L.note(n.id))]))),
            presence ? h('div', {}, h('dt', {}, 'Presença preferida'), h('dd', {}, presence)) : null,
            h('div', {}, h('dt', {}, 'Climas recomendados'), h('dd', {}, climates.length ? capitalize(joinPt(climates)) : 'Sem evidências suficientes')),
            h('div', {}, h('dt', {}, 'Ocasiões compatíveis'), h('dd', {}, occasions.length ? capitalize(joinPt(occasions)) : 'Sem evidências suficientes'))),
          h('p', { class: 'panel__note' }, 'Climas e ocasiões vêm das suas respostas ou, na ausência delas, dos dados de estação e horário dos perfumes avaliados positivamente.')),

        // Sem pontuação de confiança: quando há pouca informação, só uma orientação simples.
        conf.level === 'baixa' ? h('p', { class: 'notice' }, 'Para um resultado mais preciso, avalie mais perfumes que você conhece, incluindo alguns de que não gosta.') : null,

        h('h3', { class: 'section-title' }, 'Recomendações para você'),
        h('p', { class: 'section-lead' }, `Selecionadas entre ${app.catalog.local.recordCount.toLocaleString('pt-BR')} fragrâncias do catálogo, excluindo os perfumes que você já avaliou.`),
        recs.insufficient
          ? h('p', { class: 'notice' }, 'Não encontramos no catálogo disponível fragrâncias com afinidade suficiente para recomendar com segurança. Em vez de sugestões artificiais, preferimos indicar a limitação: avalie mais perfumes ou ajuste as preferências para ampliar as possibilidades.')
          : null,
        !recs.insufficient && recs.byCategory.length ? tabs : null,
        recsContainer,
        // Aviso único sobre fixação e projeção (redação do proprietário), discreto, para toda a seção.
        !recs.insufficient ? h('p', { class: 'perf-notice' }, PERFORMANCE_NOTICE) : null,
        h('p', { class: 'affinity-note' }, AFFINITY_NOTICE),

        ctaInline(),

        h('h3', { class: 'section-title' }, 'Compartilhe seu perfil'),
        h('section', { class: 'panel' },
          h('p', { class: 'section-lead', style: { margin: 0 } }, 'Uma imagem vertical para Stories, gerada no seu aparelho.'),
          preview,
          h('div', { class: 'share-actions' },
            h('button', { type: 'button', class: 'btn btn--primary', onclick: shareImage }, navigator.share ? 'Compartilhar' : 'Abrir imagem'),
            h('button', { type: 'button', class: 'btn btn--ghost', onclick: saveImage }, 'Salvar imagem'),
            h('button', { type: 'button', class: 'btn btn--ghost', onclick: copyLink }, 'Copiar link'))),

        future.length ? h('section', { class: 'panel' }, h('h4', { class: 'panel__title' }, 'Para ir além'),
          h('div', { class: 'chips' }, future.map(([k, url]) => h('a', { class: 'chip', href: url, target: '_blank', rel: 'noopener noreferrer' }, FUTURE_LABELS[k] || k)))) : null,

        h('div', { style: { textAlign: 'center', marginTop: '2rem' } },
          h('button', { type: 'button', class: 'btn btn--ghost', onclick: () => app.restart() }, 'Refazer a análise'),
          h('p', { class: 'panel__note' }, h('button', { type: 'button', class: 'link-btn', onclick: () => app.editAnswers() }, 'Editar minhas avaliações')))),

      ctaAside()),
    );
  }

  // ------------------------------------------------------------------ Conversão
  // Grupo de ofertas (primeiro) e Instagram. Nunca condicionam o resultado; nenhum dado do
  // visitante é enviado: são links simples que abrem em nova aba.
  const ICONS = {
    whatsapp: 'M12 2.2A9.7 9.7 0 0 0 3.6 16.8L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.7.3 2.8 2.8 0 0 0-.9 2.1 5 5 0 0 0 1 2.6 11.2 11.2 0 0 0 4.3 3.8c1.6.7 2.2.7 3 .6a2.6 2.6 0 0 0 1.7-1.2 2.1 2.1 0 0 0 .2-1.2c-.1-.1-.3-.2-.5-.3z',
    instagram: 'M12 7.3A4.7 4.7 0 1 0 16.7 12 4.7 4.7 0 0 0 12 7.3zm0 7.8A3.1 3.1 0 1 1 15.1 12 3.1 3.1 0 0 1 12 15.1zm6-8a1.1 1.1 0 1 1-1.1-1.1A1.1 1.1 0 0 1 18 7.1zM21.9 8.1a5.5 5.5 0 0 0-1.5-3.9 5.5 5.5 0 0 0-3.9-1.5c-1.5-.1-6-.1-7.5 0a5.5 5.5 0 0 0-3.9 1.5 5.5 5.5 0 0 0-1.5 3.9c-.1 1.5-.1 6 0 7.5a5.5 5.5 0 0 0 1.5 3.9 5.5 5.5 0 0 0 3.9 1.5c1.5.1 6 .1 7.5 0a5.5 5.5 0 0 0 3.9-1.5 5.5 5.5 0 0 0 1.5-3.9c.1-1.5.1-6 0-7.5zm-2 9.1a3.1 3.1 0 0 1-1.8 1.8c-1.2.5-4.1.4-5.4.4s-4.2.1-5.4-.4a3.1 3.1 0 0 1-1.8-1.8c-.5-1.2-.4-4.1-.4-5.4s-.1-4.2.4-5.4A3.1 3.1 0 0 1 6.6 4.6c1.2-.5 4.1-.4 5.4-.4s4.2-.1 5.4.4a3.1 3.1 0 0 1 1.8 1.8c.5 1.2.4 4.1.4 5.4s.1 4.2-.4 5.4z',
  };
  const icon = (name) => svg('svg', { class: 'cta-card__icon', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: ICONS[name], fill: 'currentColor' }));

  function ctaCards(where) {
    const group = offersGroupLink(app.config);
    const insta = offersGroupLink({ offersGroupUrl: app.config.instagramUrl });
    return [
      group ? h('section', { class: 'cta-card cta-card--offers', 'aria-labelledby': `offers-title-${where}` },
        icon('whatsapp'),
        h('h3', { class: 'cta-card__title', id: `offers-title-${where}` }, 'Seu próximo perfume pode estar aqui.'),
        h('p', { class: 'cta-card__text' }, 'Agora que você conhece seu DNA olfativo, encontre oportunidades e descubra novas fragrâncias no meu grupo gratuito de ofertas.'),
        h('a', { class: 'btn btn--primary cta-card__btn', 'data-cta': 'offers', href: group, target: '_blank', rel: 'noopener noreferrer' }, 'Entrar no grupo de ofertas')) : null,
      insta ? h('section', { class: 'cta-card cta-card--insta', 'aria-labelledby': `insta-title-${where}` },
        icon('instagram'),
        h('h3', { class: 'cta-card__title', id: `insta-title-${where}` }, 'Explore a perfumaria comigo.'),
        h('p', { class: 'cta-card__text' }, 'Descubra novas fragrâncias, recomendações e conteúdos sobre o universo olfativo.'),
        h('a', { class: 'btn btn--ghost cta-card__btn', 'data-cta': 'instagram', href: insta, target: '_blank', rel: 'noopener noreferrer' }, 'Seguir Roger Mayer')) : null,
    ];
  }

  /** Painel lateral fixo durante a rolagem (telas largas). */
  function ctaAside() {
    const cards = ctaCards('lateral').filter(Boolean);
    return cards.length ? h('aside', { class: 'result-aside', 'aria-label': 'Grupo de ofertas e Instagram' }, h('div', { class: 'result-aside__inner' }, cards)) : null;
  }

  /** Versão compacta dentro do conteúdo, logo após as recomendações (celulares e tablets). */
  function ctaInline() {
    const cards = ctaCards('conteudo').filter(Boolean);
    return cards.length ? h('div', { class: 'cta-inline' }, cards) : null;
  }

  /** Remove o resultado da página (usado ao iniciar um novo teste). */
  function clear() { root.replaceChildren(); }

  return { render, clear };
}
