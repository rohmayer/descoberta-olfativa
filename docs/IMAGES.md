# Imagens de frascos

> **v1.4.4: fotos desligadas na interface** por decisão do proprietário. `APP_CONFIG.features.bottleImages = false`
> (`js/config.js`): nenhuma foto, placeholder ou ícone de frasco é renderizado na busca, na seleção ou nas
> recomendações, e nenhum arquivo de `assets/bottles/` é baixado (o teste e2e confere). Os cards são
> tipográficos (marca, nome, afinidade, categoria, família, concentração, acordes, notas, clima, ocasiões).
> O registro de imagens (`data/source/images.json`), os arquivos e as licenças abaixo continuam no projeto;
> para religar, basta `bottleImages: true`. A pesquisa de novas imagens está suspensa. O gráfico radar e a
> imagem de compartilhamento do DNA olfativo (Instagram Stories) não mudam.

Quando ligadas, as miniaturas aparecem nas sugestões de busca, na lista de perfumes selecionados e nas recomendações. Sem imagem autorizada, a interface mostra um **placeholder neutro** (contorno de frasco em dourado suave), sem nenhum aviso de erro.

## Regras

1. **Só imagens com permissão**: domínio público, licença aberta compatível (CC0, CC BY, CC BY-SA) ou autorização expressa da marca, registrada.
2. **A licença dos dados não cobre imagens.** Cada imagem tem origem, autor e licença próprios.
3. **Nunca Fragrantica** (nem a CDN `fimgs.net`) e nunca cópia indiscriminada de lojas ou fabricantes. Um site estar público não autoriza reproduzir suas fotos.
4. **Correspondência exata**: perfume e concentração iguais (EDT, EDP, Parfum, flankers). Se a origem não permitir confirmar a concentração, a imagem é recusada.
5. **Hospedagem própria** em `assets/bottles/`: carrega rápido no celular e respeita a CSP (`img-src 'self'`). URLs externas nunca viram `<img>`.
6. **Sem distorção nem corte**: caixa de proporção fixa com `object-fit: contain`. As imagens são reduzidas (altura de 320 px, cerca de 10 KB), nunca recortadas.
7. **Carregamento preguiçoso** (`loading="lazy"`, `decoding="async"`). Se o arquivo falhar, volta o placeholder.
8. **Crédito** exibido no cartão da recomendação quando há texto de atribuição.

## Cadastro

Adicione uma entrada em `data/source/images.json`:

```json
{
  "brand": "Chanel", "name": "Nº 5", "concentration": "eau-de-parfum",
  "src": "assets/bottles/chanel-n5-eau-de-parfum.jpg", "width": 176, "height": 320,
  "alt": "Frasco de Chanel Nº 5 Eau de Parfum",
  "sourceUrl": "https://commons.wikimedia.org/wiki/File:CHANEL_No5_parfum.jpg",
  "license": "Domínio público", "licenseUrl": "…", "author": "…", "attribution": "…",
  "matchesConcentration": true, "verifiedAt": "AAAA-MM-DD", "note": "como a concentração foi confirmada"
}
```

Para imagens cedidas pela marca, use `"license": "Autorização da marca"` e `authorizationRef` (onde a autorização está registrada).

`npm run build:catalog` valida tudo (`tools/lib/images.mjs`): licença aceita, atribuição quando exigida, origem https e não proibida, arquivo existente e perfume correspondente (marca + nome + concentração). Qualquer falha interrompe o build.

## Situação (2026-12-09)

