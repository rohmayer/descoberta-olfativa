/**
 * Configuração central da Descoberta Olfativa.
 * Nenhuma chave de API ou credencial deve ser colocada aqui: este arquivo é público.
 */
export const APP_CONFIG = Object.freeze({
  appName: 'Descoberta Olfativa',
  author: 'Roger Mayer',
  instagramHandle: '@rogermayer_',
  instagramUrl: 'https://www.instagram.com/rogermayer_/',
  /** Endereço público exibido na imagem de compartilhamento. */
  siteUrl: 'https://rohmayer.github.io/descoberta-olfativa/',
  siteLabel: 'rohmayer.github.io/descoberta-olfativa',
  storageKey: 'descoberta-olfativa:v1',

  search: {
    debounceMs: 220,
    pageSize: 8,
    minChars: 2,
    /** Consulta fontes externas quando a base local retorna menos que isto. */
    remoteThreshold: 4,
    remoteMinChars: 3,
  },

  providers: {
    local: { enabled: true, baseUrl: 'data/' },
    /** API pública e gratuita, sem chave, CORS aberto; cache de 1 h permitido pelos termos. */
    scento: { enabled: true, baseUrl: 'https://www.scento.com/api/perfume/v1', timeoutMs: 7000 },
    /** Requer chave Bearer: só pode ser ativado com um proxy no servidor. */
    noteboxd: { enabled: false, proxyUrl: '' },
    /** Sem API oficial autorizada: apenas links externos de consulta. */
    fragrantica: { linksEnabled: false, dataEnabled: false },
  },

  /**
   * Links comerciais futuros. Mantidos vazios de propósito: só preencha com
   * endereços reais e ativos. Seções vazias não são exibidas.
   */
  futureLinks: {
    offersGroup: '',
    educationalContent: '',
    recommendationLinks: '',
    affiliateProgram: '',
    decantStore: '',
    consulting: '',
  },
});
