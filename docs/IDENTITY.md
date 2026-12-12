# Identidade visual (v1.5.0)

Fonte oficial: **Manual de Identidade Visual Mayer Perfumes V04** (16 páginas), aplicado sem reinterpretação. O manual fica com o proprietário; não é publicado no repositório. Todos os valores estão centralizados em `style.css` (`:root`). Os estilos desenhados em JavaScript, no favicon SVG e no Canvas (`js/ui/share-card.js`, `tools/generate-assets.cjs`) usam os mesmos códigos.

## Paleta Terracota Intenso (p. 3)

| Token | Cor | HEX | Proporção no manual |
|---|---|---|---|
| `--carvao` | Preto carvão | `#141414` | 35% |
| `--offwhite` | Off-white | `#F3EBDD` | 30% |
| `--terracota` | Terracota profundo | `#A63212` | 20% |
| `--vibrante` | Terracota vibrante | `#E96324` | 10% |
| `--espresso` | Marrom espresso | `#48251D` | 5% |

Transparências (`--offwhite-72`, `--espresso-28` etc.) são as mesmas cores com opacidade, para texto secundário e linhas finas; nenhuma cor nova foi criada.

**Combinações (p. 4)**, aplicadas por superfície (cada superfície redefine `--bg`, `--fg`, `--accent`, `--mark`…):

| Superfície | Onde | Cores |
|---|---|---|
| Escura | página inicial, topo do resultado, texto do perfil, carregamento, card de ofertas, aviso flutuante, rodapé | carvão + off-white; vibrante em palavras de ênfase e pequenos traços |
| Clara (padrão) | busca, selecionados, questionário, resultado, cards, metodologia | off-white + terracota profundo; títulos em carvão, texto em espresso |
| Terracota | card do Instagram | terracota profundo + off-white |

O terracota vibrante não é usado em texto pequeno sobre off-white (contraste 2,8:1); nesse fundo a ênfase usa o terracota profundo (5,8:1).

## Tipografia (p. 5 e 6)

| Uso | Fonte | Peso | Espaçamento (Canva → CSS) | Entrelinha |
|---|---|---|---|---|
| Títulos | Manrope | 800 | −40 → `-0.04em` | 0.85 |
| Ênfase | Newsreader Italic | 500 / 600 | −20 → `-0.02em` | 0.90 |
| Subtítulos | Manrope | 600 | −15 → `-0.015em` | 1.10 |
| Texto | Manrope | 400 | 0 | 1.35 |
| Microtexto (caixa alta) | Manrope | 500 | +220 → `0.22em` | 1.25 |

Arquivos em `assets/fonts/` (WOFF2 variável, subconjunto latino, obtidos do repositório oficial Google Fonts): `manrope-latin-var.woff2` (400–800) e `newsreader-italic-latin-var.woff2` (itálico 500–600). Licença **SIL Open Font License 1.1** (`OFL-manrope.txt`, `OFL-newsreader.txt`), que permite hospedar e redistribuir. Pré-carregadas no `index.html` e guardadas pelo service worker. As fontes substitutas do PDF não são usadas.

## Grafismos (p. 7–9)

Só os 12 elementos do manual, 1 a 3 por bloco: setas finas (botão principal, rodapé dos Stories), numeração editorial (`01.`–`03.` na página inicial), marca-texto (etiqueta de categoria), linhas e círculos (carregamento, radar), contraste tipográfico (Manrope 800 + Newsreader Italic na última palavra), enquadramentos (cards e painéis), linhas divisórias, microtextos, aspas (não usadas hoje), divisões diagonais (não usadas hoje), marcadores vazados (opções do questionário e avaliações) e sublinhados curtos (abas ativas, título do perfil). Cantos retos (`--radius: 0`); sem sombras decorativas, degradês, brilho metálico ou ornamentos (o contorno interno no foco dos campos e o "X" desenhado do marcador "evitar" são traços, não efeitos).

## Marca

Mantidos o nome **Descoberta Olfativa**, **Roger Mayer** e **@rogermayer_**. Nenhum logotipo, símbolo ou monograma foi criado; o favicon e os ícones mantêm a composição anterior ("do" em itálico sobre círculos), só com as cores e a fonte do manual.

## Limitações conhecidas

- O favicon SVG depende da fonte do sistema na aba do navegador (o SVG não carrega a Newsreader); por isso o ícone principal é o PNG gerado com a fonte correta (`assets/icon-192.png`).
- No painel lateral de 300 px, "Entrar no grupo de ofertas" quebra em duas linhas (texto preservado).
- Instagram in-app, iPhone e Android foram verificados em navegador emulado (Playwright), não em aparelho físico.
