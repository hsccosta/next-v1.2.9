# Observatório das Nascentes — APA de Campinas (v.1.2.9)

| Versão | Endereço | O que é |
| --- | --- | --- |
| Original | https://hsccosta.github.io/next-v1.2.9/ | Build do Next.js recuperado (pacote `next-v1.2.9`). Não tem código-fonte; não editar. |
| Reconstruída | https://hsccosta.github.io/next-v1.2.9/reconstruida/ | A mesma v.1.2.9 reescrita em HTML, JavaScript e CSS editáveis. Base para as próximas versões. |

## Pastas

- `/` (raiz): a v.1.2.9 original, mais `data/` (GeoJSON e planilha de consultas) e `images/` (séries de uso e cobertura e transições), usadas pelas duas versões.
- `reconstruida/`: a versão editável.
  - `textos.js`: textos da tela, traduções e listas fixas (abas, legenda, indicadores, tipos de transição).
  - `app.js`: dados, buscas e montagem das telas, com comentários em português.
  - `estilo.css`: o visual (cópia do CSS da v.1.2.9).
  - `mapa-camadas.html`: o mapa interativo (Leaflet), lendo os dados de `../data/`.

## Como editar e publicar

Não há etapa de compilação. Altere os arquivos de `reconstruida/`, faça o commit no ramo `gh-pages`, e o site atualiza em 1 a 2 minutos. Para testar no computador, rode `python -m http.server` na raiz do repositório e abra `http://localhost:8000/reconstruida/`.

A pasta `reconstruida/` busca dados e imagens em `..` (constante `BASE` em `app.js` e `basePath` em `mapa-camadas.html`). Se ela virar a raiz de um site, troque os dois para `.`.

## Ramos

- `gh-pages`: o que está no ar.
- `main`: o mesmo conteúdo.
- `versao-1.2.9`: a v.1.2.9 original exatamente como foi publicada em 12/12/2026. Não alterar.

## Fidelidade da reconstrução (verificada em 22/12/2026)

A original e a reconstruída foram abertas no Chrome nas mesmas 46 situações: as 9 abas nos 3 idiomas, 15 interações (buscas, filtros, troca de aba e de idioma, atalhos) e 4 telas de celular.

- Estrutura: idêntica nas 46 situações (os mesmos elementos, atributos e textos).
- Pixels: 41 das 46 telas são idênticas pixel a pixel. Nas 5 telas do mapa, tudo fora do mapa é idêntico. Dentro dele, a diferença (de 2% a 3%) é a mesma que a original tem quando comparada com ela mesma, porque o mapa desenha as camadas na ordem em que elas terminam de baixar.

## Diferenças em relação ao pacote recebido

- `.nojekyll` adicionado, para o GitHub Pages publicar a pasta `_next`.
- `mapa-camadas-v1.2.9.html`: o `basePath` apontava para `/next-v1.2.8` e passou a apontar para `/next-v1.2.9`.
