/* =====================================================================
   Observatório das Nascentes — APA de Campinas
   Lógica do aplicativo (v.1.2.10, a partir da reconstrução da v.1.2.9)

   Reescrito a partir do build publicado do Next.js, que não tinha o
   código-fonte. Faz o mesmo que a v.1.2.9: mesmas telas, textos, dados
   e regras de busca. Não precisa de compilação: basta abrir index.html
   num servidor web (GitHub Pages, por exemplo).

   Arquivos:
     textos.js  -> textos, listas fixas e traduções
     app.js     -> este arquivo: dados, buscas e montagem das telas
     estilo.css -> visual (o mesmo CSS da v.1.2.9)
     mapa-camadas.html -> o mapa interativo (Leaflet)
   ===================================================================== */

/* Pasta onde ficam data/, images/ e o logo, relativa à página aberta.
   reconstruida/index.html usa ".."; o index.html da raiz do site define
   window.OBS_BASE = "." antes de carregar este arquivo. */
const BASE = window.OBS_BASE || "..";

const MAPA_URL = window.OBS_MAPA || "mapa-camadas.html";
const LINK_BASE_ANTERIOR = window.OBS_ANTERIOR || "../v1.2.9.html"; // a v.1.2.9 original (o link da v.1.2.3 dava 404)
const TOTAL_NASCENTES = 1326;

/* Dados e imagens da v.1.2.10 */
const ARQUIVO_CONSULTAS = "data/consultas_nascentes_propriedades_v1_2_10.json"; // planilha 0001 corrigida
const ARQUIVO_SERIE = "data/classes_50m_2016_2023.json"; // área de cada classe por ano, raio de 50 m
const PASTA_IMAGENS = "images/lulc_relevo_2016_2023"; // <ano>/<nnnn>.webp, relevo 3D
/* Mudança mínima para contar como transição: 100 m², o tamanho de um pixel
   do MapBiomas 10 m (os rasters de 1 m são reamostrados do de 10 m). */
const LIMIAR_TRANSICAO_M2 = 100;

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

