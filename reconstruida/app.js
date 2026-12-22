/* =====================================================================
   Observatório das Nascentes — APA de Campinas
   Lógica do aplicativo (versão reconstruída da v.1.2.9)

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

/* Pasta onde ficam data/, images/ e o logo, relativa a este index.html.
   Hoje a versão reconstruída fica numa subpasta do site, por isso "..".
   Se ela passar a ser a raiz do site, troque para ".". */
const BASE = "..";

const MAPA_URL = "mapa-camadas.html";
const LINK_BASE_ANTERIOR = "/index_v1_2_3_opcao3_7.html";
const TOTAL_NASCENTES = 1326;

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

/* Carrega data/consultas_nascentes_propriedades.json uma vez só. */
function carregarConsultas() {
  if (!promessaConsultas) {
    promessaConsultas = fetch(`${BASE}/data/consultas_nascentes_propriedades.json`)
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .catch(() => null)
      .then((dados) => {
        if (!dados) promessaConsultas = null; // tenta de novo na próxima aba
        return dados;
      });
  }
  return promessaConsultas;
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
  return Array.from(grupos.values())
    .map((grupo) => ({ ...grupo, cods: Array.from(grupo.cods), count: umPorNascente(grupo.items).length }))
    .sort((a, b) => Number(a.idCar) - Number(b.idCar));
}

