# Observatório das Nascentes — APA de Campinas (v.1.2.16)

| Versão | Endereço | O que é |
| --- | --- | --- |
| v.1.2.16 (atual), para quem usa | https://hsccosta.github.io/next-v1.2.9/ | Versão para o público: as consultas, o mapa, a ficha de campo e a aba Sobre, sem as partes de desenvolvimento (abas Plataforma e Inteligência Ambiental, faixas da etapa e da API, link da versão anterior). |
| v.1.2.16, para quem desenvolve | https://hsccosta.github.io/next-v1.2.9/reconstruida/ | A mesma versão, com todas as abas e faixas. É a página da pasta do código. |
| v.1.2.9 original | https://hsccosta.github.io/next-v1.2.9/v1.2.9.html | Build do Next.js recuperado (pacote `next-v1.2.9`), com os dados e as imagens antigas. Não tem código-fonte; não editar. |

## Pastas

- `/` (raiz)
  - `index.html`: abre a versão atual (carrega os arquivos de `reconstruida/` com `window.OBS_BASE = "."`).
  - `v1.2.9.html`, `_next/`, `404.html`, `index.txt`: a v.1.2.9 original.
  - `data/`: GeoJSON e planilha de consultas.
    - `consultas_nascentes_propriedades_v1_2_10.json`: a planilha 0001 corrigida, usada desde a v.1.2.10.
    - `fogo_2016_2025.json`: área queimada por nascente e ano (2016 a 2025), no círculo de 100 m (das planilhas `indice_nascentes` de `fire_2016-2025`) e na APP de 50 m (medida nas imagens).
    - `relevo3d/<nnnn>.json`: dados dos blocos 3D de cada nascente (alturas do MDE de 5 m em decímetros acima do ponto mais baixo, de -105 a +105 m, e os pontos mais alto, mais baixo e da nascente).
    - `nascentes_coord_altitudes.json`: latitude e longitude (SIRGAS 2000) de cada nascente e as altitudes da régua (ponto mais alto, mais baixo e a nascente, no círculo de 100 m, do Copernicus GLO-30).
    - `classes_50m_2016_2023.json`: área (m²) de cada classe MapBiomas no raio de 50 m de cada nascente, de 2016 a 2023.
    - `consultas_nascentes_propriedades.json`: a planilha antiga, usada só pela v.1.2.9 original.
  - `images/`
    - `relevo3d/<nnnn>.webp`: a textura dos blocos 3D de cada nascente, com os 8 anos (4 colunas × 2 linhas, 2016–2019 em cima; 256 px por ano): classes do MapBiomas, curvas de 5 m, APP, seta do declive, contorno branco do que mudou e, nos anos com fogo, a cicatriz em laranja-avermelhado translúcido.
    - `lulc_relevo_2016_2023/<ano>/<nnnn>.webp`: as imagens paradas, usadas só quando o aparelho não mostra 3D (classes do MapBiomas sobre o relevo em 3D sem exagero, com os símbolos descritos abaixo; 240 px de largura, fundo transparente). `nnnn` é o número da nascente, de 0001 a 1326.
    - `lulc_2016_2023/`, `lulc_tiras_2016_2023/`, `transicoes_2018_2023/`: as imagens antigas, usadas só pela v.1.2.9 original.
- `reconstruida/`: o código.
  - `textos.js`: textos da tela, traduções e listas fixas (abas, legenda, indicadores, tipos de transição).
  - `app.js`: dados, buscas e montagem das telas, com comentários em português.
  - `estilo.css`: o visual (CSS da v.1.2.9, com os ajustes da v.1.2.10 e da v.1.2.11 no fim, incluindo o modo escuro).
  - `formularios.js`: textos da ficha de campo, do balão "Sugerir correção" e do termo de participação (PT, EN, ES) e o e-mail que recebe os envios (`CONTATO_EMAIL`).
  - `relevo3d.js`: o motor dos blocos 3D (three.js 0.160, em `vendor/`). Desenha com um só contexto WebGL todos os `<canvas class="c3d">` visíveis da página e do mapa; os que saem da tela liberam a memória.
  - `mapa-camadas.html`: o mapa interativo (Leaflet), lendo os dados de `../data/`. Recebe `?lang=pt|en|es`, `?tema=claro|escuro` e `?nascente=N` do app.

