/** Rótulos de interface em português. */
export const CATEGORY_LABELS = {
  arabe: 'Árabe', designer: 'Designer', nicho: 'Nicho', nacional: 'Nacional', artesanal: 'Artesanal',
  contratipo: 'Contratipo', tradicional: 'Casa tradicional', outra: 'Outra',
};
export const CONCENTRATION_LABELS = {
  'eau-de-cologne': 'Eau de Cologne', 'eau-de-toilette': 'Eau de Toilette', 'eau-de-parfum': 'Eau de Parfum',
  parfum: 'Parfum', extrait: 'Extrait', elixir: 'Elixir',
  // Denominações comerciais brasileiras, preservadas como a marca declara (não equivalem a EDP/EDC).
  'deo-parfum': 'Deo Parfum', 'deo-colonia': 'Deo Colônia',
};
export const RATING_LABELS = { amo: 'Amo', gosto: 'Gosto', 'nao-gosto': 'Não gosto' };
export const RELATION_LABELS = { uso: 'Uso atualmente', 'ja-usei': 'Já usei', experimentei: 'Experimentei', conheco: 'Conheço bem' };
export const AUDIENCE_LABELS = { masculino: 'Masculino', feminino: 'Feminino', unissex: 'Unissex' };
export const PROVENANCE_LABELS = {
  'fonte-licenciada': 'Scento Perfume Database (CC BY 4.0)',
  'base-aberta': 'Base aberta licenciada',
  'api-externa': 'Fonte externa',
  editorial: 'Classificação editorial',
  'curadoria-marca': 'Curadoria a partir de fonte da marca',
  usuario: 'Informado por você',
  importacao: 'Importação autorizada',
};

export const PREFERENCE_GROUPS = [
  {
    // Presença da fragrância (id interno "intensity" mantido para não perder testes em andamento).
    id: 'intensity', type: 'single', title: 'Como você prefere que seu perfume seja percebido?',
    help: 'Escolha a presença que mais combina com você.',
    options: [['discreta', 'Discreta'], ['moderada', 'Equilibrada'], ['intensa', 'Marcante'], ['extrema', 'Muito marcante'], ['depende', 'Depende da ocasião']],
  },
  {
    id: 'characteristics', type: 'tri', title: 'Características olfativas',
    help: 'Toque uma vez para indicar que prefere; toque novamente para indicar que evita; uma terceira vez para limpar.',
    options: [['fresco', 'Frescas'], ['citrico', 'Cítricas'], ['amadeirado', 'Amadeiradas'], ['adocicado', 'Adocicadas'], ['gourmand', 'Gourmand'], ['floral', 'Florais'], ['especiado', 'Especiadas'], ['ambarado', 'Ambaradas'], ['aromatico', 'Aromáticas'], ['aquatico', 'Aquáticas'], ['frutado', 'Frutadas'], ['atalcado', 'Atalcadas'], ['couro', 'Couro'], ['oud', 'Oud'], ['incensado', 'Incensadas'], ['verde', 'Verdes']],
  },
  {
    id: 'occasions', type: 'multi', title: 'Ocasiões de uso', exclusive: 'todas',
    options: [['dia-a-dia', 'Dia a dia'], ['trabalho', 'Trabalho'], ['encontros', 'Encontros'], ['eventos', 'Eventos sofisticados'], ['festas', 'Festas'], ['academia', 'Academia'], ['noite', 'Uso noturno'], ['todas', 'Todas as ocasiões']],
  },
  {
    id: 'climates', type: 'multi', title: 'Clima', exclusive: 'todos',
    options: [['quente', 'Quente'], ['frio', 'Frio'], ['ameno', 'Ameno'], ['todos', 'Todos os climas']],
  },
  {
    id: 'audience', type: 'multi', title: 'Preferência de fragrâncias', exclusive: 'sem-preferencia',
    help: 'O público sugerido pela marca só é conhecido para parte do catálogo. Perfumes sem essa informação não são excluídos.',
    options: [['masculino', 'Masculinas'], ['feminino', 'Femininas'], ['unissex', 'Unissex'], ['sem-preferencia', 'Sem preferência']],
  },
];
