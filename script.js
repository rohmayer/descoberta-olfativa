/**
 * Ponto de entrada da Descoberta Olfativa.
 * A lógica fica em js/ (arquitetura modular, ES modules nativos, sem build).
 */
import { startApp } from './js/app.js';

startApp().catch((err) => console.error('[Descoberta Olfativa]', err));

// Funcionamento parcial sem conexão (cache do app e do catálogo).
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => { /* opcional */ });
  });
}
