# Observatório das Nascentes — APA de Campinas (v.1.2.10)

| Versão | Endereço | O que é |
| --- | --- | --- |
| v.1.2.10 (atual) | https://hsccosta.github.io/next-v1.2.9/ | Versão editável, com as imagens sobre o relevo em 3D e a planilha corrigida. Mesmo código de `reconstruida/`. |
| v.1.2.10 | https://hsccosta.github.io/next-v1.2.9/reconstruida/ | A mesma v.1.2.10, aberta pela pasta do código. |
| v.1.2.9 original | https://hsccosta.github.io/next-v1.2.9/v1.2.9.html | Build do Next.js recuperado (pacote `next-v1.2.9`), com os dados e as imagens antigas. Não tem código-fonte; não editar. |

## Pastas

- `/` (raiz)
  - `index.html`: abre a v.1.2.10 (carrega os arquivos de `reconstruida/` com `window.OBS_BASE = "."`).
  - `v1.2.9.html`, `_next/`, `404.html`, `index.txt`: a v.1.2.9 original.
  - `data/`: GeoJSON e planilha de consultas.
    - `consultas_nascentes_propriedades_v1_2_10.json`: a planilha 0001 corrigida, usada pela v.1.2.10.
    - `classes_50m_2016_2023.json`: área (m²) de cada classe MapBiomas no raio de 50 m de cada nascente, de 2016 a 2023.
    - `consultas_nascentes_propriedades.json`: a planilha antiga, usada só pela v.1.2.9 original.
  - `images/`
    - `lulc_relevo_2016_2023/<ano>/<nnnn>.webp`: as imagens da v.1.2.10 (classes do MapBiomas sobre o relevo em 3D, 240 px de largura, fundo transparente). `nnnn` é o número da nascente, de 0001 a 1326.
    - `lulc_2016_2023/`, `lulc_tiras_2016_2023/`, `transicoes_2018_2023/`: as imagens antigas, usadas só pela v.1.2.9 original.
- `reconstruida/`: o código.
  - `textos.js`: textos da tela, traduções e listas fixas (abas, legenda, indicadores, tipos de transição).
  - `app.js`: dados, buscas e montagem das telas, com comentários em português.
  - `estilo.css`: o visual (CSS da v.1.2.9, com os ajustes da v.1.2.10 no fim).
  - `mapa-camadas.html`: o mapa interativo (Leaflet), lendo os dados de `../data/`.

## Como editar e publicar

Não há etapa de compilação. Altere os arquivos de `reconstruida/`, faça o commit no ramo `gh-pages`, e o site atualiza em 1 a 2 minutos. Para testar no computador, rode `python -m http.server` numa pasta acima do repositório e abra `http://localhost:8000/next-v1.2.9/`.

## O que mudou na v.1.2.10 (27/12/2026)

- **Imagens:** as faixas de 2016 a 2023 usam as imagens novas sobre o relevo em 3D (feitas pelo Albers a partir do MapBiomas 10 m e do Copernicus GLO-30, com relevo exagerado 2,5 vezes). As originais, de 801 px e 1 GB no total, estão em `C:\Users\DELL\Downloads\lulc_relevo`; o site usa cópias WebP de 240 px (cerca de 86 MB).
- **Planilha 0001 corrigida** (cópia `0001_corrigida.xlsx`, com a aba `correcoes`):
  - 123 linhas tinham o X sem a vírgula decimal (por exemplo, 2.958.870.000.000.000 em vez de 295.887,03).
  - As áreas das classes somavam de 8.601 a 8.760 m², mais que o círculo de 50 m (7.854 m²), e as porcentagens somavam de 100% a 231%. Elas foram recalculadas para 2023 (o ano que a planilha representa) com os mesmos rasters das imagens.
  - Nascentes 573 e 574: estavam ligadas à propriedade 445, a mais de 700 m dela, e passaram a "sem car". Nascentes 240, 975 e 1101: estavam "sem car", mas ficam dentro das propriedades 469, 167 e 288.
  - Acentos corrompidos na condição do CAR ("anÃ¡lise") corrigidos.
- **Listas:**
  - As fichas das listas não encolhem mais. Antes, na aba Classe Predominante, apareciam cortadas na primeira linha.
  - A busca por propriedade com um número procura só esse número. Antes, "1" abria a Propriedade 2, porque procurava o algarismo dentro dos códigos CAR. As nascentes sem propriedade aparecem no fim, como "Nascentes fora de imóveis do CAR".
  - A aba Transições mostra a mudança real de 2018 para 2023 (ganho e perda de cada grupo de classes, com pelo menos 100 m²) e as imagens de 2018 e 2023 lado a lado.
- **Legenda:** nomes e cores das classes do MapBiomas, iguais aos das imagens, com a nota sobre o relevo.
- **Botão "Ver versão anterior":** abre a v.1.2.9 original. Antes, o link da v.1.2.3 dava erro 404.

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
- `index.html` da raiz: desde a v.1.2.10, abre a versão editável; o original foi copiado sem mudanças para `v1.2.9.html`.