/* Protege textos vindos dos dados antes de colocá-los no HTML. */
function esc(valor) {
  if (valor === null || valor === undefined) return "";
  return String(valor).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/* Número no formato brasileiro (2.314) ou "—" se não houver número. */
/* Junta pedaços de texto mantendo cada um como um nó de texto separado,
   como o React fazia na v.1.2.9. O navegador posiciona as letras de cada
   pedaço por conta própria; manter a mesma divisão deixa a tela idêntica,
   pixel a pixel. Na prática, é o mesmo que escrever os textos lado a lado. */
function pedacos(...lista) {
  return lista.filter((parte) => parte !== null && parte !== undefined && parte !== false).map(esc).join("<!-- -->");
}

function numeroBR(valor) {
  return typeof valor === "number" ? valor.toLocaleString("pt-BR") : "—";
}

/* Percentual com no máximo uma casa decimal, no formato brasileiro (53,2). */
function pct(valor) {
  const n = Number(valor);
  return Number.isFinite(n) ? n.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—";
}

function texto(idioma, chave) {
  return TEXTOS[idioma][chave] || TEXTOS.pt[chave] || chave;
}

function nomeAba(idioma, titulo) {
  return NOMES_ABAS[idioma][titulo] || titulo;
}

/* Cria um elemento a partir de um trecho de HTML. */
function elemento(html) {
  const molde = document.createElement("template");
  molde.innerHTML = html.trim();
  return molde.content.firstElementChild;
}

/* ------------------------------------------------------------------ */
/* Dados da planilha (nascentes x propriedades)                         */
/* ------------------------------------------------------------------ */

let promessaConsultas = null;
let promessaSerie = null;

/* Carrega a planilha (em JSON) uma vez só. */
function carregarConsultas() {
  if (!promessaConsultas) {
    promessaConsultas = fetch(`${BASE}/${ARQUIVO_CONSULTAS}`)
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .catch(() => null)
      .then((dados) => {
        if (!dados) promessaConsultas = null; // tenta de novo na próxima aba
        return dados;
      });
  }
  return promessaConsultas;
}

/* Carrega as áreas de cada classe por ano (2016–2023) uma vez só. */
function carregarSerie() {
  if (!promessaSerie) {
    promessaSerie = fetch(`${BASE}/${ARQUIVO_SERIE}`)
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .catch(() => null)
      .then((dados) => {
        if (!dados) promessaSerie = null;
        return dados;
      });
  }
  return promessaSerie;
}

/* Todos os registros da planilha, numa lista só. */
function todosRegistros(dados) {
  return Object.values((dados && dados.registros_por_geo_id) || {}).flat();
}

/* Mantém um registro por nascente (id_planilha). */
function umPorNascente(registros) {
  const vistos = new Set();
  return registros.filter((registro) => {
    const id = String(registro.id_planilha);
    if (vistos.has(id)) return false;
    vistos.add(id);
    return true;
  });
}

/* Agrupa os registros por propriedade (id_car). */
function agruparPorPropriedade(dados) {
  const grupos = new Map();
  for (const registro of todosRegistros(dados)) {
    const idCar = registro.id_car ?? "sem id";
    const chave = String(idCar);
    if (!grupos.has(chave)) grupos.set(chave, { key: chave, idCar, cods: new Set(), items: [] });
    const grupo = grupos.get(chave);
    grupo.cods.add(registro.cod_imovel || "sem car");
    grupo.items.push(registro);
  }
  // As nascentes fora de qualquer imóvel do CAR (id_car 0) ficam no fim da lista.
  return Array.from(grupos.values())
    .map((grupo) => ({ ...grupo, cods: Array.from(grupo.cods), count: umPorNascente(grupo.items).length, semCar: Number(grupo.idCar) === 0 }))
    .sort((a, b) => Number(a.semCar) - Number(b.semCar) || Number(a.idCar) - Number(b.idCar));
}

/* Acha a propriedade pelo número (id_car) ou pelo código CAR (completo ou parte).
   Um número procura só o número da propriedade: antes, "1" caía no primeiro
   código CAR que tivesse o algarismo 1 (a Propriedade 2). */
function acharPropriedade(busca, grupos) {
  const termo = busca.trim().toLowerCase();
  if (!termo) return grupos[0];
  if (/^\d+$/.test(termo)) return grupos.find((g) => String(g.idCar) === String(Number(termo)));
  if (termo === "sem car") return grupos.find((g) => g.semCar);
  return (
    grupos.find((g) => g.cods.some((cod) => cod.toLowerCase() === termo)) ||
    grupos.find((g) => !g.semCar && g.cods.some((cod) => cod.toLowerCase().includes(termo)))
  );
}

/* Agrupa as nascentes por classe MapBiomas, da classe mais frequente à menos. */
function agruparPorClasse(dados) {
  const classes = new Map();
  for (const registro of umPorNascente(todosRegistros(dados))) {
    for (const classe of registro.classes_mapbiomas || []) {
      const chave = `${classe.codigo} — ${classe.classe}`;
      if (!classes.has(chave)) classes.set(chave, { key: chave, codigo: String(classe.codigo), classe: classe.classe, items: [] });
      classes.get(chave).items.push({ ...registro, selectedClassPercent: Number(classe.percentual || 0) });
    }
  }
  return Array.from(classes.values()).sort((a, b) => b.items.length - a.items.length);
}

/* Percentual de uma classe MapBiomas no entorno da nascente. */
function percentualDaClasse(registro, codigo) {
  const classe = (registro.classes_mapbiomas || []).find((c) => String(c.codigo) === String(codigo));
  return Number((classe && classe.percentual) || 0);
}

/* Área (m²) de um grupo de classes numa nascente, num ano. */
function areaDoGrupo(serie, idNascente, ano, codigos) {
  const doAno = (((serie && serie.nascentes) || {})[String(idNascente)] || {})[String(ano)] || {};
  return codigos.reduce((total, codigo) => total + Number(doAno[codigo] || 0), 0);
}

/* Transições de 2018 para 2023 no raio de 50 m: para cada grupo de classes,
   as nascentes em que o grupo ganhou ou perdeu pelo menos LIMIAR_TRANSICAO_M2.
   Cada grupo vira duas listas: ganho (maior primeiro) e perda (maior primeiro). */
function agruparPorTransicao(dados, serie) {
  const registros = umPorNascente(todosRegistros(dados));
  const area = Number((dados && dados.area_buffer_m2) || 7854);
  const grupos = [];
  for (const tipo of TIPOS_TRANSICAO) {
    const variacoes = registros.map((registro) => {
      const a2018 = areaDoGrupo(serie, registro.id_planilha, 2018, tipo.codes);
      const a2023 = areaDoGrupo(serie, registro.id_planilha, 2023, tipo.codes);
      return { ...registro, a2018, a2023, delta: a2023 - a2018, p2018: (a2018 / area) * 100, p2023: (a2023 / area) * 100 };
    });
    const ganho = variacoes.filter((r) => r.delta >= LIMIAR_TRANSICAO_M2).sort((a, b) => b.delta - a.delta);
    const perda = variacoes.filter((r) => r.delta <= -LIMIAR_TRANSICAO_M2).sort((a, b) => a.delta - b.delta);
    grupos.push({ key: `${tipo.key}-ganho`, label: `${tipo.label} — ganho`, tipo, sentido: "ganho", items: ganho });
    grupos.push({ key: `${tipo.key}-perda`, label: `${tipo.label} — perda`, tipo, sentido: "perda", items: perda });
  }
  return grupos;
}

/* ------------------------------------------------------------------ */
/* API (FastAPI)                                                        */
/* ------------------------------------------------------------------ */

async function pedirJson(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) {
    const erro = new Error(`HTTP ${resposta.status} em ${url}`);
    erro.status = resposta.status;
    throw erro;
  }
  return resposta.json();
}

function semBarraFinal(url) {
  return url.replace(/\/$/, "");
}

async function consultarApi(caminho, rotulo) {
  const base = semBarraFinal(API_URL);
  try {
    const feature = await pedirJson(`${base}${caminho}`);
    return { found: true, source: "backend-api", apiBaseUrl: base, feature, message: null, error: null };
  } catch (erro) {
    const status = erro && typeof erro === "object" ? erro.status : null;
    const codigo = decodeURIComponent(caminho.split("/").filter(Boolean).at(-1) || "");
    return {
      found: false,
      source: status === 404 ? "backend-api" : "static-geojson-fallback",
      apiBaseUrl: base,
      feature: null,
      message:
        status === 404
          ? `${rotulo} ${codigo} não existe na base GeoJSON atual. Tente outro código; a base tem 2314 registros, mas alguns códigos originais têm lacunas.`
          : `${rotulo} não pôde ser consultada porque a API não respondeu. O mapa e as contagens continuam disponíveis via fallback GeoJSON.`,
      error: erro instanceof Error ? erro.message : String(erro),
    };
  }
}

function buscarNascenteNaApi(id) {
  return consultarApi(`/nascentes/${encodeURIComponent(id)}`, "Nascente");
}