- `ferramentas/`: `vista3d_final.py` (imagens paradas) e `prep_todas.py` (dados dos blocos 3D), que leem as imagens 2D do MapBiomas e o `mde_nascentes.npz`.

## Como editar e publicar

Não há etapa de compilação. Altere os arquivos de `reconstruida/`, faça o commit no ramo `gh-pages`, e o site atualiza em 1 a 2 minutos. Para testar no computador, rode `python -m http.server` numa pasta acima do repositório e abra `http://localhost:8000/next-v1.2.9/`.

## O que mudou na v.1.2.16 (29/12/2026): padrões visuais da APA de Campinas
Base: *Manual de Identidade Visual, Sinalização e Comunicação da APA de Campinas* (SVDS/Prefeitura de Campinas, Econsult), em especial a parte "Materiais digitais — Portal Digital da APA".
- **Cores**: a interface usa a paleta da APA. Verde escuro #007345 nos botões, links, ícones e rodapé (texto branco, 5,9:1); faixa do título da página #008F4F com título branco; verde #009355 na linha do menu e no limite da APA no mapa; azul #00B0DB no ícone ⓘ (o pictograma de informação do manual); laranja #F79633 (o do lobo-guará) no balão "Sugerir correção", com texto preto; marrom #883B31 no link de correção. As cores das classes do MapBiomas (imagens, blocos 3D, legendas e tabelas) não mudaram: elas vêm dos dados.
- **Tipografia**: Montserrat nos títulos, no menu e nos botões; Open Sans no texto, como no Portal. As fontes ficam no site (`reconstruida/fontes/`, licença SIL OFL 1.1), sem chamar o Google.
- **Estrutura do Portal**: cabeçalho branco com a marca do Observatório à esquerda e idioma e modo claro/escuro à direita; menu principal em maiúsculas; faixa verde com o título de cada aba; "Acesso rápido" com pictogramas brancos em círculos verdes na primeira aba (no lugar dos "Atalhos"); rodapé com uma faixa clara e uma faixa verde #007345 com texto branco e contato. A aba Sobre ganhou o item "Identidade visual".
- Na versão para quem usa saiu o botão "Abrir mapa interativo", repetido no menu e no acesso rápido.
- **Modo escuro**: os mesmos papéis, com verdes mais claros para o texto (contraste de 8:1 ou mais).
- **Logotipo da APA**: não foi colocado. O manual pede o logotipo em peças associadas à Unidade de Conservação; ele entra quando houver autorização da gestão da APA e os arquivos oficiais.

## O que mudou na v.1.2.15 (28/12/2026)
- **Exagero vertical** no seletor do topo das abas com nascentes e no painel do mapa, ao lado de 2D, 3D e Panorâmica, com o ícone ⓘ: 1× (escala real, a abertura), 1,5×, 2× e 3×. Vale para todas as abas e para o mapa. Multiplica as alturas do relevo e dos símbolos; a base de 14 m não muda. No 2D (de cima) o exagero não aparece, então escolher mais de 1× no 2D passa para o 3D. A régua, as altitudes e o ângulo da inclinação continuam na escala real. Código: `exagerar()` em `reconstruida/relevo3d.js`.
- **Seta do declive com a cor do fundo**: branca com borda escura sobre fundo escuro e preta com borda branca sobre fundo claro. O fundo é a média da luminosidade (L* da CIE) sob a seta em cada ano, já com o fogo e as linhas; o limite é L* = 55 (floresta, silvicultura, água e área urbana contam como escuros; pastagem, mosaico de usos e lavouras, como claros). As 1.326 texturas foram refeitas com `ferramentas/prep_todas.py`.
- **Celular**: o seletor cabe em duas linhas, com o rótulo curto "Exagero:".

## O que mudou na v.1.2.14 (28/12/2026)

- **Seletor de visão:** um só por aba, no topo das abas com nascentes (Buscar por Nascente, Buscar por Propriedade, Classe Predominante, Transições) e no painel do mapa. Acompanha a rolagem e vale para todas as abas. Ele substitui os botões "Girar com o mouse" e "Girar sozinho" que ficavam em cada nascente.
  - **2D** (abertura): de cima, com o norte para cima, como um mapa.
  - **3D**: começa 40° acima do horizonte; arrastar gira e inclina todos os blocos juntos; clique duplo volta ao início.
  - **Panorâmica**: o 3D a 40°, girando sozinho no sentido horário.
