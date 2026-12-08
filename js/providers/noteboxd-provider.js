/**
 * Provedor Noteboxd Fragrance Developer API — DESATIVADO.
 *
 * Documentação: https://developers.noteboxd.com/
 * Segundo a lista pública awesome-perfume-apis (out/2026), a API exige conta e
 * chave Bearer (plano gratuito de 50 chamadas/dia, pago acima disso). Os termos
 * de uso, cache e redistribuição NÃO puderam ser verificados neste ambiente.
 *
 * Uma chave Bearer não pode ser exposta no frontend publicado no GitHub Pages.
 * Para ativar:
 *  1. Revisar e aceitar os termos da Noteboxd.
 *  2. Publicar um proxy no servidor (ex.: Cloudflare Worker) que guarde a chave
 *     e exponha GET /search?q= e GET /fragrances/:id já no formato interno.
 *  3. Configurar `proxyUrl` e `enabled: true` em js/config.js.
 */
import { DataProvider } from './base-provider.js';
import { fetchJson } from '../utils/http.js';

export class NoteboxdProvider extends DataProvider {
  constructor({ proxyUrl = '', enabled = false, timeoutMs = 7000 } = {}) {
    super({
      id: 'noteboxd',
      label: 'Noteboxd',
      kind: 'remote',
      enabled: Boolean(enabled && proxyUrl),
      attribution: { text: 'Dados: Noteboxd', url: 'https://www.noteboxd.com/' },
    });
    this.proxyUrl = proxyUrl.replace(/\/$/, '');
    this.timeoutMs = timeoutMs;
    if (!this.enabled) this.status = 'disabled';
  }

  async search(query, { signal } = {}) {
    if (!this.isAvailable()) return { items: [], total: 0, hasMore: false };
    const data = await fetchJson(`${this.proxyUrl}/search?q=${encodeURIComponent(query)}`, { timeoutMs: this.timeoutMs, signal });
    const items = Array.isArray(data?.items) ? data.items : [];
    return { items: items.map((i) => ({ ...i, provider: this.id, remote: true })), total: items.length, hasMore: false };
  }

  async getById(id, { signal } = {}) {
    if (!this.isAvailable()) return null;
    return fetchJson(`${this.proxyUrl}/fragrances/${encodeURIComponent(String(id).replace(/^noteboxd:/, ''))}`, { timeoutMs: this.timeoutMs, signal });
  }
}