/* Pergunta à API se ela está no ar; se não, usa as contagens estáticas. */
async function situacaoDaApi() {
  const base = semBarraFinal(API_URL);
  try {
    const [health, datasets, gee] = await Promise.all([
      pedirJson(`${base}/health`),
      pedirJson(`${base}/datasets/status`),
      pedirJson(`${base}/gee/status`),
    ]);
    return { connected: true, source: "backend-api", apiBaseUrl: base, health, datasets, gee, error: null };
  } catch (erro) {
    return {
      connected: false,
      source: "static-geojson-fallback",
      apiBaseUrl: base,
      health: null,
      datasets: STATUS_ESTATICO,
      gee: { mode: "dry-run", configured: false, will_run_processing: false },
      error: erro instanceof Error ? erro.message : String(erro),
    };
  }
}

/* ------------------------------------------------------------------ */
/* Pedaços de tela reaproveitados                                       */
/* ------------------------------------------------------------------ */

/* Endereço da imagem de uma nascente num ano: <pasta>/<ano>/<nnnn>.webp
   (o número da nascente com 4 algarismos, 0001 a 1326). */
function imagemDaNascente(idNascente, ano) {
  return `${BASE}/${PASTA_IMAGENS}/${ano}/${String(Number(idNascente)).padStart(4, "0")}.webp`;
}

/* Faixa com as 8 imagens anuais (2016–2023) de uso e cobertura de uma nascente,
   sobre o relevo em 3D. */
function faixaDeAnos(idNascente, compacta = false) {
  const figuras = ANOS_SERIE.map((ano) => {
    return `<figure class="lulc-strip-cell"><figcaption>${ano}</figcaption><img src="${imagemDaNascente(idNascente, ano)}" alt="Uso e cobertura da nascente ${esc(idNascente)} em ${ano}, sobre o relevo" loading="lazy"></figure>`;
  }).join("");
  return `<div class="${compacta ? "lulc-symmetric-strip compact" : "lulc-symmetric-strip"}">${figuras}</div>`;
}

function linhaDaSerie(idNascente, rotulo) {
  const titulo = rotulo ? `<div class="appendix-row-label">${esc(rotulo)}</div>` : "";
  return `<section class="appendix-lulc-row">${titulo}${faixaDeAnos(idNascente, true)}</section>`;
}

function legendaClasses() {
  const itens = LEGENDA_CLASSES.map(([nome, cor]) => `<li><span class="swatch" style="background:${cor}"></span>${esc(nome)}</li>`).join("");
  return `<div class="legend"><h5>Classes de Uso e Cobertura da Terra</h5><ul>${itens}</ul><p class="muted legenda-imagens">${esc(NOTA_IMAGENS)}</p></div>`;
}

function textoClassePredominante(cp) {
  return cp && cp.codigo ? `${esc(cp.codigo)} — ${esc(cp.classe)} (${pct(cp.percentual)}%)` : "—";
}

/* Zonas e subzonas distintas de um conjunto de registros. */
function zonasDe(registros) {
  const zonas = Array.from(new Set(registros.map((r) => `${r.tx_zona || "—"} / ${r.tx_subzona || "—"}`)));
  return zonas.join("; ");
}

/* Painel principal da busca por nascente. */
function painelNascente(idNascente, dados) {
  if (!dados) return `<div class="placeholder">Carregando base da planilha para histórico de uso e cobertura...</div>`;
  const registros = todosRegistros(dados).filter((r) => String(r.id_planilha) === String(idNascente));
  if (!registros.length) {
    return `<div class="alert">${pedacos("A nascente ", idNascente, " não foi encontrada na planilha 0001.xlsx usada para relacionar nascentes e propriedades da APA.")}</div>`;
  }
  const primeiro = registros[0];
  const propriedades = Array.from(new Set(registros.map((r) => r.cod_imovel || "sem car"))).join(", ");
  const linhasClasses = (primeiro.classes_mapbiomas || [])
    .map((c) => `<div>${pedacos(c.codigo, " — ", c.classe)}</div><div>${pedacos(pct(c.percentual), "% (", numeroBR(Math.round(c.area_m2)), " m²)")}</div>`)
    .join("");
  return `<div class="appendix-report-panel spring-history-card"><h3>Mudanças de Uso e Cobertura da Terra por Ano</h3>${linhaDaSerie(idNascente)}<div class="appendix-detail-box"><p><strong>Nascente:</strong>${pedacos(" ", idNascente)}</p><p><strong>Propriedade(s):</strong>${pedacos(" ", propriedades)}</p><p><strong>Zona/Subzona:</strong>${pedacos(" ", primeiro.tx_zona || "—", " / ", primeiro.tx_subzona || "—")}</p><p><strong>Classe predominante:</strong>${pedacos(" ")}<!-- -->${textoClassePredominante(primeiro.classe_predominante)}</p></div><div class="mini-table search-result-table appendix-mini-table"><div class="head">Classe em 2023</div><div class="head">% do raio de 50 m</div>${linhasClasses}</div></div>`;
}