- **Cicatrizes de fogo:** as 79 imagens de `fire_2016-2025` com fogo (66 de 2016 a 2023) foram assentadas no relevo como camada laranja-avermelhada translúcida (55%) sobre o bloco do ano. Nos anos sem fogo, nada aparece. Sob o ano, um selo mostra a área queimada no círculo de 100 m (ao passar o mouse, também a da APP de 50 m). O painel da nascente lista todos os anos com fogo, inclusive 2024 e 2025, que ainda não têm imagens de uso e cobertura. Em 2022 e 2023, nenhuma nascente teve fogo.
- **Seta do declive:** branca e bem mais grossa (haste de 4,4 m e ponta de 20 m de largura), com borda fina.
- As 1.326 texturas foram refeitas (`ferramentas/prep_todas.py` lê também as imagens do fogo; pasta em `FOGO_DIR`).

## O que mudou na v.1.2.13 (28/12/2026)

- **Blocos 3D de frente na abertura:** parados e vistos de cima, com o norte para cima, como um mapa. Acima de cada sequência há dois botões, que valem para todas as abas e para o painel do mapa:
  - **Girar com o mouse:** arrastar qualquer bloco gira (para os lados) e inclina (para cima e para baixo) todos juntos; clique duplo volta de frente; no celular, arrastar para os lados.
  - **Girar sozinho:** todos giram juntos no sentido horário, no ângulo em que estão.
  - Com os dois desligados, cada bloco é desenhado uma vez só, e a página fica leve.
- **Texturas mais legíveis:** seta do declive 25% mais grossa e com borda preta mais firme (sumia nos tons claros de pasto e mosaico); contornos brancos do que mudou e curvas de nível com o dobro da espessura. As 1.326 texturas foram refeitas.
- **Régua:** a diferença tem o mesmo tamanho dos outros números, sem negrito. A escala agora é fixa (3,75 vezes a vertical dos blocos vistos a 40°), igual para todas as nascentes, e não muda quando os blocos giram ou inclinam.
- **Inclinação do terreno na nascente:** um ângulo desenhado sob a régua e uma linha no painel (graus, %, e para onde desce), pela diferença de altitude 10 m para cada lado no Copernicus GLO-30 (campos `inclinacao`, `inclinacao_pct` e `desce_para` em `data/nascentes_coord_altitudes.json`). Mediana de 9,7°; 90% abaixo de 16,6°.
- **Classe Predominante mais leve:** mostra 20 fichas por vez, com o botão "Mostrar mais".
- **Ficha de campo (aba Identificação):** agora funciona. Ela tem:
  - qual nascente, com GPS;
  - a nascente hoje: se existe (5 respostas), como a água aparece, quanta água, como está, usos, entorno, cerca e ameaças;
  - plantas e animais, com cadastro de espécies (grupo, nome popular e científico, como registrou, quantos, origem e observação);
  - pessoas, fotos e textos, e o contato de quem preencheu;
  - o termo de participação (obrigatório) e a autorização opcional para citar o nome.

  A ficha fica guardada no aparelho enquanto se preenche e sai por e-mail para `CONTATO_EMAIL` (ou com "Copiar texto").
- **Balão "Sugerir correção" em todas as abas:**
  - Tipos de correção: a nascente não existe neste lugar; está em outro lugar (com GPS ou coordenadas); propriedade/CAR; uso e cobertura; outro dado.
  - Também aparece como link no painel da nascente e no painel do mapa.
  - Mesmo envio por e-mail, com o termo, e uma cópia guardada no aparelho.
- **Termo de participação:** baseado no que o app já dizia (projeto de doutorado, contato da aba Sobre) e na LGPD: para que os dados servem (pesquisa acadêmica e campanhas autorizadas), o que não se faz com eles, fotos e direitos de quem envia. É um rascunho para revisão da orientação e, se a pesquisa pedir, do Comitê de Ética.

## O que mudou na v.1.2.12 (27/12/2026)

