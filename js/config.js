/**
 * Configuração central da Descoberta Olfativa.
 * Nenhuma chave de API ou credencial deve ser colocada aqui: este arquivo é público.
 */
export const APP_CONFIG = Object.freeze({
  appName: 'Descoberta Olfativa',
  /** Versão exibida no rodapé (atualize a cada publicação, junto com VERSION em sw.js). */
  appVersion: '1.5.2',
  author: 'Roger Mayer',
  instagramHandle: '@rogermayer_',
  instagramUrl: 'https://www.instagram.com/rogermayer_/',
  /**
   * Grupo de ofertas do Roger Mayer (link definitivo fornecido pelo proprietário na Fase 4).
   * Vazio ou inválido = card do grupo OCULTO. Só aceita https.
   */
  offersGroupUrl: 'https://chat.whatsapp.com/C6Pg1bydRKvFms4UUFyoVg',
  /**
   * Recursos que podem ser ligados/desligados sem apagar dados.
   * bottleImages: fotos de frascos na busca, na seleção e nas recomendações. Desligado na v1.4.4 por decisão do
   * proprietário (fotos deixaram de ser requisito do lançamento). Com false, nenhuma foto é carregada e nenhum
   * espaço ou placeholder é reservado; o registro de imagens e as licenças (data/source/images.json,
   * docs/IMAGES.md) continuam no projeto para uso futuro.
   */
  features: Object.freeze({ bottleImages: false }),
  /** Endereço público exibido na imagem de compartilhamento. */
  siteUrl: 'https://rohmayer.github.io/descoberta-olfativa/',
  siteLabel: 'rohmayer.github.io/descoberta-olfativa',
  /** Progresso de um teste INCOMPLETO. É apagado assim que o resultado é gerado. */
  storageKey: 'descoberta-olfativa:progresso:v2',
  /** Chaves de versões anteriores com respostas de testes: removidas ao abrir o site. */
  legacyStorageKeys: ['descoberta-olfativa:v1'],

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
    /** 10ML Fragrance Index: gratuita, sem chave, CORS aberto; uso comercial com crédito visível (termos de 07/11/2026). */
    tenml: { enabled: true, baseUrl: 'https://mcp.10ml.com/api/v1', timeoutMs: 7000, useForCandidates: true },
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
    educationalContent: '',
    recommendationLinks: '',
    affiliateProgram: '',
    decantStore: '',
    consulting: '',
  },
});