/* Painel principal da busca por propriedade. */
function painelPropriedade(busca, dados) {
  if (!dados) return `<div class="placeholder">Carregando dados de propriedades da planilha 0001.xlsx...</div>`;
  const grupos = agruparPorPropriedade(dados);
  const grupo = acharPropriedade(busca, grupos);
  if (!grupo) {
    const comCar = grupos.filter((g) => !g.semCar);
    return `<div class="alert">${esc(`Nenhuma propriedade com nascente corresponde a "${busca.trim()}". A planilha liga nascentes a ${comCar.length} propriedades do CAR (números de ${comCar[0].idCar} a ${comCar[comCar.length - 1].idCar}, com intervalos). Digite o número da propriedade, o código CAR (completo ou parte) ou "sem car".`)}</div>`;
  }
  const nascentes = umPorNascente(grupo.items);
  const classes = Array.from(
    new Map(grupo.items.map((r) => [(r.classe_predominante && r.classe_predominante.codigo) || "—", (r.classe_predominante && r.classe_predominante.classe) || "—"])).entries(),
  );
  const primeiro = grupo.items[0] || {};
  if (grupo.semCar) {
    const linhasSem = nascentes
      .slice()
      .sort((a, b) => Number(a.id_planilha) - Number(b.id_planilha))
      .slice(0, 60)
      .map((r) => linhaDaSerie(r.id_planilha, `Nascente ${r.id_planilha}`))
      .join("");
    return `<div class="appendix-report-panel property-table-panel"><h3>Mudanças de Uso e Cobertura da Terra por Ano</h3><div class="appendix-detail-box"><div class="property-id-card featured"><div class="property-number-large">Nascentes fora de imóveis do CAR</div><div class="car-code-small">Sem propriedade associada</div></div><p><strong>Nascentes:</strong>${pedacos(" ", nascentes.length)}${nascentes.length > 60 ? " (mostrando as 60 primeiras)" : ""}</p></div><div class="appendix-row-stack">${linhasSem}</div></div>`;
  }
  const linhas = nascentes
    .slice()
    .sort((a, b) => Number(a.id_planilha) - Number(b.id_planilha))
    .slice(0, 60)
    .map((r) => linhaDaSerie(r.id_planilha, `Nascente ${r.id_planilha}`))
    .join("");
  const textoClasses = classes.map(([codigo, classe]) => `${codigo} — ${classe}`).join("; ") || "—";
  return `<div class="appendix-report-panel property-table-panel"><h3>Mudanças de Uso e Cobertura da Terra por Ano</h3><div class="appendix-detail-box"><div class="property-id-card featured"><div class="property-number-large">${pedacos("Propriedade ", grupo.idCar)}</div><div class="car-code-small">${pedacos("CAR: ", grupo.cods.join(", "))}</div></div><p><strong>Registros na planilha:</strong>${pedacos(" ", grupo.items.length, " · ")}<strong>Nascentes associadas:</strong>${pedacos(" ", nascentes.length)}</p><p><strong>Zona/Subzona das nascentes:</strong>${pedacos(" ", zonasDe(grupo.items))}</p><p><strong>Área do imóvel (CAR):</strong>${pedacos(" ", numeroBR(primeiro.num_area), " ha · ")}<strong>Situação/condição:</strong>${pedacos(" ", primeiro.situacao || "—", " / ", primeiro.condicao_i || "—")}</p></div><div class="appendix-row-stack">${linhas}</div><p class="muted">${pedacos("Classes predominantes encontradas neste grupo: ", textoClasses, ".")}</p></div>`;
}

/* Telas usadas enquanto a planilha carrega (classe e transições). */
function gradeCarregando(mensagem) {
  return elemento(`<div class="grid"><aside class="side">${legendaClasses()}</aside><main class="main"><div class="placeholder">${mensagem}</div></main></div>`);
}

/* ------------------------------------------------------------------ */
/* Abas. Cada função monta a aba do zero: ao voltar para uma aba, ela   */
/* começa de novo, como na v.1.2.9.                                     */
/* ------------------------------------------------------------------ */

function abaBuscarNascente() {
  let idNascente = "1";
  let dados = null;
  const raiz = elemento(`<div class="grid appendix-grid"><aside class="side appendix-side"><label>ID da Nascente (1 - 1326):</label><input type="number" min="1" max="1326" value="1"><button class="search-primary-button">Buscar nascente</button><p><strong>Propriedade(s):</strong></p><div class="property-stack"></div><hr>${legendaClasses()}</aside><main class="main appendix-main"></main></div>`);
  const campo = raiz.querySelector("input");
  const botao = raiz.querySelector("button");
  const pilha = raiz.querySelector(".property-stack");
  const principal = raiz.querySelector("main");

  function atualizar() {
    const registros = todosRegistros(dados).filter((r) => String(r.id_planilha) === String(idNascente));
    const porPropriedade = Array.from(new Map(registros.map((r) => [String(r.id_car ?? "sem id"), r])).values());
    pilha.innerHTML = porPropriedade.length
      ? porPropriedade.map((r) => `<div class="property-id-card"><div class="property-number-large">${pedacos("Propriedade ", r.id_car ?? "—")}</div><div class="car-code-small">${pedacos("CAR: ", r.cod_imovel || "sem car")}</div></div>`).join("")
      : `<span class="appendix-blue-value">—</span>`;
    principal.innerHTML = painelNascente(idNascente, dados);
  }

  campo.addEventListener("input", () => {
    idNascente = campo.value;
    atualizar();
  });
  // Como na v.1.2.9, o atributo value acompanha o campo quando ele perde o foco.
  campo.addEventListener("blur", () => campo.setAttribute("value", campo.value));
  botao.addEventListener("click", async () => {
    botao.disabled = true;
    botao.textContent = "Buscando...";
    await buscarNascenteNaApi(idNascente); // resultado ainda não é exibido (igual à v.1.2.9)
    botao.disabled = false;
    botao.textContent = "Buscar nascente";
  });

  atualizar();
  carregarConsultas().then((d) => {
    dados = d;
    atualizar();
  });
  return raiz;
}