- **Séries em 3D:** em todas as abas (busca por nascente e por propriedade, Classe Predominante, Transições) e no painel do mapa, os anos aparecem como blocos 3D do relevo, sem exagero, vistos 40° acima do horizonte (mais deitados que os 55° das imagens paradas). Todos os blocos da página giram juntos, no sentido horário, uma volta a cada 28,8 s (30% mais rápido que o protótipo).
- **Arraste:** com o mouse, arrastar qualquer bloco para os lados gira e para cima ou para baixo inclina (de 15° a 85°) todos os blocos juntos; ao soltar, o giro continua. No celular, arrastar para os lados gira, e arrastar para cima ou para baixo rola a página. Clique duplo volta à vista inicial. Com "reduzir movimento" ligado no aparelho, os blocos não giram sozinhos, mas o arraste funciona.
- **Símbolos** iguais aos das imagens paradas: ▲ branco com borda preta (ponto mais alto do círculo de 100 m), ▼ preto com borda branca (mais baixo) e bolinha azul com borda branca (nascente), sempre de frente para quem olha; seta branca do declive, contorno branco do que mudou desde o ano anterior, APP de 50 m e curvas de 5 m na textura.
- **Régua:** continua uma por sequência, à direita, 3,75 vezes a escala vertical dos blocos, com a diferença à direita da chave. O giro não muda essa escala; ao inclinar, a régua acompanha.
- **Reserva:** sem WebGL, ou se o 3D não carregar em 15 s, aparecem as imagens paradas da v.1.2.11.
- **Peso:** cerca de 70 KB de textura e 5 KB de alturas por nascente, baixados só quando a série aparece na tela.

## O que mudou na v.1.2.11 (27/12/2026)

- **Imagens sem exagero:** as 10.608 imagens foram refeitas com o relevo na escala real (1 vez). Os símbolos são os mesmos em todas:
  - ponto azul: a nascente; linha preta: a APP de 50 m;
  - ▲ branco com borda preta: o ponto mais alto do círculo de 100 m; ▼ preto com borda branca: o ponto mais baixo;
  - curvas de nível a cada 5 m (linhas finas escuras);
  - seta branca saindo da nascente: para onde o terreno desce, em média, no círculo de 100 m (não é o caminho exato da água);
  - contorno branco: as áreas que mudaram de classe desde o ano anterior (2016 não tem, por ser o primeiro ano).
  
  As originais (801 px) estão em `C:\Users\DELL\Downloads\lulc_relevo_sem_exagero`, com o script em `_script\vista3d_final.py`; as cópias WebP de 240 px estão em `lulc_relevo_sem_exagero_web` e no site (cerca de 130 MB).
- **Régua de altitudes:** uma régua no fim de cada sequência de 2016 a 2023, à direita, com o ponto mais alto, a nascente e o ponto mais baixo. A diferença em metros fica à direita da régua, ao lado de uma chave do ponto mais alto ao mais baixo. A régua usa 3,75 vezes a escala vertical das imagens (o triplo, mais 25%). Os números ficam sempre na ordem real (o mais alto em cima).
- **Latitude e longitude** de cada nascente (graus decimais, SIRGAS 2000), na busca por nascente e no painel e nos balões do mapa. Na busca há dois links: um abre o ponto no OpenStreetMap; o outro abre a aba Mapa já centrada na nascente, com o círculo destacado e o painel dela aberto (o mapa aceita `?nascente=N`).
- **Ícones ⓘ:** cada informação tem uma explicação com a fonte. No computador, aparece ao passar o mouse; no celular, ao tocar no ícone (tocar fora fecha). A aba **Sobre** reúne as fontes.
- **Modo claro e escuro:** botão nos Atalhos. Na primeira visita, o app segue o modo do sistema; depois, guarda a escolha neste navegador. O mapa também muda.
- **Idiomas:** PT, EN e ES traduzem todas as abas, a legenda, as explicações e o mapa. O app guarda o idioma escolhido. O inglês segue o estilo do ASD-STE100.
- **Listas longas:** a aba Classe Predominante tem até 1.033 nascentes numa lista; as réguas agora são desenhadas uma a uma, sem travar a página.

## O que mudou na v.1.2.10 (27/12/2026)

- **Imagens:** as faixas de 2016 a 2023 usavam as imagens novas sobre o relevo em 3D (feitas pelo Albers a partir do MapBiomas 10 m e do Copernicus GLO-30, com relevo exagerado 2,5 vezes). As originais, de 801 px e 1 GB no total, estão em `C:\Users\DELL\Downloads\lulc_relevo`. A v.1.2.11 trocou estas imagens pelas sem exagero.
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
