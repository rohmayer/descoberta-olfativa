# Imagens de frascos

As miniaturas aparecem nas sugestões de busca, na lista de perfumes selecionados e nas recomendações. Sem imagem autorizada, a interface mostra um **placeholder neutro** (contorno de frasco em dourado suave), sem nenhum aviso de erro.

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

## Situação (2026-12-08)

| Perfume | Licença | Origem | Situação |
|---|---|---|---|
| Chanel Nº 5 Eau de Parfum | Domínio público | Wikimedia Commons, `File:CHANEL_No5_parfum.jpg` (autor: arz) | **Em uso**: a descrição diz "eau de parfum" e o rótulo da foto confirma |
| Chanel Égoïste | CC BY-SA 2.0 | Wikimedia Commons, `File:Égoïste.jpg` | Recusada: sem descrição, não dá para confirmar a concentração |
| Bleu de Chanel | — | Arquivo local da Wikipédia em inglês | Recusada: uso não livre (fair use), não reutilizável |

**1 de 1.489 perfumes** tem imagem autorizada. Ampliar a cobertura depende de:

- **autorização das marcas** (o modelo de `docs/AUTHORIZATION-REQUEST-TEMPLATE.md` pode incluir o pedido de imagens de frascos); ou
- fotos tiradas pelo próprio Roger Mayer, publicadas por ele sob licença aberta (por exemplo `"CC BY 4.0"`, com `author` e `attribution`). O rótulo da foto precisa mostrar a concentração.

A busca em massa por imagens no Wikimedia Commons não foi feita: a API do Commons recusou consultas deste ambiente (HTTP 429), e cada imagem exige conferência manual da concentração.