/* Acha a propriedade pelo número (id_car) ou pelo código CAR (completo ou parte). */
function acharPropriedade(busca, grupos) {
  const termo = busca.trim().toLowerCase();
  if (!termo) return grupos[0];
  return (
    grupos.find((g) => String(g.idCar).toLowerCase() === termo) ||
    grupos.find((g) => g.cods.some((cod) => cod.toLowerCase() === termo)) ||
    grupos.find((g) => g.cods.some((cod) => cod.toLowerCase().includes(termo)))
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

/* Relevância de um tipo de transição para a nascente: usa a coluna da
   planilha se existir; se não, o maior percentual entre as classes do tipo. */
function relevanciaTransicao(registro, tipo) {
  for (const coluna of tipo.sourceKeys) {
    const valor = registro[coluna];
    if (valor !== null && valor !== undefined && valor !== "" && valor !== 0) return Number(valor) || 1;
  }
  return Math.max(...tipo.codes.map((codigo) => percentualDaClasse(registro, codigo)), 0);
}

/* Para cada tipo de transição, as nascentes com relevância > 0, da maior para a menor. */
function agruparPorTransicao(dados) {
  const registros = umPorNascente(todosRegistros(dados));
  return TIPOS_TRANSICAO.map((tipo) => {
    const items = registros
      .map((registro) => ({ ...registro, transitionScore: relevanciaTransicao(registro, tipo) }))
      .filter((registro) => registro.transitionScore > 0)
      .sort((a, b) => Number(b.transitionScore) - Number(a.transitionScore));
    return { ...tipo, items };
  });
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

/* Faixa com as 8 imagens anuais (2016–2023) de uso e cobertura de uma nascente.
   As imagens são numeradas em sequência: ano 2016 = 1..1326, 2017 = 1327..2652, ... */
function faixaDeAnos(idNascente, compacta = false) {
  const figuras = ANOS_SERIE.map((ano, i) => {
    const arquivo = String(Number(idNascente) + TOTAL_NASCENTES * i).padStart(5, "0");
    return `<figure class="lulc-strip-cell"><figcaption>${ano}</figcaption><img src="${BASE}/images/lulc_2016_2023/${arquivo}.jpg" alt="Uso e cobertura da nascente ${esc(idNascente)} em ${ano}" loading="lazy"></figure>`;
  }).join("");
  return `<div class="${compacta ? "lulc-symmetric-strip compact" : "lulc-symmetric-strip"}">${figuras}</div>`;
}

function linhaDaSerie(idNascente, rotulo) {
  const titulo = rotulo ? `<div class="appendix-row-label">${esc(rotulo)}</div>` : "";
  return `<section class="appendix-lulc-row">${titulo}${faixaDeAnos(idNascente, true)}</section>`;
}

function legendaClasses() {
  const itens = LEGENDA_CLASSES.map(([nome, cor]) => `<li><span class="swatch" style="background:${cor}"></span>${esc(nome)}</li>`).join("");
  return `<div class="legend"><h5>Classes de Uso e Cobertura da Terra</h5><ul>${itens}</ul></div>`;
}

function textoClassePredominante(cp) {
  return cp && cp.codigo ? `${esc(cp.codigo)} — ${esc(cp.classe)} (${esc(cp.percentual)}%)` : "—";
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
    .slice(0, 6)
    .map((c) => `<div>${pedacos(c.codigo, " — ", c.classe)}</div><div>${pedacos(c.percentual, "%")}</div>`)
    .join("");
  return `<div class="appendix-report-panel spring-history-card"><h3>Mudanças de Uso e Cobertura da Terra por Ano</h3>${linhaDaSerie(idNascente)}<div class="appendix-detail-box"><p><strong>Nascente:</strong>${pedacos(" ", idNascente)}</p><p><strong>Propriedade(s):</strong>${pedacos(" ", propriedades)}</p><p><strong>Zona/Subzona:</strong>${pedacos(" ", primeiro.tx_zona || "—", " / ", primeiro.tx_subzona || "—")}</p><p><strong>Classe predominante:</strong>${pedacos(" ")}<!-- -->${textoClassePredominante(primeiro.classe_predominante)}</p></div><div class="mini-table search-result-table appendix-mini-table"><div class="head">Classe</div><div class="head">%</div>${linhasClasses}</div></div>`;
}

/* Painel principal da busca por propriedade. */
function painelPropriedade(busca, dados) {
  if (!dados) return `<div class="placeholder">Carregando dados de propriedades da planilha 0001.xlsx...</div>`;
  const grupos = agruparPorPropriedade(dados);
  const grupo = acharPropriedade(busca, grupos);
  if (!grupo) {
    return `<div class="alert">${pedacos("Informe o número da propriedade (id CAR) ou o código CAR. A planilha contém ", grupos.length, " propriedades/grupos com registros associados por id_car ↔ id da propriedade.")}</div>`;
  }
  const nascentes = umPorNascente(grupo.items);
  const classes = Array.from(
    new Map(grupo.items.map((r) => [(r.classe_predominante && r.classe_predominante.codigo) || "—", (r.classe_predominante && r.classe_predominante.classe) || "—"])).entries(),
  );
  const primeiro = grupo.items[0] || {};
  const linhas = nascentes
    .slice()
    .sort((a, b) => Number(a.id_planilha) - Number(b.id_planilha))
    .slice(0, 60)
    .map((r) => linhaDaSerie(r.id_planilha, `Nascente ${r.id_planilha}`))
    .join("");
  const textoClasses = classes.map(([codigo, classe]) => `${codigo} — ${classe}`).join("; ") || "—";
  return `<div class="appendix-report-panel property-table-panel"><h3>Mudanças de Uso e Cobertura da Terra por Ano</h3><div class="appendix-detail-box"><div class="property-id-card featured"><div class="property-number-large">${pedacos("Propriedade ", grupo.idCar)}</div><div class="car-code-small">${pedacos("CAR: ", grupo.cods.join(", "))}</div></div><p><strong>Registros na planilha:</strong>${pedacos(" ", grupo.items.length, " · ")}<strong>Nascentes associadas:</strong>${pedacos(" ", nascentes.length)}</p><p><strong>Zona/Subzona:</strong>${pedacos(" ", primeiro.tx_zona || "—", " / ", primeiro.tx_subzona || "—")}</p><p><strong>Área do imóvel:</strong>${pedacos(" ", numeroBR(primeiro.area_imovel), " · ")}<strong>Situação/condição:</strong>${pedacos(" ", primeiro.situacao || "—", " / ", primeiro.condicao_i || "—")}</p></div><div class="appendix-row-stack">${linhas}</div><p class="muted">${pedacos("Classes predominantes encontradas neste grupo: ", textoClasses, ".")}</p></div>`;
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
  let busca = "1";
  let dados = null;
  const raiz = elemento(`<div class="grid appendix-grid"><aside class="side appendix-side"><label>Número da Propriedade ou código CAR:</label><input type="text" value="1"><button class="search-primary-button">Buscar propriedade</button><p><strong>Nascente(s) na Propriedade:</strong><br></p><hr>${legendaClasses()}</aside><main class="main appendix-main"></main></div>`);
  const campo = raiz.querySelector("input");
  const botao = raiz.querySelector("button");
  const lista = raiz.querySelector("aside p"); // parágrafo "Nascente(s) na Propriedade"
  const principal = raiz.querySelector("main");

  function atualizar() {
    const grupo = acharPropriedade(busca, agruparPorPropriedade(dados));
    const ids = grupo ? umPorNascente(grupo.items).map((r) => r.id_planilha).join(", ") : "—";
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
          const ficha = `${i + 1}. Nascente: ${r.id_planilha}\nPropriedade: ${r.id_car ?? "—"}\nCAR: ${r.cod_imovel || "sem car"}\nClasse consultada: ${chave} (${r.selectedClassPercent}%)\nClasse predominante: ${predominante} (${(cp && cp.percentual) || "—"}%)`;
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

  carregarConsultas().then((dados) => {
    if (!dados) return;
    const grupos = agruparPorTransicao(dados);
    let escolhido = "";
    const contagem = (chave) => {
      const g = grupos.find((x) => x.key === chave);
      return (g && g.items.length) || 0;
    };
    const opcoes = TIPOS_TRANSICAO.map((t) => `<option value="${t.key}">${pedacos(t.label, " (", contagem(t.key), ")")}</option>`).join("");
    raiz.className = "grid appendix-grid";
    raiz.innerHTML = `<aside class="side appendix-side"><label>Tipos de transição (4):</label><select>${opcoes}</select><div class="class-ranking-list compact-ranking"></div></aside><main class="main appendix-main"><div class="appendix-list-heading"><strong class="titulo-lista"></strong></div><div class="appendix-transition-list"></div></main>`;
    const seletor = raiz.querySelector("select");
    const ranking = raiz.querySelector(".class-ranking-list");
    const tituloLista = raiz.querySelector(".titulo-lista");
    const listaTransicoes = raiz.querySelector(".appendix-transition-list");

    function atualizar() {
      const atual = grupos.find((g) => g.key === escolhido) || grupos[0];
      const itens = (atual && atual.items) || [];
      seletor.value = atual ? atual.key : "";
      ranking.innerHTML = TIPOS_TRANSICAO.map(
        (t) => `<button class="${atual && atual.key === t.key ? "rank-button active" : "rank-button"}" data-chave="${t.key}">${pedacos(t.label, " (", contagem(t.key), ")")}</button>`,
      ).join("");
      tituloLista.innerHTML = pedacos(atual ? atual.label : undefined, ": ", itens.length, " nascentes, separadas conforme as colunas de transições da tabela.");
      listaTransicoes.innerHTML = itens
        .map((r, i) => {
          const arquivo = String(Number(r.id_planilha)).padStart(4, "0");
          return `<article class="appendix-transition-item transition-record-card"><img src="${BASE}/images/transicoes_2018_2023/${arquivo}.png" alt="Transição 2018 a 2023 da nascente ${esc(r.id_planilha)}" loading="lazy"><div><p><strong>${pedacos(i + 1, ". Nascente:")}</strong>${pedacos(" ", r.id_planilha)}</p><p><strong>Propriedade/CAR:</strong>${pedacos(" ", r.id_car ?? "—", " · ", r.cod_imovel || "sem car")}</p><p><strong>Tipo de transição:</strong>${pedacos(" ", atual.label)}</p><p><strong>Percentual/relevância:</strong>${pedacos(" ", r.transitionScore, "%")}</p></div></article>`;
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
