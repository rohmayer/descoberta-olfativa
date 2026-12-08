/**
 * Perfis olfativos editoriais (arquétipos).
 * Cada perfil é definido por um protótipo nas dimensões olfativas. O perfil do
 * usuário é comparado aos protótipos por similaridade de cosseno — o nome nunca
 * depende de gênero, apenas das preferências calculadas.
 * Não se trata de diagnóstico de personalidade: é uma leitura de preferências olfativas.
 */
export const ARCHETYPES = [
  {
    id: 'elegancia-contemporanea',
    name: 'Elegância Contemporânea',
    tagline: 'Limpeza, madeiras claras e um acabamento polido.',
    prototype: { almiscarado: 0.8, amadeirado: 0.6, fresco: 0.5, atalcado: 0.4, floral: 0.3, aromatico: 0.3 },
  },
  {
    id: 'amadeirado-sofisticado',
    name: 'Amadeirado Sofisticado',
    tagline: 'Madeiras nobres como espinha dorsal das fragrâncias.',
    prototype: { amadeirado: 1, especiado: 0.3, aromatico: 0.25, couro: 0.15, almiscarado: 0.2 },
  },
  {
    id: 'gourmand-envolvente',
    name: 'Gourmand Envolvente',
    tagline: 'Doçura com textura, calor e conforto.',
    prototype: { gourmand: 1, adocicado: 0.9, ambarado: 0.35, especiado: 0.15 },
  },
  {
    id: 'citrico-refrescante',
    name: 'Cítrico Refrescante',
    tagline: 'Luminosidade, frescor imediato e leveza.',
    prototype: { citrico: 1, fresco: 0.8, aromatico: 0.3, verde: 0.2 },
  },
  {
    id: 'oriental-intenso',
    name: 'Oriental Intenso',
    tagline: 'Calor, especiarias e resinas em camadas densas.',
    prototype: { ambarado: 0.9, especiado: 0.8, adocicado: 0.4, incensado: 0.4, oud: 0.3 },
  },
  {
    id: 'floral-atemporal',
    name: 'Floral Atemporal',
    tagline: 'Flores como protagonistas, com refinamento clássico.',
    prototype: { floral: 1, atalcado: 0.35, frutado: 0.2, almiscarado: 0.2 },
  },
  {
    id: 'aromatico-versatil',
    name: 'Aromático Versátil',
    tagline: 'Ervas, frescor e madeiras para qualquer hora.',
    prototype: { aromatico: 1, fresco: 0.5, amadeirado: 0.45, citrico: 0.3 },
  },
  {
    id: 'frescor-aquatico',
    name: 'Frescor Aquático',
    tagline: 'Brisa, sal e transparência.',
    prototype: { aquatico: 1, fresco: 0.8, citrico: 0.3, aromatico: 0.2 },
  },
  {
    id: 'intensidade-especiada',
    name: 'Intensidade Especiada',
    tagline: 'Especiarias vibrantes sobre fundos quentes.',
    prototype: { especiado: 1, amadeirado: 0.4, ambarado: 0.35 },
  },
  {
    id: 'ambar-magnetico',
    name: 'Âmbar Magnético',
    tagline: 'Âmbar, calor de pele e doçura resinosa.',
    prototype: { ambarado: 1, adocicado: 0.5, almiscarado: 0.3, amadeirado: 0.3 },
  },
  {
    id: 'minimalismo-olfativo',
    name: 'Minimalismo Olfativo',
    tagline: 'Discrição, almíscares e efeito pele.',
    prototype: { almiscarado: 1, fresco: 0.5, atalcado: 0.3 },
    intensityBonus: 1,
  },
  {
    id: 'exclusividade-resinosa',
    name: 'Exclusividade Resinosa',
    tagline: 'Incenso, oud e couro em composições marcantes.',
    prototype: { incensado: 1, oud: 0.7, couro: 0.6, ambarado: 0.5 },
  },
  {
    id: 'frutado-luminoso',
    name: 'Frutado Luminoso',
    tagline: 'Frutas suculentas com brilho e doçura.',
    prototype: { frutado: 1, adocicado: 0.5, floral: 0.3 },
  },
  {
    id: 'verde-natural',
    name: 'Verde Natural',
    tagline: 'Folhas, seiva e frescor vegetal.',
    prototype: { verde: 1, aromatico: 0.4, fresco: 0.5 },
  },
  {
    id: 'atalcado-sofisticado',
    name: 'Delicadeza Atalcada',
    tagline: 'Íris, violeta e texturas aveludadas.',
    prototype: { atalcado: 1, floral: 0.5, almiscarado: 0.3, adocicado: 0.2 },
  },
  {
    id: 'couro-marcante',
    name: 'Couro Marcante',
    tagline: 'Couro, fumaça e personalidade.',
    prototype: { couro: 1, incensado: 0.4, amadeirado: 0.4 },
  },
];

export const SPECIAL_ARCHETYPES = {
  explorer: {
    id: 'explorador-olfativo',
    name: 'Explorador Olfativo',
    tagline: 'Curiosidade por famílias muito diferentes entre si.',
  },
  contrasts: {
    id: 'contrastes-olfativos',
    name: 'Contrastes Olfativos',
    tagline: 'Afinidades que convivem em polos opostos.',
  },
};
