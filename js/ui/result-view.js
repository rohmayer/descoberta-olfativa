/**
 * Etapa 3 — resultado: perfil, DNA olfativo, confiança, recomendações e compartilhamento.
 */
import { $, h, replace } from '../utils/dom.js';
import { joinPt, capitalize } from '../utils/text.js';
import { describeProfile, describeRecommendation, OCCASION_LABELS, CLIMATE_LABELS } from '../engine/narrative.js';
import { INTENSITY_LABELS } from '../engine/olfactory-profile.js';
import { renderRadar, renderBars, renderConfidenceRing, radarValues } from './charts.js';
import { drawShareCard, canvasToBlob } from './share-card.js';
import { CATEGORY_LABELS, CONCENTRATION_LABELS, PROVENANCE_LABELS } from './labels.js';
import { bottle, bottleCredit } from './bottle.js';

// Selo exibido só para os níveis superiores (curadoria editorial; ver Metodologia).
const POPULARITY_TAGS = { 'muito-popular': 'Muito popular no Brasil', popular: 'Popular no Brasil', entusiastas: 'Reconhecido por entusiastas' };

/** Endereço do grupo de ofertas: somente https válido; caso contrário a seção fica oculta. */
export function offersGroupLink(config) {
  const u = String(config?.offersGroupUrl || '').trim();
  if (!u) return null;
  try { const url = new URL(u); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}

const INTENSITY_BY_NUM = { 1: 'discreta', 2: 'moderada', 3: 'intensa', 4: 'extrema' };
const LIMITATION_TEXT = {
  público: 'O público sugerido pela marca não é conhecido para parte dos perfumes; eles não foram excluídos.',
  clima: 'Alguns perfumes não informam clima recomendado; para eles, o clima não foi considerado.',
  ocasião: 'Alguns perfumes não informam horários de uso; para eles, a ocasião não foi considerada.',
};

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
    const noteIds = [...new Set([...(item.reasons?.sharedNotes || []), ...(r.notes?.heart || []), ...(r.notes?.top || []), ...(r.notes?.base || []), ...(r.notes?.flat || [])])].slice(0, 6);
    const links = app.catalog.externalLinks(r);
    const intensity = r.intensity ? INTENSITY_LABELS[INTENSITY_BY_NUM[r.intensity]] : null;
    return h('article', { class: 'rec' },
      h('div', { class: 'rec__head' },
      bottle(r.image, { size: 'lg', alt: `Frasco de ${r.name}` }),
      h('div', { class: 'rec__top' },
        h('div', { class: 'rec__title' },
          h('h4', { class: 'rec__name' }, r.name),
          h('p', { class: 'rec__brand' }, r.brand)),
        h('div', { class: 'rec__score', 'aria-label': `Afinidade estimada de ${item.affinity}%` },
          h('strong', {}, `${item.affinity}%`), h('span', {}, 'afinidade')))),
      h('div', { class: 'rec__tags' },
        r.category ? h('span', { class: 'tag' }, CATEGORY_LABELS[r.category] || r.category) : null,
        r.family ? h('span', { class: 'tag tag--muted' }, L.family(r.family)) : null,
        r.concentration ? h('span', { class: 'tag tag--muted' }, CONCENTRATION_LABELS[r.concentration]) : null,
        POPULARITY_TAGS[r.popularityBR?.tier] ? h('span', { class: 'tag tag--pop' }, POPULARITY_TAGS[r.popularityBR.tier]) : null),
      h('p', { class: 'rec__why' }, describeRecommendation(item, L)),
      h('div', { class: 'rec__facts' },
        (r.accords || []).length ? h('span', {}, h('b', {}, 'Acordes: '), (r.accords || []).map(L.dim).join(', ')) : null,
        noteIds.length ? h('span', {}, h('b', {}, 'Notas: '), noteIds.map((n) => L.note(n)).join(', ')) : null,
        (r.climates || []).length ? h('span', {}, h('b', {}, 'Clima: '), r.climates.map((c) => (CLIMATE_LABELS[c] || c).replace('clima ', '')).join(', ')) : null,
        (r.occasions || []).length ? h('span', {}, h('b', {}, 'Ocasiões: '), r.occasions.slice(0, 4).map((o) => OCCASION_LABELS[o] || o).join(', ')) : null,
        intensity ? h('span', {}, h('b', {}, 'Intensidade: '), `${intensity} (estimativa)`) : null),
      sourceLine(r),
      bottleCredit(r.image),
      links.length ? h('div', { class: 'rec__links' }, links.map((l) => h('a', { href: l.url, target: '_blank', rel: 'noopener noreferrer' }, l.label))) : null,
    );
  }

  // "no site oficial da marca" ou "pela varejista Nordstrom" (sem o rótulo interno da base).
  function openSourceLabel(src) {
    if (src.sourceType === 'site-oficial') return 'no site oficial da marca';
    const name = String(src.sourceName || '').replace(/\s*\(.*?\)\s*/g, ' ').trim();
    return name ? `pela varejista ${name}` : 'por uma varejista';
  }

  function sourceLine(r) {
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
    const intensity = profile.intensity.level ? `${INTENSITY_LABELS[profile.intensity.level]}${profile.intensity.source === 'estimada' ? ' (estimada)' : ''}` : 'Não identificada';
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
            h('div', {}, h('dt', {}, 'Intensidade preferida'), h('dd', {}, intensity)),
            h('div', {}, h('dt', {}, 'Climas recomendados'), h('dd', {}, climates.length ? capitalize(joinPt(climates)) : 'Sem evidências suficientes')),
            h('div', {}, h('dt', {}, 'Ocasiões compatíveis'), h('dd', {}, occasions.length ? capitalize(joinPt(occasions)) : 'Sem evidências suficientes'))),
          h('p', { class: 'panel__note' }, 'Climas e ocasiões vêm das suas respostas ou, na ausência delas, dos dados de estação e horário dos perfumes avaliados positivamente.')),

        h('section', { class: 'panel', 'aria-labelledby': 'conf-title' },
          h('div', { class: 'confidence' },
            renderConfidenceRing(conf.score),
            h('div', {},
              h('p', { class: 'panel__kicker', id: 'conf-title' }, 'Confiança da análise'),
              h('p', { class: 'confidence__level' }, capitalize(conf.level)))),
          conf.notes.length ? h('ul', { class: 'confidence__list' }, conf.notes.map((n) => h('li', {}, n))) : null,
          h('p', { class: 'panel__note' }, `Estimativa metodológica, não uma medida de precisão científica validada. Considera ${profile.counts.total} perfume${profile.counts.total > 1 ? 's' : ''} avaliado${profile.counts.total > 1 ? 's' : ''}, a completude dos dados, a consistência e a diversidade das avaliações e as preferências informadas.`)),

        h('h3', { class: 'section-title' }, 'Recomendações para você'),
        h('p', { class: 'section-lead' }, `Selecionadas entre ${app.catalog.local.recordCount.toLocaleString('pt-BR')} fragrâncias do catálogo, excluindo os perfumes que você já avaliou.`),
        recs.insufficient
          ? h('p', { class: 'notice' }, 'Não encontramos no catálogo disponível fragrâncias com afinidade suficiente para recomendar com segurança. Em vez de sugestões artificiais, preferimos indicar a limitação: avalie mais perfumes ou ajuste as preferências para ampliar as possibilidades.')
          : null,
        recs.limitations.length ? h('div', {}, recs.limitations.map((l) => LIMITATION_TEXT[l] ? h('p', { class: 'notice' }, LIMITATION_TEXT[l]) : null)) : null,
        !recs.insufficient && recs.byCategory.length ? tabs : null,
        recsContainer,
        h('p', { class: 'notice' }, 'O índice de afinidade mede semelhança olfativa com o seu perfil — não é garantia de satisfação. Antes de comprar um frasco completo, experimente: um decant ou uma amostra revelam como a fragrância se comporta na sua pele.'),

        offersSection(),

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

      h('section', { class: 'closing' },
        h('p', {}, 'Gostou de descobrir seu perfil olfativo? Explore ainda mais o universo da perfumaria comigo.'),
        h('a', { class: 'btn btn--primary btn--lg', href: app.config.instagramUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Seguir Roger Mayer'),
        h('p', { class: 'panel__note' }, app.config.instagramHandle)),
    );
  }

  /** Conversão para o grupo de ofertas: só aparece com link configurado; nunca condiciona o resultado. */
  function offersSection() {
    const url = offersGroupLink(app.config);
    if (!url) return null;
    return h('section', { class: 'offers', 'aria-labelledby': 'offers-title' },
      h('p', { class: 'panel__kicker' }, 'Próximo passo'),
      h('h3', { class: 'offers__title', id: 'offers-title' }, 'Agora você sabe o que procurar.'),
      h('p', { class: 'offers__text' }, 'Descobriu quais perfumes combinam com seu DNA olfativo? Participe gratuitamente do meu grupo de ofertas e acompanhe oportunidades no universo da perfumaria.'),
      h('a', { class: 'btn btn--primary btn--lg', id: 'offers-cta', href: url, target: '_blank', rel: 'noopener noreferrer' }, 'Quero entrar no grupo de ofertas'),
      h('p', { class: 'offers__alt' }, 'Ou acompanhe no Instagram: ',
        h('a', { href: app.config.instagramUrl, target: '_blank', rel: 'noopener noreferrer' }, app.config.instagramHandle)));
  }

  /** Remove o resultado da página (usado ao iniciar um novo teste). */
  function clear() { root.replaceChildren(); }

  return { render, clear };
}
