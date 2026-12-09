# Política de curadoria (v1.4.3)

Esta política define o que o catálogo pode publicar, campo a campo, a partir de cada fonte. Ela é um
critério técnico do projeto, **não um parecer jurídico**: casos incertos ficam pendentes e podem ser
revistos pelo proprietário a qualquer momento.

## Princípios

1. **Fatos sobre perfumes são catalogáveis.** Nome, marca, casa, concentração, ano, perfumista, origem,
   coleção, flanker, público declarado pelo fabricante, notas de saída/coração/fundo e família declarada
   são informações factuais. A Lei 9.610/1998 não protege ideias nem informações de uso comum (art. 8º);
   o que ela protege é a obra: textos autorais, fotos, e, nas compilações e bases de dados, a seleção,
   organização ou disposição do conteúdo (art. 7º, XIII e §2º). A reprodução da obra depende de autorização
   (art. 29).
2. **A falta de licença, sozinha, não impede a publicação de fatos.** Um registro não é recusado só
   porque a fonte não declara licença. Nenhuma licença é preenchida de forma fictícia.
3. **A falta de proibição não autoriza obras protegidas.** Fotos, textos de venda e descrições nunca são
   usados sem licença aberta verificada ou autorização expressa, mesmo quando a fonte não diz nada.
4. **Os fatos são reexpressos em estrutura própria.** As notas são normalizadas na taxonomia do projeto
   (`data/olfactory-taxonomy.json`), a família é mapeada para as famílias do app e o rótulo original é
   guardado em `familySourceLabel`. O projeto não copia textos, a ordem das páginas nem a seleção ou
   organização de bases proprietárias.
5. **Coleta.** Usa fontes oficiais primeiro e, como complemento, revendedores e lojas especializadas
   confiáveis. Respeita `robots.txt` e trabalha em ritmo lento. Bloqueios de acesso (HTTP 403, verificação
   anti-robô, login) e termos que proíbem coleta automatizada nunca são contornados. A Fragrantica segue
   desativada.
6. **Nada é inventado.** Campo ausente na fonte fica ausente: nenhuma nota, concentração ou pirâmide é
   deduzida. Uma lista de notas sem estágios vira `notes.flat`, nunca uma pirâmide.

## Três naturezas de dado

| Natureza | Exemplos | Situação |
|---|---|---|
| Informação do fabricante (ou de fonte secundária confiável) | nome, concentração, notas, família declarada | `fato-verificado` |
| Classificação editorial do projeto | família do app a partir do rótulo da fonte, presença, categoria | `classificacao-editorial` |
| Estimativa do algoritmo | acordes, características, climas, ocasiões, intensidade, similaridade e afinidade | `estimativa-algoritmica` |

A interface mostra as estimativas como estimativas e nunca as apresenta como dado da marca.

## Revisão por campo

Cada registro de uma ficha por marca (`data/source/brands/<região>/<marca>.json`) pode ter `fieldReview`,
com uma entrada por campo:

```json
"fieldReview": {
  "notes": { "status": "fato-verificado", "basis": "informação factual reexpressa…", "source": 0, "method": "leitura-manual-fonte-oficial" },
  "family": { "status": "classificacao-editorial", "basis": "…", "source": 0, "derivedFrom": "familySourceLabel" }
}
```

Campos de cada entrada:

- `source`: índice em `sources[]`, onde ficam a URL, a data da consulta e o tipo da fonte.
- `method`: como o dado foi obtido.
- `basis`: a base de reutilização.
- `restrictions`: as restrições registradas para a fonte.
- `license`: só quando existe licença real.
- `evidence`: obrigatória para `autorizacao-expressa-verificada` e para conflitos.

### Situações

| Situação | Publica? | Uso |
|---|---|---|
| `fato-verificado` | sim | fato lido na fonte citada |
| `classificacao-editorial` | sim | classificação do projeto |
| `estimativa-algoritmica` | sim | cálculo do algoritmo |
| `licenca-aberta-verificada` | sim | exige `license` (ex.: CC BY-SA 4.0); típico de imagens |
| `autorizacao-expressa-verificada` | sim | exige `evidence` (autorização escrita registrada) |
| `fato-pendente` | não | fato não confirmado ou fontes conflitantes |
| `direitos-pendentes` | não | campo coberto por restrição de uso; aguarda autorização |
| `uso-restrito` | não | uso limitado pela fonte |
| `uso-nao-aprovado` | não | a marca recusou |

O build (`tools/lib/brand-records.mjs`) recusa qualquer campo pendente que tenha valor. Assim, um campo
pendente nunca chega ao catálogo, e os campos aprovados do mesmo registro continuam publicados.

### Restrições da fonte (`sourcePolicy.restrictions`)

Uma restrição só bloqueia o que ela cobre:

| Restrição | Efeito |
|---|---|
| `imagens` | fotos da fonte não são usadas; fatos seguem publicáveis |
| `textos` | textos e descrições não são usados; nome, marca e concentração seguem publicáveis |
| `coleta-automatizada` | sem robôs ou raspagem; leitura manual de uma página continua possível |
| `reproducao-de-material` | os termos proíbem reproduzir **todo o material** do site sem consentimento escrito: notas e rótulo de família ficam `direitos-pendentes` (caso incerto, não aprovado automaticamente); a identificação nominativa é publicada |
| `dados-de-produto` | os termos proíbem expressamente reutilizar informações de produto: só a identificação nominativa é publicada |
| `uso-nao-aprovado` | nada é publicado |

Avisos genéricos como "Todos os direitos reservados", e cláusulas do modelo padrão da Shopify que proíbem
reproduzir ou revender "qualquer parte do Serviço", protegem a obra e o serviço da loja. Eles não cobrem
fatos sobre produtos, e a interpretação fica registrada na ficha da marca para revisão do proprietário.
Quando os termos não puderam ser lidos (por exemplo, HTTP 403), a ficha registra isso como pendência a
conferir. Nesse caso, valem os fatos lidos manualmente na página oficial.

## Registros com poucos dados

| `dataLevel` | Quando | Comportamento |
|---|---|---|
| `completo` (padrão) | notas, família ou acordes aprovados | entra na busca, no perfil e nas recomendações |
| `identificacao` | só nome, marca e concentração aprovados | aparece na busca com a marca "Sem notas olfativas publicadas · não influencia o perfil"; não entra nas recomendações (vetor zero) |

Todo registro publicado recebe `limitations`. Os valores possíveis são `sem-dados-olfativos`,
`sem-piramide-completa`, `sem-familia`, `sem-concentracao` e `sem-imagem`. A falta de foto nunca bloqueia
um perfume nem uma recomendação.

## Ferramentas

```bash
npm run curation:review -- private/curadoria/<lote>/bruto.json                     # revisão (nada é aplicado)
npm run curation:review -- private/curadoria/<lote>/bruto.json --aplicar --resumo-publico
npm run build:catalog
```

O lote bruto e os relatórios derivados ficam em `private/`, fora do Git. O resumo público
(`data/source/curation-status.json`) traz só marca, nome, situação, campos pendentes e o código do motivo.
