/** Rótulos de interface em português. */
export const CATEGORY_LABELS = {
  arabe: 'Árabe', designer: 'Designer', nicho: 'Nicho', nacional: 'Nacional', artesanal: 'Artesanal',
  contratipo: 'Contratipo', tradicional: 'Casa tradicional', outra: 'Outra',
};
export const CONCENTRATION_LABELS = {
  'eau-de-cologne': 'Eau de Cologne', 'eau-de-toilette': 'Eau de Toilette', 'eau-de-parfum': 'Eau de Parfum',
  parfum: 'Parfum', extrait: 'Extrait', elixir: 'Elixir',
};
export const RATING_LABELS = { amo: 'Amo', gosto: 'Gosto', 'nao-gosto': 'Não gosto' };
export const RELATION_LABELS = { uso: 'Uso atualmente', 'ja-usei': 'Já usei', experimentei: 'Experimentei', conheco: 'Conheço bem' };
export const AUDIENCE_LABELS = { masculino: 'Masculino', feminino: 'Feminino', unissex: 'Unissex' };
export const PROVENANCE_LABELS = {
  'fonte-licenciada': 'Scento Perfume Database (CC BY 4.0)',
  'api-externa': 'Scento Perfume API',
  editorial: 'Classificação editorial preliminar',
  usuario: 'Informado por você',
  importacao: 'Importação autorizada',
};

export const PREFERENCE_GROUPS = [
  {
    id: 'intensity', type: 'single', title: 'Intensidade preferida',
    options: [['discreta', 'Discreta'], ['moderada', 'Moderada'], ['intensa', 'Intensa'], ['extrema', 'Extremamente intensa'], ['depende', 'Depende da ocasião']],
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
  {
    id: 'price', type: 'single', title: 'Faixa de preço',
    help: 'As fontes atuais não informam preços verificados. Sua faixa fica registrada, mas ainda não filtra as recomendações.',
    options: [['ate-150', 'Até R$ 150'], ['150-300', 'R$ 150 a R$ 300'], ['300-600', 'R$ 300 a R$ 600'], ['600-1000', 'R$ 600 a R$ 1.000'], ['acima-1000', 'Acima de R$ 1.000'], ['sem-limite', 'Sem limite definido']],
  },
];
