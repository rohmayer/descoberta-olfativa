/**
 * Fragrantica — integração de DADOS DESATIVADA.
 *
 * Até a data desta versão não foi identificada uma API pública oficial do Fragrantica
 * nem autorização de reutilização da sua base. Por isso este provedor:
 *  - NÃO realiza scraping, crawling, extração ou uso de endpoints internos;
 *  - NÃO utiliza bases de terceiros derivadas do Fragrantica;
 *  - apenas monta um link de pesquisa externo para consulta complementar, sem sugerir
 *    parceria, associação ou endosso (pode ser desligado em js/config.js).
 *
 * Caso uma integração oficial e autorizada passe a existir, implemente search/getById
 * aqui (via backend, se exigir credenciais) e ative `dataEnabled` na configuração.
 */
import { DataProvider } from './base-provider.js';

export class FragranticaProvider extends DataProvider {
  constructor({ linksEnabled = false, dataEnabled = false } = {}) {
    super({ id: 'fragrantica', label: 'Fragrantica', kind: 'links', enabled: false });
    this.linksEnabled = linksEnabled;
    this.dataEnabled = dataEnabled; // permanece false sem autorização expressa
    this.status = 'disabled';
  }

  externalLink(record) {
    if (!this.linksEnabled || !record?.name) return null;
    const q = `${record.brand || ''} ${record.name}`.trim();
    return `https://www.fragrantica.com/search/?query=${encodeURIComponent(q)}`;
  }
}
