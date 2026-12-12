/**
 * Etapa 2 — preferências complementares (todas opcionais).
 */
import { $, h, clear } from '../utils/dom.js';
import { PREFERENCE_GROUPS } from './labels.js';

export function createPreferencesView(app) {
  const form = $('#prefs-form');

  function render() {
    clear(form);
    const prefs = app.state.prefs;
    for (const g of PREFERENCE_GROUPS) {
      const chips = h('div', { class: 'chips', role: g.type === 'single' ? 'radiogroup' : 'group', 'aria-labelledby': `lg-${g.id}` });
      for (const [value, label] of g.options) {
        let pressed;
        let cls = 'chip';
        if (g.type === 'single') pressed = prefs[g.id] === value;
        else if (g.type === 'multi') pressed = (prefs[g.id] || []).includes(value);
        else {
          const liked = (prefs.liked || []).includes(value);
          const avoided = (prefs.avoided || []).includes(value);
          pressed = liked;
          if (avoided) cls += ' is-avoid';
        }
        const attrs = g.type === 'single'
          ? { role: 'radio', 'aria-checked': String(pressed) }
          : { 'aria-pressed': String(pressed) };
        if (g.type === 'tri') {
          const state = (prefs.liked || []).includes(value) ? 'prefiro' : (prefs.avoided || []).includes(value) ? 'evito' : 'neutro';
          attrs['aria-label'] = `${label}: ${state}`;
        }
        chips.append(h('button', { type: 'button', class: cls, ...attrs, onclick: () => toggle(g, value) }, label));
      }
      form.append(h('fieldset', { class: 'pref' },
        h('legend', { id: `lg-${g.id}` }, g.title),
        g.help ? h('p', { class: 'pref__help' }, g.help) : null,
        g.type === 'tri' ? h('div', { class: 'legend-key', 'aria-hidden': 'true' }, h('span', { class: 'k-like' }, 'Prefiro'), h('span', { class: 'k-avoid' }, 'Evito')) : null,
        chips));
    }
  }

  function toggle(g, value) {
    const p = app.state.prefs;
    if (g.type === 'single') {
      p[g.id] = p[g.id] === value ? null : value;
    } else if (g.type === 'multi') {
      let list = p[g.id] || [];
      if (list.includes(value)) list = list.filter((v) => v !== value);
      else if (value === g.exclusive) list = [value];
      else list = list.filter((v) => v !== g.exclusive).concat(value);
      p[g.id] = list;
    } else {
      // ciclo: neutro → prefiro → evito → neutro
      const liked = new Set(p.liked || []);
      const avoided = new Set(p.avoided || []);
      if (liked.has(value)) { liked.delete(value); avoided.add(value); }
      else if (avoided.has(value)) avoided.delete(value);
      else liked.add(value);
      p.liked = [...liked];
      p.avoided = [...avoided];
    }
    app.save();
    const y = window.scrollY;
    const focusedText = document.activeElement?.textContent;
    const legend = document.activeElement?.closest('fieldset')?.querySelector('legend')?.id;
    render();
    window.scrollTo(0, y);
    if (legend) [...form.querySelectorAll(`[aria-labelledby="${legend}"] button`)].find((b) => b.textContent === focusedText)?.focus({ preventScroll: true });
  }

  return { render };
}