function abaBuscarPropriedade() {
  let busca = "2"; // a menor propriedade com nascente (não há propriedade 1 com nascente)
  let dados = null;
  const raiz = elemento(`<div class="grid appendix-grid"><aside class="side appendix-side"><label>Número da Propriedade ou código CAR:</label><input type="text" value="2"><button class="search-primary-button">Buscar propriedade</button><p><strong>Nascente(s) na Propriedade:</strong><br></p><hr>${legendaClasses()}</aside><main class="main appendix-main"></main></div>`);
  const campo = raiz.querySelector("input");
  campo.placeholder = "ex.: 2, SP-3509502-C078 ou sem car";
  const botao = raiz.querySelector("button");
  const lista = raiz.querySelector("aside p"); // parágrafo "Nascente(s) na Propriedade"
  const principal = raiz.querySelector("main");

  function atualizar() {
    const grupo = acharPropriedade(busca, agruparPorPropriedade(dados));
    const ids = grupo ? umPorNascente(grupo.items).map((r) => r.id_planilha).sort((a, b) => a - b).join(", ") : "—";
    lista.innerHTML = `<strong>Nascente(s) na Propriedade:</strong><br>${esc(ids)}`;
    principal.innerHTML = painelPropriedade(busca, dados);
  }

  campo.addEventListener("input", () => {
    busca = campo.value;
    campo.setAttribute("value", busca); // como na v.1.2.9
    atualizar();
  });
  botao.addEventListener("click", () => {
    botao.disabled = true;
    botao.textContent = "Buscando...";
    busca = busca.trim() || "1";
    campo.value = busca;
    campo.setAttribute("value", busca);
    atualizar();
    setTimeout(() => {
      botao.disabled = false;
      botao.textContent = "Buscar propriedade";
    }, 0);
  });

  atualizar();
  carregarConsultas().then((d) => {
    dados = d;
    atualizar();
  });
  return raiz;
}

function abaClassePredominante() {
  const raiz = gradeCarregando("Carregando classes predominantes da planilha...");

  carregarConsultas().then((dados) => {
    if (!dados) return;
    const classes = agruparPorClasse(dados);
    let escolhida = "";
    const opcoes = classes.map((c) => `<option value="${esc(c.key)}">${esc(c.key)} (${c.items.length})</option>`).join("");
    raiz.className = "grid appendix-grid";
    raiz.innerHTML = `<aside class="side appendix-side"><label>Consultar por classe:</label><select>${opcoes}</select><div class="class-ranking-list compact-ranking"></div><hr>${legendaClasses()}</aside><main class="main appendix-main"><div class="appendix-list-heading"><h3>Nascentes com a classe selecionada</h3><strong class="titulo-lista"></strong></div><div class="appendix-record-list"></div></main>`;
    const seletor = raiz.querySelector("select");
    const ranking = raiz.querySelector(".class-ranking-list");
    const tituloLista = raiz.querySelector(".titulo-lista");
    const listaRegistros = raiz.querySelector(".appendix-record-list");

    function atualizar() {
      const atual = classes.find((c) => c.key === escolhida) || classes[0];
      const chave = atual ? atual.key : "";
      seletor.value = chave;
      ranking.innerHTML = classes
        .slice(0, 8)
        .map((c, i) => `<button class="${c.key === chave ? "rank-button active" : "rank-button"}" data-chave="${esc(c.key)}">${pedacos(i + 1, ". ", c.key, " (", c.items.length, ")")}</button>`)
        .join("");
      const itens = ((atual && atual.items) || [])
        .slice()
        .sort((a, b) => Number(b.selectedClassPercent) - Number(a.selectedClassPercent) || Number(a.id_planilha) - Number(b.id_planilha));
      tituloLista.innerHTML = pedacos(chave, " (", itens.length, ") — lista em ordem decrescente da porcentagem da classe escolhida");
      listaRegistros.innerHTML = itens
        .map((r, i) => {
          const cp = r.classe_predominante;
          const predominante = cp && cp.codigo ? `${cp.codigo} — ${cp.classe}` : "Sem classe predominante";
          const propriedade = Number(r.id_car) === 0 ? "fora de imóveis do CAR" : r.id_car ?? "—";
          const ficha = `${i + 1}. Nascente: ${r.id_planilha}\nPropriedade: ${propriedade}\nCAR: ${r.cod_imovel || "sem car"}\nClasse consultada: ${chave} (${pct(r.selectedClassPercent)}% do raio de 50 m em 2023)\nClasse predominante: ${predominante} (${cp ? pct(cp.percentual) : "—"}%)`;
          return `<article class="appendix-text-card lulc-record-card"><pre>${esc(ficha)}</pre>${linhaDaSerie(r.id_planilha)}</article>`;
        })
        .join("");
    }

    seletor.addEventListener("change", () => {
      escolhida = seletor.value;
      atualizar();
    });
    ranking.addEventListener("click", (evento) => {
      const botao = evento.target.closest("button[data-chave]");
      if (!botao) return;
      escolhida = botao.dataset.chave;
      atualizar();
    });

    atualizar();
  });
  return raiz;
}