| Perfume | Licença | Origem |
|---|---|---|
| Chanel Nº 5 Eau de Parfum | Domínio público | Wikimedia Commons, `File:CHANEL_No5_parfum.jpg` (autor: arz) |
| Issey Miyake L'Eau d'Issey Pour Homme EDT | CC BY-SA 3.0 | Open Beauty Facts |
| Armaf Odyssey Mandarin Sky EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Elie Saab Le Parfum EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Hermès Barénia EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Giorgio Armani Armani Code EDT | CC BY-SA 3.0 | Open Beauty Facts |
| Calvin Klein Eternity for Men EDT | CC BY-SA 3.0 | Open Beauty Facts |
| Guerlain La Petite Robe Noire EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Givenchy L'Interdit EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Hermès Terre d'Hermès Eau Intense Vétiver EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Carolina Herrera Good Girl Blush EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Narciso Rodriguez Narciso Poudrée EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Hermès Twilly d'Hermès EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Yves Saint Laurent Mon Paris EDP | CC BY-SA 3.0 | Open Beauty Facts |
| Maison Francis Kurkdjian Baccarat Rouge 540 EDP | CC BY-SA 3.0 | Open Beauty Facts (v1.4.3) |
| Mugler Angel EDP | CC BY-SA 3.0 | Open Beauty Facts (v1.4.3) |
| Mugler Aura EDP | CC BY-SA 3.0 | Open Beauty Facts (v1.4.3) |
| Dior J'adore EDP | CC BY-SA 3.0 | Open Beauty Facts (v1.4.3) |
| Dior Fahrenheit EDT | CC BY-SA 3.0 | Open Beauty Facts (v1.4.3) |

**19 de 3.232 perfumes** têm imagem autorizada (eram 14 de 2.078 na v1.4.2). As fotos do Open Beauty Facts são de colaboradores, sob CC BY-SA 3.0: o crédito "Foto: colaboradores do Open Beauty Facts, CC BY-SA 3.0" aparece no cartão, com link para a página do produto. Os termos do Open Beauty Facts avisam que desenhos de embalagem e marcas podem ter direitos de terceiros; as fotos são usadas só para identificar o perfume.

Como foram escolhidas: dos 464 produtos de perfume do Open Beauty Facts, só entraram os que têm marca, nome e concentração **idênticos** a um registro do catálogo (flankers como "Sport", "Intense" ou "In White" não contam) e cuja foto mostra a concentração legível no rótulo. 13 candidatas foram recusadas (rótulo ilegível, frasco cortado ou foto de caixa); estão listadas em `rejected` em `data/source/images.json`.

Recusadas anteriormente: Chanel Égoïste (Commons, sem descrição da concentração) e Bleu de Chanel (arquivo de uso não livre da Wikipédia).

**Revisão da v1.4.3 (2026-12-09):** 5 imagens novas do Open Beauty Facts, escolhidas com a mesma regra (marca, nome e concentração idênticos, código de barras do produto, concentração conferida no rótulo; sem flankers nem outra concentração). Arquivos copiados para `assets/bottles/` (sem hotlink), sem remoção de marca-d'água e sem imagens geradas por IA. Conferência em navegador (Playwright, Chromium): **19/19 imagens exibidas** nos resultados da busca; seleção e recomendações usam a mesma miniatura ou o placeholder (e2e). A Openverse limitou a frequência das consultas (respostas de limite em vez de resultados) e não rendeu candidatas confirmadas; a Wikimedia Commons não foi consultada diretamente nesta versão. Imagens e dados são independentes: nenhum perfume deixa de ser recomendado por falta de foto.

**Revisão da v1.4 (2026-12-09):** nenhuma fonte nova de imagens com licença verificável foi encontrada. A 10ML Fragrance Index não fornece imagens; Scento e Fragrance Hunter licenciam dados, não fotos (a licença de uma base de dados não cobre as imagens); os sites das marcas não publicam licença de uso das fotos. As imagens dos perfumes vindos das fontes externas ao vivo usam o placeholder neutro. O total continua **14**, e 14 de 2.078 é a contagem real (0,7%).

Ampliar a cobertura depende de:

- **autorização das marcas** (o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` pode incluir o pedido de imagens de frascos);
- novas fotos no Open Beauty Facts ou no Wikimedia Commons, conferidas uma a uma; ou
- fotos tiradas pelo próprio Roger Mayer, publicadas por ele sob licença aberta (por exemplo `"CC BY 4.0"`, com `author` e `attribution`). O rótulo da foto precisa mostrar a concentração.

Nenhuma imagem é gerada por inteligência artificial.
