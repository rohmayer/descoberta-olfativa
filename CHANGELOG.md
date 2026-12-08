# Registro de alterações

## 1.0.0 — 2026-12-08

Primeira versão pública.

- Jornada completa: início, seleção e avaliação de perfumes, preferências opcionais, resultado e recomendações.
- Catálogo local com 1.486 fragrâncias: 1.478 da Scento Perfume Database (CC BY 4.0, snapshot 29/10/2026) e 8 registros editoriais de perfumaria nacional (pendentes de revisão).
- Busca complementar na Scento Perfume API, com cache, timeout, controle de concorrência e suspensão automática.
- Motor olfativo determinístico (vetores de 17 dimensões, cosseno, Jaccard, recorrência, penalização contextual, confiança).
- Taxonomia com 420 matérias-primas traduzidas para o português.
- Imagem 1080 × 1920 para Stories gerada localmente; compartilhamento nativo; cópia de link.
- Registro manual de perfumes não encontrados.
- Service worker para funcionamento parcial sem conexão.
- Testes unitários (41) e de ponta a ponta (Instagram/iPhone, Android, desktop).
- Workflows: testes em Pull Requests e atualização mensal do catálogo.