function abaTransicoes() {
  const raiz = gradeCarregando("Carregando transições 2018–2023 e dados da planilha...");

  Promise.all([carregarConsultas(), carregarSerie()]).then(([dados, serie]) => {
    if (!dados || !serie) return;
    const grupos = agruparPorTransicao(dados, serie);
    let escolhido = "";
    const opcoes = grupos.map((g) => `<option value="${g.key}">${esc(`${g.label} (${g.items.length})`)}</option>`).join("");
    raiz.className = "grid appendix-grid";
    raiz.innerHTML = `<aside class="side appendix-side"><label>Transições de 2018 para 2023:</label><select>${opcoes}</select><div class="class-ranking-list compact-ranking"></div><p class="muted">${esc(`Variação de cada grupo de classes no raio de 50 m da nascente, entre 2018 e 2023. Entram as nascentes com mudança de pelo menos ${LIMIAR_TRANSICAO_M2} m², o tamanho de um pixel do MapBiomas 10 m.`)}</p><hr>${legendaClasses()}</aside><main class="main appendix-main"><div class="appendix-list-heading"><strong class="titulo-lista"></strong></div><div class="appendix-transition-list"></div></main>`;
    const seletor = raiz.querySelector("select");
    const ranking = raiz.querySelector(".class-ranking-list");
    const tituloLista = raiz.querySelector(".titulo-lista");
    const listaTransicoes = raiz.querySelector(".appendix-transition-list");

    function atualizar() {
      const atual = grupos.find((g) => g.key === escolhido) || grupos[0];
      const itens = (atual && atual.items) || [];
      seletor.value = atual ? atual.key : "";
      ranking.innerHTML = grupos
        .map((g) => `<button class="${atual && atual.key === g.key ? "rank-button active" : "rank-button"}" data-chave="${g.key}">${esc(`${g.label} (${g.items.length})`)}</button>`)
        .join("");
      tituloLista.textContent = `${atual.label}: ${itens.length} nascentes, da maior mudança para a menor.`;
      listaTransicoes.innerHTML = itens
        .map((r, i) => {
          const sinal = r.delta > 0 ? "+" : "−";
          const propriedade = Number(r.id_car) === 0 ? "fora de imóveis do CAR" : `${r.id_car} · ${r.cod_imovel}`;
          return `<article class="appendix-transition-item transicao-item"><div class="transicao-par"><figure><figcaption>2018</figcaption><img src="${imagemDaNascente(r.id_planilha, 2018)}" alt="Nascente ${esc(r.id_planilha)} em 2018" loading="lazy"></figure><figure><figcaption>2023</figcaption><img src="${imagemDaNascente(r.id_planilha, 2023)}" alt="Nascente ${esc(r.id_planilha)} em 2023" loading="lazy"></figure></div><div><p><strong>${esc(`${i + 1}. Nascente:`)}</strong> ${esc(r.id_planilha)}</p><p><strong>Propriedade/CAR:</strong> ${esc(propriedade)}</p><p><strong>${esc(atual.tipo.label)}:</strong> ${esc(`${pct(r.p2018)}% em 2018 → ${pct(r.p2023)}% em 2023`)}</p><p><strong>Variação:</strong> ${esc(`${sinal}${pct(Math.abs(r.p2023 - r.p2018))} pontos percentuais (${sinal}${numeroBR(Math.round(Math.abs(r.delta)))} m²)`)}</p></div></article>`;
        })
        .join("");
    }

    seletor.addEventListener("change", () => {
      escolhido = seletor.value;
      atualizar();
    });
    ranking.addEventListener("click", (evento) => {
      const botao = evento.target.closest("button[data-chave]");
      if (!botao) return;
      escolhido = botao.dataset.chave;
      atualizar();
    });

    atualizar();
  });
  return raiz;
}

function abaMapa() {
  const raiz = elemento(`<div class="grid" style="grid-template-columns:1fr"><main class="main"><div class="map-frame"><iframe class="real-map-iframe" title="Mapa real da APA de Campinas" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${MAPA_URL}"></iframe><div class="map-overlay-title"><b>Mapa real</b><br>APA de Campinas</div></div></main><aside class="side"><label>Mapa real:</label><button>Centralizar APA de Campinas</button><div class="alert"><strong>Camadas previstas:</strong> Nascentes, APA de Campinas, CAR/propriedades, uso e cobertura, indicadores GEE/MapBiomas.</div><p class="muted">Mapa real preservado dentro da caixa do aplicativo. A evolução para camadas reais será feita em passo posterior.</p></aside></div>`);
  raiz.querySelector("button").addEventListener("click", () => window.location.reload());
  return raiz;
}

