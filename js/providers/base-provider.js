/**
 * Contrato comum dos provedores de dados de perfumes.
 *
 * Cada provedor converte os dados da sua fonte para o FORMATO INTERNO (ver docs/DATA.md)
 * e declara suas permissões (cache, redistribuição, atribuição). A aplicação nunca
 * depende de um provedor específico: provedores podem ser adicionados, removidos
 * ou desativados em js/config.js sem alterar o restante do código.
 */
export class DataProvider {
  /**
   * @param {object} options
   * @param {string} options.id identificador único
   * @param {string} options.label nome exibido
   * @param {boolean} options.enabled ativado na configuração
   * @param {'local'|'remote'|'links'} options.kind
   */
  constructor({ id, label, enabled = false, kind = 'remote', attribution = null, permissions = {} } = {}) {
    this.id = id;
    this.label = label;
    this.enabled = enabled;
    this.kind = kind;
    this.attribution = attribution;
    this.permissions = { cache: false, persistentCache: false, redistribution: false, ...permissions };
    this.status = enabled ? 'idle' : 'disabled';
  }

  /** Prepara o provedor (carregar índice, validar configuração). */
  async init() {}

  /** Disponível para consultas neste momento. */
  isAvailable() {
    return this.enabled && this.status !== 'disabled' && this.status !== 'unavailable';
  }

  /**
   * Pesquisa por nome, marca ou termo parcial.
   * @returns {Promise<{items: Array<object>, total: number, hasMore: boolean, cursor?: any}>}
   */
  async search(_query, _options = {}) {
    return { items: [], total: 0, hasMore: false };
  }

  /** Retorna o registro completo no formato interno, ou null. */
  async getById(_id, _options = {}) {
    return null;
  }

  /** Pré-seleciona candidatos para recomendação a partir do perfil calculado. */
  async getCandidates(_profile, _options = {}) {
    return [];
  }

  /** Link externo para consulta complementar, quando permitido. */
  externalLink(_record) {
    return null;
  }
}