function abaIdentificacao() {
  const raiz = elemento(`<div class="grid"><aside class="side"><label>ID da Propriedade (CAR):</label><input type="number"><label>ID da Nascente:</label><input type="number" value="1"><p>Nenhuma foto salva para esta nascente.</p></aside><main class="main"><h4>Caracterização Autodeclarada</h4><label>Nome da Nascente:</label><input><label>Responsável/Protetor(a):</label><input><label>Apoiador(a):</label><input><label>Enviar novas fotos:</label><input type="file" multiple><button class="botao-gps">Capturar Latitude e Longitude</button><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label>Latitude:</label><input class="campo-lat" readonly value=""></div><div><label>Longitude:</label><input class="campo-lon" readonly value=""></div></div><pre class="mensagem"></pre><label>Descrição:</label><textarea rows="3"></textarea><label>Oportunidades:</label><textarea rows="3"></textarea><label>Desafios:</label><textarea rows="3"></textarea><button class="botao-salvar">Salvar rascunho local</button></main></div>`);
  const mensagem = raiz.querySelector(".mensagem");
  const campoLat = raiz.querySelector(".campo-lat");
  const campoLon = raiz.querySelector(".campo-lon");
  const avisar = (texto) => {
    mensagem.textContent = texto || `Rascunho local v.${VERSAO}: aguardando preenchimento.`;
  };

  raiz.querySelector(".botao-gps").addEventListener("click", () => {
    if (!navigator.geolocation) return avisar("Geolocalização não suportada pelo navegador.");
    avisar("Capturando...");
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        const lat = posicao.coords.latitude.toFixed(6);
        const lon = posicao.coords.longitude.toFixed(6);
        campoLat.value = lat;
        campoLon.value = lon;
        avisar(`Coordenadas capturadas: ${lat}, ${lon} | Precisão aproximada: ${Math.round(posicao.coords.accuracy)} m`);
      },
      (erro) => avisar("Erro ao capturar latitude e longitude: " + erro.message),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
  raiz.querySelector(".botao-salvar").addEventListener("click", () => avisar(`Rascunho local v.${VERSAO} salvo neste protótipo de interface.`));

  avisar("");
  return raiz;
}

function abaPlataforma() {
  const metas = METAS_ETAPA.map((meta) => `<li>${esc(meta)}</li>`).join("");
  const linhas = CAMADAS_PLATAFORMA.map(
    (c) => `<div>${esc(c.name)}</div><div><strong>${esc(c.current)}</strong><br><span class="muted">${esc(c.status)}</span></div><div>${esc(c.next)}</div>`,
  ).join("");
  return elemento(`<div class="grid"><aside class="side"><label>Modelo escolhido:</label><div class="alert"><strong>Opção 3</strong><br>Aplicativo web moderno com interface responsiva, banco geográfico e API.</div><div class="clarity-box"><strong>Status:</strong> a interface Next.js / React / TypeScript agora consulta o backend FastAPI quando disponível. PostGIS e GEE real continuam isolados para etapas futuras.</div><h5>Guarda-corpos desta etapa</h5><ul>${metas}</ul></aside><main class="main"><h4>Arquitetura em implementação incremental</h4><div class="mini-table"><div class="head">Camada</div><div class="head">${pedacos("Estado na v.", VERSAO)}</div><div class="head">Próximo ponto</div>${linhas}</div><div class="cards"><div class="card"><span class="badge-ok">Conectado agora</span><h5>Frontend + FastAPI</h5><p class="muted">${pedacos("Versão v.", VERSAO, " preserva a base visual e consulta o backend com fallback seguro.")}</p></div><div class="card"><span class="badge-ok">Preservado</span><h5>Estética base</h5><p class="muted">Cores, fonte, abas, mapa dentro da caixa e terminologia central foram mantidos.</p></div><div class="card"><span class="badge-plan">Ainda isolado</span><h5>PostGIS / GEE real</h5><p class="muted">Entram depois, somente com validação técnica e sem risco de custo automático.</p></div></div></main></div>`);
}

function abaInteligenciaAmbiental() {
  const cartoes = INDICADORES.map(
    (ind) => `<div class="card"><span class="badge-plan">Indicador proposto</span><h5>${esc(ind.title)}</h5><div class="metric">${esc(ind.metric)}</div><p class="muted">${esc(ind.text)}</p></div>`,
  ).join("");
  return elemento(`<div class="grid"><aside class="side"><label>Complemento escolhido:</label><div class="alert"><strong>Opção 7</strong><br>Google Earth Engine / MapBiomas como camada de inteligência ambiental.</div><div class="clarity-box"><strong>Dry-run seguro.</strong> A interface monitora o status do GEE, mas não autentica nem executa processamento pago.</div></aside><main class="main"><h4>Google Earth Engine / MapBiomas — desenho da inteligência ambiental</h4><div class="cards">${cartoes}</div><ol><li>Entrada geográfica: nascentes, APA, CAR, buffers e unidades de análise.</li><li>Processamento remoto futuro: Earth Engine consulta MapBiomas somente após validação de credenciais/custos.</li><li>Consolidação: resultados por nascente/propriedade são gravados no PostGIS.</li><li>Exibição: mapa e abas mostram indicadores simples e alertas.</li><li>Validação: campo, fotos, relatos e revisão técnica.</li></ol></main></div>`);
}

function abaSobre() {
  return elemento(`<section><h4>Observatório das Nascentes — APA de Campinas</h4><p>${pedacos("Este aplicativo de código aberto foi desenvolvido no âmbito da tese de doutorado de Henrique Simões de Carvalho Costa. A versão v.", VERSAO, " inicia a implementação da interface proposta em Next.js / React / TypeScript sem alterar a regra de versionamento: mantém 1.2 e incrementa apenas o último número.")}</p><p>Dúvidas e sugestões: henriquesccosta@gmail.com</p></section>`);
}

const MONTAR_ABA = {
  "Buscar por Nascente": abaBuscarNascente,
  "Buscar por Propriedade": abaBuscarPropriedade,
  "Classe Predominante": abaClassePredominante,
  "Transições 2018-2023": abaTransicoes,
  "Mapa": abaMapa,
  "Identificação": abaIdentificacao,
  "Plataforma": abaPlataforma,
  "Inteligência Ambiental": abaInteligenciaAmbiental,
  "Sobre": abaSobre,
};

/* ------------------------------------------------------------------ */
/* Parte de cima da página (muda com o idioma)                          */
/* ------------------------------------------------------------------ */

function cabecalho(idioma) {
  return `<header class="project-header"><img class="project-logo" src="${BASE}/logo-observatorio-nascentes.webp" alt="Logo do Observatório das Nascentes" width="80" height="80"><h2 class="titulo-principal">${pedacos(texto(idioma, "titleLead"), " ")}<span>${texto(idioma, "titleMiddle")}</span><br>${pedacos(texto(idioma, "titleEnd"), " ")}<span>${pedacos("v.", VERSAO, " - APA de Campinas")}</span></h2></header>`;
}

function esbocoCelular(idioma) {
  const idiomas = ["pt", "en", "es"]
    .map((i) => `<button class="${idioma === i ? "language-pill active" : "language-pill"}" data-idioma="${i}">${i.toUpperCase()}</button>`)
    .join("");
  const atalhos = ["Buscar por Nascente", "Buscar por Propriedade", "Mapa"]
    .map((aba) => `<button class="mobile-action-card" data-aba="${aba}"><strong>${nomeAba(idioma, aba)}</strong><span>${texto(idioma, aba === "Mapa" ? "openMap" : "quickSearch")}</span></button>`)
    .join("");
  return `<section class="mobile-light-sketch" aria-label="Esboço claro para celular e tablet"><div><span class="badge-plan">${texto(idioma, "sketchBadge")}</span><h3>${texto(idioma, "sketchTitle")}</h3><p>${texto(idioma, "sketchText")}</p></div><div class="mobile-language-row" aria-label="${texto(idioma, "language")}">${idiomas}<span class="light-mode-pill">${pedacos("☀ ", texto(idioma, "lightMode"))}</span></div><div class="mobile-card-grid">${atalhos}<button class="mobile-action-card" data-aba="Identificação"><strong>${nomeAba(idioma, "Identificação")}</strong><span>${texto(idioma, "fieldMode")}</span></button><button class="mobile-action-card" data-aba="Plataforma"><strong>${nomeAba(idioma, "Plataforma")}</strong><span>${texto(idioma, "savedDraft")}</span></button></div></section>`;
}

function faixaEtapa(idioma) {
  return `<div class="milestone-strip"><strong>${pedacos(texto(idioma, "milestone"), " v.", VERSAO, " —")}</strong>${pedacos(" ", texto(idioma, "milestoneText"))}</div>`;
}

function faixaApi(situacao) {
  const conectada = !!(situacao && situacao.connected === true);
  const conjuntos = situacao && situacao.datasets ? situacao.datasets.datasets : undefined;
  const gee = situacao ? situacao.gee : undefined;
  const nascentes = conjuntos && conjuntos.nascentes_campinas ? conjuntos.nascentes_campinas.feature_count : undefined;
  const car = conjuntos && conjuntos.car ? conjuntos.car.feature_count : undefined;
  return `<div class="backend-strip" aria-live="polite"><span class="${conectada ? "badge-ok" : "badge-plan"}">${conectada ? "Backend conectado" : "Fallback GeoJSON ativo"}</span><strong> API:</strong>${pedacos(" ", conectada ? "FastAPI respondeu normalmente." : "Usando dados estáticos enquanto o backend não responde no navegador.")}<span class="backend-detail">${pedacos(" Nascentes: ", numeroBR(nascentes), " · CAR/propriedades: ", numeroBR(car), " · GEE: ", (gee && gee.mode) || "dry-run", " sem processamento pago.")}</span><span class="backend-detail">${pedacos(" Base da API: ", (situacao && situacao.apiBaseUrl) || API_URL)}</span></div>`;
}

function botoesTopo(idioma) {
  return `<div class="top-actions"><button data-aba="Mapa">${texto(idioma, "openMap")}</button><button data-aba="Plataforma">${texto(idioma, "seePlatform")}</button><button data-aba="Inteligência Ambiental">${texto(idioma, "seeIntelligence")}</button><a class="btn" href="${LINK_BASE_ANTERIOR}">${texto(idioma, "previousBase")}</a></div>`;
}

function barraDeAbas(idioma, abaAtual) {
  const botoes = ABAS.map((a) => `<button class="tabbtn ${abaAtual === a.title ? "active" : ""}" data-aba="${a.title}">${nomeAba(idioma, a.title)}</button>`).join("");
  return `<nav class="tabs" aria-label="${texto(idioma, "tabsLabel")}">${botoes}</nav>`;
}

/* ------------------------------------------------------------------ */
/* Aplicativo                                                           */
/* ------------------------------------------------------------------ */

const app = document.getElementById("app");
const estado = { aba: "Buscar por Nascente", idioma: "pt", situacaoApi: null, telaAba: null };

/* Monta a parte de cima e mantém a aba aberta (com o que já foi digitado nela). */
function desenhar() {
  app.innerHTML =
    cabecalho(estado.idioma) +
    esbocoCelular(estado.idioma) +
    faixaEtapa(estado.idioma) +
    faixaApi(estado.situacaoApi) +
    botoesTopo(estado.idioma) +
    barraDeAbas(estado.idioma, estado.aba);
  app.appendChild(estado.telaAba);
}

function abrirAba(titulo) {
  window.location.hash = encodeURIComponent(titulo);
  if (titulo === estado.aba) return;
  estado.aba = titulo;
  estado.telaAba = MONTAR_ABA[titulo]();
  desenhar();
}

/* Cliques nos botões de idioma, nos atalhos e nas abas. */
app.addEventListener("click", (evento) => {
  const botaoIdioma = evento.target.closest("[data-idioma]");
  if (botaoIdioma && app.contains(botaoIdioma)) {
    estado.idioma = botaoIdioma.dataset.idioma;
    desenhar();
    return;
  }
  const botaoAba = evento.target.closest("[data-aba]");
  if (botaoAba && !estado.telaAba.contains(botaoAba)) abrirAba(botaoAba.dataset.aba);
});

/* Abre a aba indicada no endereço (ex.: .../#Mapa). */
const abaDoEndereco = decodeURIComponent(window.location.hash.replace("#", ""));
if (abaDoEndereco && ABAS.some((a) => a.title === abaDoEndereco)) estado.aba = abaDoEndereco;
estado.telaAba = MONTAR_ABA[estado.aba]();
desenhar();

situacaoDaApi().then((situacao) => {
  estado.situacaoApi = situacao;
  app.querySelector(".backend-strip").outerHTML = faixaApi(situacao);
});
