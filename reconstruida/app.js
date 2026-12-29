/* =====================================================================
   Observatório das Nascentes — APA de Campinas
   Lógica do aplicativo (v.1.2.11, a partir da reconstrução da v.1.2.9)

   Não precisa de compilação: basta abrir index.html num servidor web
   (GitHub Pages, por exemplo).

   Arquivos:
     textos.js  -> textos nos 3 idiomas, explicações dos ícones ⓘ e listas fixas
     app.js     -> este arquivo: dados, buscas e montagem das telas
     estilo.css -> visual (CSS da v.1.2.9 + ajustes, modo escuro no fim)
     mapa-camadas.html -> o mapa interativo (Leaflet)
   ===================================================================== */

/* Pasta onde ficam data/, images/ e o logo, relativa à página aberta.
   reconstruida/index.html usa ".."; o index.html da raiz do site define
   window.OBS_BASE = "." antes de carregar este arquivo. */
const BASE = window.OBS_BASE || "..";
const MAPA_URL = window.OBS_MAPA || "mapa-camadas.html";
const LINK_BASE_ANTERIOR = window.OBS_ANTERIOR || "../v1.2.9.html";

const ARQUIVO_CONSULTAS = "data/consultas_nascentes_propriedades_v1_2_10.json"; // planilha 0001 corrigida
const ARQUIVO_SERIE = "data/classes_50m_2016_2023.json"; // área de cada classe por ano, círculo de 50 m
const ARQUIVO_COORDENADAS = "data/nascentes_coord_altitudes.json"; // lat/long e altitudes
const ARQUIVO_FOGO = "data/fogo_2016_2025.json"; // área queimada por nascente e ano (v.1.2.14)
const PASTA_IMAGENS = "images/lulc_relevo_2016_2023"; // <ano>/<nnnn>.webp, 240 px, sem exagero
/* Mudança mínima para contar como transição: 100 m², um pixel do MapBiomas 10 m. */
const LIMIAR_TRANSICAO_M2 = 100;
/* Régua: as imagens têm 801 px de largura no original e 1 m de altitude ocupa
   cos(55°)/0,25 px (vista inclinada a 55°, 0,25 m por pixel). A régua usa o triplo. */
const PX_POR_M_ORIGINAL = Math.cos((55 * Math.PI) / 180) / 0.25;
/* v.1.2.12: as séries usam blocos 3D girando (relevo3d.js). As imagens paradas ficam só como reserva,
   para aparelhos sem WebGL ou se o 3D não carregar. */
const MEIA_LARGURA_3D = 101; // metros da metade da largura de cada quadro 3D (o mesmo valor de relevo3d.js)
const ELEVACAO_REGUA = (40 * Math.PI) / 180; // escala fixa da régua: a dos blocos vistos 40° acima do horizonte
const TEM_WEBGL = (() => {
  try {
    const c = document.createElement("canvas");
    const ctx = c.getContext("webgl2") || c.getContext("webgl");
    if (!ctx) return false;
    ctx.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch (erro) {
    return false;
  }
})();
const usar3d = () => TEM_WEBGL && window.OBS_3D !== false;
const FATOR_REGUA = 3.75; // a régua usa 3,75 vezes a escala vertical das imagens (o triplo + 25%)

/* ------------------------------------------------------------------ */
/* Estado: aba, idioma, tema e o que foi digitado em cada aba           */
/* ------------------------------------------------------------------ */

function lerPreferencia(chave) {
  try {
    return window.localStorage.getItem(chave);
  } catch (e) {
    return null;
  }
}
function gravarPreferencia(chave, valor) {
  try {
    window.localStorage.setItem(chave, valor);
  } catch (e) {
    /* sem armazenamento: a escolha vale só nesta visita */
  }
}

function temaInicial() {
  const salvo = lerPreferencia("obs_tema");
  if (salvo === "claro" || salvo === "escuro") return salvo;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
}

function idiomaInicial() {
  const salvo = lerPreferencia("obs_idioma");
  return ["pt", "en", "es"].includes(salvo) ? salvo : "pt";
}

const estado = {
  aba: "Buscar por Nascente",
  idioma: idiomaInicial(),
  tema: temaInicial(),
  situacaoApi: null,
  telaAba: null,
  campos: { nascente: "1", propriedade: "2", classe: "", transicao: "" },
};

/* ------------------------------------------------------------------ */
/* Utilidades                                                          */
/* ------------------------------------------------------------------ */

/* Protege textos vindos dos dados antes de colocá-los no HTML. */
function esc(valor) {
  if (valor === null || valor === undefined) return "";
  return String(valor).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/* Texto no idioma atual; {chave} é trocado pelos valores dados. */
function t(chave, valores) {
  const tabela = TEXTOS[estado.idioma] || TEXTOS.pt;
  let texto = tabela[chave] !== undefined ? tabela[chave] : TEXTOS.pt[chave] !== undefined ? TEXTOS.pt[chave] : chave;
  if (valores && typeof texto === "string") texto = texto.replace(/\{(\w+)\}/g, (m, k) => (valores[k] !== undefined ? valores[k] : m));
  return texto;
}

const LOCALE = { pt: "pt-BR", en: "en-US", es: "es-ES" };

function num(valor, casas = 0) {
  const n = Number(valor);
  return valor === null || valor === undefined || !Number.isFinite(n) ? "—" : n.toLocaleString(LOCALE[estado.idioma], { maximumFractionDigits: casas });
}
function pct(valor) {
  return num(valor, 1);
}

function nomeClasse(codigo, padrao) {
  const c = CLASSES.find((x) => x.codigo === String(codigo));
  return c ? c[estado.idioma] || c.pt : padrao || String(codigo);
}

function nomeAba(titulo) {
  return (t("tabs") || {})[titulo] || titulo;
}

function situacaoCar(codigo) {
  const s = SITUACAO_CAR[codigo];
  return s ? s[estado.idioma] : codigo || "—";
}

/* Cria um elemento a partir de um trecho de HTML. */
function elemento(html) {
  const molde = document.createElement("template");
  molde.innerHTML = html.trim();
  return molde.content.firstElementChild;
}

/* Ícone ⓘ: mostra a explicação ao passar o mouse, ao focar com o teclado ou ao tocar. */
function info(chave) {
  const texto = (INFO[estado.idioma] || INFO.pt)[chave] || INFO.pt[chave] || "";
  return `<span class="info" tabindex="0" role="button" aria-label="${esc(t("info"))}"><span class="info-i" aria-hidden="true">i</span><span class="info-texto" role="tooltip">${texto}</span></span>`;
}

/* ------------------------------------------------------------------ */
/* Dados                                                                */
/* ------------------------------------------------------------------ */

const promessas = {};
function carregar(arquivo) {
  if (!promessas[arquivo]) {
    promessas[arquivo] = fetch(`${BASE}/${arquivo}`)
      .then((resposta) => (resposta.ok ? resposta.json() : null))
      .catch(() => null)
      .then((dados) => {
        if (!dados) delete promessas[arquivo]; // tenta de novo na próxima vez
        return dados;
      });
  }
  return promessas[arquivo];
}
const carregarConsultas = () => carregar(ARQUIVO_CONSULTAS);
const carregarSerie = () => carregar(ARQUIVO_SERIE);
// as coordenadas chegam junto com o fogo (coordenadas.fogo[id][ano]), porque as séries usam os dois
const carregarCoordenadas = () =>
  Promise.all([carregar(ARQUIVO_COORDENADAS), carregar(ARQUIVO_FOGO)]).then(([c, fogo]) => {
    if (c) c.fogo = (fogo && fogo.nascentes) || {};
    return c;
  });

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

/* Agrupa os registros por propriedade (id_car). As nascentes fora de
   qualquer imóvel do CAR (id_car 0) ficam no fim da lista. */
function agruparPorPropriedade(dados) {
  const grupos = new Map();
  for (const registro of todosRegistros(dados)) {
    const chave = String(registro.id_car ?? 0);
    if (!grupos.has(chave)) grupos.set(chave, { key: chave, idCar: registro.id_car ?? 0, cods: new Set(), items: [] });
    const grupo = grupos.get(chave);
    grupo.cods.add(registro.cod_imovel || "sem car");
    grupo.items.push(registro);
  }
  return Array.from(grupos.values())
    .map((grupo) => ({ ...grupo, cods: Array.from(grupo.cods), semCar: Number(grupo.idCar) === 0 }))
    .sort((a, b) => Number(a.semCar) - Number(b.semCar) || Number(a.idCar) - Number(b.idCar));
}

/* Acha a propriedade pelo número (id_car), pelo código CAR (completo ou parte)
   ou por "sem car". Um número procura só o número da propriedade. */
function acharPropriedade(busca, grupos) {
  const termo = String(busca || "").trim().toLowerCase();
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
      const chave = String(classe.codigo);
      if (!classes.has(chave)) classes.set(chave, { key: chave, codigo: chave, items: [] });
      classes.get(chave).items.push({ ...registro, selectedClassPercent: Number(classe.percentual || 0) });
    }
  }
  return Array.from(classes.values()).sort((a, b) => b.items.length - a.items.length);
}

/* Área (m²) de um grupo de classes numa nascente, num ano. */
function areaDoGrupo(serie, idNascente, ano, codigos) {
  const doAno = (((serie && serie.nascentes) || {})[String(idNascente)] || {})[String(ano)] || {};
  return codigos.reduce((total, codigo) => total + Number(doAno[codigo] || 0), 0);
}

/* Transições de 2018 para 2023 no círculo de 50 m: para cada grupo de classes,
   as nascentes em que o grupo ganhou ou perdeu pelo menos LIMIAR_TRANSICAO_M2. */
function agruparPorTransicao(dados, serie) {
  const registros = umPorNascente(todosRegistros(dados));
  const area = Number((dados && dados.area_buffer_m2) || 7854);
  const grupos = [];
  for (const tipo of TIPOS_TRANSICAO) {
    const variacoes = registros.map((registro) => {
      const a2018 = areaDoGrupo(serie, registro.id_planilha, 2018, tipo.codes);
      const a2023 = areaDoGrupo(serie, registro.id_planilha, 2023, tipo.codes);
      return { ...registro, delta: a2023 - a2018, p2018: (a2018 / area) * 100, p2023: (a2023 / area) * 100 };
    });
    grupos.push({ key: `${tipo.key}-ganho`, tipo, sentido: "gain", items: variacoes.filter((r) => r.delta >= LIMIAR_TRANSICAO_M2).sort((a, b) => b.delta - a.delta) });
    grupos.push({ key: `${tipo.key}-perda`, tipo, sentido: "loss", items: variacoes.filter((r) => r.delta <= -LIMIAR_TRANSICAO_M2).sort((a, b) => a.delta - b.delta) });
  }
  return grupos;
}
function nomeGrupoTransicao(g) {
  return `${g.tipo[estado.idioma] || g.tipo.pt} — ${t(g.sentido)}`;
}

/* ------------------------------------------------------------------ */
/* API (FastAPI). No site publicado ela não existe; o app usa data/.    */
/* ------------------------------------------------------------------ */

async function pedirJson(url) {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${url}`);
  return resposta.json();
}

async function situacaoDaApi() {
  const base = API_URL.replace(/\/$/, "");
  /* Num site publicado (https), o navegador bloqueia o endereço local da API:
     não adianta tentar. */
  if (window.location.protocol === "https:" && /127\.0\.0\.1|localhost/.test(base)) {
    return { connected: false, apiBaseUrl: base, datasets: STATUS_ESTATICO };
  }
  try {
    const [health, datasets] = await Promise.all([pedirJson(`${base}/health`), pedirJson(`${base}/datasets/status`)]);
    return { connected: true, apiBaseUrl: base, health, datasets };
  } catch (erro) {
    return { connected: false, apiBaseUrl: base, datasets: STATUS_ESTATICO };
  }
}

/* ------------------------------------------------------------------ */
/* Pedaços de tela reaproveitados                                       */
/* ------------------------------------------------------------------ */

/* Endereço da imagem de uma nascente num ano: <pasta>/<ano>/<nnnn>.webp */
function imagemDaNascente(idNascente, ano) {
  return `${BASE}/${PASTA_IMAGENS}/${ano}/${String(Number(idNascente)).padStart(4, "0")}.webp`;
}

/* Todos os quadros 3D têm a mesma proporção (101 x 112, a da vista de frente); quem define é o CSS. */
const proporcao3d = () => "";

/* ---- Seletor de visão (2D, 3D, Panorâmica), no topo das abas com nascentes; vale para todas ---- */
const ABAS_COM_NASCENTES = ["Buscar por Nascente", "Buscar por Propriedade", "Classe Predominante", "Transições 2018-2023"];
const visaoAtual = () => (window.Relevo3D ? window.Relevo3D.visao : window.OBS_3D_VISAO || "2d");
/* Exagero vertical (v.1.2.15): 1× é a escala real; vale para todas as abas e para o painel do mapa. */
const EXAGEROS = [1, 1.5, 2, 3];
const exageroAtual = () => Number(window.Relevo3D ? window.Relevo3D.exagero : window.OBS_3D_EXAGERO || 1);
function controleVisao() {
  if (!usar3d()) return "";
  const v = visaoAtual(), x = exageroAtual();
  const botao = (chave, rotulo) => `<button type="button" class="botao-visao" data-visao="${chave}" aria-pressed="${v === chave}">${esc(rotulo)}</button>`;
  const botaoX = (e) => `<button type="button" class="botao-visao botao-exagero" data-exagero="${e}" aria-pressed="${x === e}">${esc(num(e, 1))}×</button>`;
  return `<div class="controle-visao"><span class="grupo-visao" role="group" aria-label="${esc(t("visao"))}"><span class="rotulo-visao">${esc(t("visao"))}</span>${botao("2d", t("v2d"))}${botao("3d", t("v3d"))}${botao("panoramica", t("vPan"))}${info("visao")}</span><span class="grupo-visao" role="group" aria-label="${esc(t("exagero"))}"><span class="rotulo-visao"><span class="rotulo-longo">${esc(t("exagero"))}</span><span class="rotulo-curto" aria-hidden="true">${esc(t("exageroCurto"))}</span></span>${EXAGEROS.map(botaoX).join("")}${info("exagero")}</span><span class="dica-arraste">${esc(t("dragHint"))}</span></div>`;
}
function marcarVisao(v) {
  document.querySelectorAll("[data-visao]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.visao === v)));
}
function marcarExagero(x) {
  document.querySelectorAll("[data-exagero]").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.exagero) === Number(x))));
}

/* ---- Fogo: selo com a área queimada sob o ano (só nos anos com fogo) ---- */
const areaTexto = (m2) => (m2 >= 1000 ? `${num(m2 / 10000, 2)} ha` : `${num(m2, 0)} m²`);
const ICONE_FOGO = `<svg width="9" height="11" viewBox="0 0 10 12" aria-hidden="true"><path d="M5 0c1 3 4.2 4.3 4.2 7.6A4.2 4.2 0 0 1 .8 7.6C.8 5.6 2.3 4.4 2.9 3c.5 1.4 1.4 2 2 2.5C5.5 4 5.6 2 5 0z" fill="currentColor"/></svg>`;
function seloFogo(coordenadas, idNascente, ano) {
  const e = coordenadas && coordenadas.fogo && coordenadas.fogo[String(Number(idNascente))] ? coordenadas.fogo[String(Number(idNascente))][String(ano)] : null;
  if (!e) return "";
  const titulo = t("fireBadgeTitle", { ano, a: areaTexto(e.circulo_100m_m2), b: areaTexto(e.app_50m_m2) });
  return `<span class="selo-fogo" title="${esc(titulo)}" aria-label="${esc(titulo)}">${ICONE_FOGO}${esc(areaTexto(e.circulo_100m_m2))}</span>`;
}

/* Ângulo da inclinação do terreno na nascente, desenhado de verdade (sem exagero). */
function anguloSvg(graus) {
  const L = 46, r = 18, a = (graus * Math.PI) / 180, x0 = 4, y0 = 30;
  const x1 = x0 + L * Math.cos(a), y1 = y0 - L * Math.sin(a), xa = x0 + r * Math.cos(a), ya = y0 - r * Math.sin(a);
  return `<svg class="angulo-svg" width="96" height="36" viewBox="0 0 96 36" role="img" aria-label="${esc(t("slopeAria", { g: num(graus, 1) }))}"><path d="M${x0},${y0}H${x0 + L + 4}" class="angulo-base"/><path d="M${x0},${y0}L${x1.toFixed(1)},${y1.toFixed(1)}" class="angulo-lado"/><path d="M${x0 + r},${y0}A${r},${r} 0 0 0 ${xa.toFixed(1)},${ya.toFixed(1)}" class="angulo-arco"/><text x="${x0 + L + 8}" y="${y0 - 3}" class="regua-texto">${esc(num(graus, 0))}°</text></svg>`;
}

/* Um ano de uma nascente: bloco 3D girando ou, sem 3D, a imagem parada. */
function quadroDoAno(idNascente, ano, dado) {
  const rotulo = esc(`${t("springN", { id: idNascente })} — ${ano}`);
  const imagem = imagemDaNascente(idNascente, ano);
  return usar3d()
    ? `<canvas class="c3d" data-nascente="${Number(idNascente)}" data-ano="${ano}" data-img="${imagem}" width="1" height="1" role="img" aria-label="${rotulo}"${proporcao3d(dado)}></canvas>`
    : `<img src="${imagem}" alt="${rotulo}" loading="lazy">`;
}

/* Sequência de 2016 a 2023 com a régua de altitudes no fim (à direita). */
function serieDeAnos(idNascente, coordenadas, compacta = true) {
  const dado = coordenadas && coordenadas.nascentes ? coordenadas.nascentes[String(Number(idNascente))] : null;
  const figuras = ANOS_SERIE.map((ano) => `<figure class="lulc-strip-cell"><figcaption>${ano}${seloFogo(coordenadas, idNascente, ano)}</figcaption>${quadroDoAno(idNascente, ano, dado)}</figure>`).join("");
  const inclinacao = dado && dado.inclinacao != null ? `<div class="regua-inclinacao">${anguloSvg(dado.inclinacao)}${info("inclinacao")}</div>` : "";
  const regua = dado
    ? `<div class="regua" data-alto="${dado.alto}" data-baixo="${dado.baixo}" data-nascente="${dado.nascente}"><div class="regua-topo">${info("regua")}</div><svg class="regua-svg" aria-hidden="true"></svg>${inclinacao}</div>`
    : "";
  return `<div class="serie"><div class="${compacta ? "lulc-symmetric-strip compact" : "lulc-symmetric-strip"}">${figuras}</div>${regua}</div>`;
}

function linhaDaSerie(idNascente, coordenadas, rotulo) {
  const titulo = rotulo ? `<div class="appendix-row-label">${esc(rotulo)}</div>` : "";
  return `<section class="appendix-lulc-row">${titulo}${serieDeAnos(idNascente, coordenadas, true)}</section>`;
}

/* Desenha (ou redesenha) as réguas dentro de um elemento, na escala das imagens ao lado.
   Só redesenha uma régua quando a largura da imagem mudou (listas longas têm centenas). */
function desenharReguas(raiz, forcar = false) {
  const reguas = raiz.classList && raiz.classList.contains("regua") ? [raiz] : raiz.querySelectorAll(".regua");
  for (const regua of reguas) {
    const quadro = regua.parentElement.querySelector(".lulc-strip-cell canvas, .lulc-strip-cell img");
    const largura = quadro && quadro.clientWidth ? quadro.clientWidth : 90;
    const em3d = quadro && quadro.tagName === "CANVAS";
    const chave = `${largura}${em3d ? "c" : "i"}`;
    if (!forcar && regua.dataset.largura === chave) continue;
    regua.dataset.largura = chave;
    // px por metro: escala fixa, igual para todas as nascentes (3,75 vezes a escala vertical dos blocos vistos a 40°);
    // não muda quando os blocos giram ou inclinam, para dar para comparar o desnível de uma nascente com o de outra
    const k = em3d
      ? FATOR_REGUA * Math.cos(ELEVACAO_REGUA) * (largura / (2 * MEIA_LARGURA_3D))
      : FATOR_REGUA * PX_POR_M_ORIGINAL * (largura / 801);
    const alto = Number(regua.dataset.alto), baixo = Number(regua.dataset.baixo), nasc = Number(regua.dataset.nascente);
    const topo = 10, x = 12, W = 116, xd = 70; // xd: chave da diferença, à direita dos números
    const y = (z) => topo + (alto - z) * k;
    const yBaixo = Math.max(y(baixo), topo + 2);
    // rótulos: na ordem real (o mais alto sempre em cima), afastados para não se sobreporem
    const rotulos = [
      { y: y(alto), texto: `${alto} m`, titulo: t("rulerHigh") },
      { y: y(nasc), texto: `${nasc} m`, titulo: t("rulerSpring") },
      { y: yBaixo, texto: `${baixo} m`, titulo: t("rulerLow") },
    ];
    for (let i = 1; i < rotulos.length; i++) rotulos[i].ly = Math.max(rotulos[i].y, (rotulos[i - 1].ly ?? rotulos[i - 1].y) + 13);
    rotulos[0].ly = rotulos[0].y;
    const H = Math.ceil(Math.max(yBaixo, rotulos[2].ly) + 10);
    const tri = (yc, cima) =>
      cima
        ? `<polygon points="${x - 6},${yc + 4} ${x + 6},${yc + 4} ${x},${yc - 7}" class="regua-alto"/>`
        : `<polygon points="${x - 6},${yc - 4} ${x + 6},${yc - 4} ${x},${yc + 7}" class="regua-baixo"/>`;
    const svg = regua.querySelector("svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.innerHTML =
      `<line x1="${x}" y1="${y(alto)}" x2="${x}" y2="${yBaixo}" class="regua-linha"/>` +
      rotulos.map((r) => `<line x1="${x + 7}" y1="${r.y}" x2="${x + 14}" y2="${r.ly}" class="regua-guia"/><text x="${x + 17}" y="${r.ly + 4}" class="regua-texto"><title>${esc(r.titulo)}</title>${esc(r.texto)}</text>`).join("") +
      tri(y(alto), true) +
      tri(yBaixo, false) +
      `<circle cx="${x}" cy="${y(nasc)}" r="4.5" class="regua-nasc-borda"/><circle cx="${x}" cy="${y(nasc)}" r="3" class="regua-nasc"/>` +
      // diferença: uma chave do ponto mais alto ao mais baixo, com o valor ao lado (sem a palavra)
      `<path d="M${xd - 4},${y(alto)} H${xd} V${yBaixo} H${xd - 4}" class="regua-chave"/>` +
      `<text x="${xd + 5}" y="${(y(alto) + yBaixo) / 2 + 5}" class="regua-dif"><title>${esc(t("rulerDiff"))}</title>${esc(num(alto - baixo))} m</text>`;
  }
}

/* Redesenha as réguas quando o tamanho da tela muda. */
const observadorReguas = "ResizeObserver" in window ? new ResizeObserver((entradas) => entradas.forEach((e) => desenharReguas(e.target))) : null;
function prepararReguas(raiz) {
  const pronto = () => {
    desenharReguas(raiz);
    if (observadorReguas) observadorReguas.observe(raiz);
  };
  // espera as imagens terem tamanho; ao carregar a 1ª imagem de cada série, confere só a régua dela
  requestAnimationFrame(() => requestAnimationFrame(pronto));
  raiz.querySelectorAll(".serie").forEach((serie) => {
    const regua = serie.querySelector(".regua");
    const img = serie.querySelector(".lulc-strip-cell img");
    if (regua && img) img.addEventListener("load", () => desenharReguas(regua), { once: true });
    // no 3D, o quadro muda de altura quando os dados chegam; a largura (que dá a escala) não muda
  });
}

function legendaClasses() {
  const itens = CLASSES.map((c) => `<li><span class="swatch" style="background:${c.cor}"></span>${esc(c[estado.idioma] || c.pt)}</li>`).join("");
  return `<div class="legend"><h5>${esc(t("legendTitle"))} ${info("legenda")}</h5><ul>${itens}</ul></div>`;
}

function textoClasse(cp) {
  return cp && cp.codigo ? `${esc(cp.codigo)} — ${esc(nomeClasse(cp.codigo, cp.classe))} (${pct(cp.percentual)}%)` : "—";
}

function zonasDe(registros) {
  return Array.from(new Set(registros.map((r) => `${r.tx_zona || "—"} / ${r.tx_subzona || "—"}`))).join("; ");
}

function linkMapa(lat, lon) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
}

/* Painel principal da busca por nascente. */
function painelNascente(idNascente, dados, coordenadas) {
  if (!dados) return `<div class="placeholder">${esc(t("loading"))}</div>`;
  const registros = todosRegistros(dados).filter((r) => String(r.id_planilha) === String(Number(idNascente)));
  if (!registros.length) return `<div class="alert">${esc(t("springNotFound", { id: idNascente }))}</div>`;
  const primeiro = registros[0];
  const propriedades = Array.from(new Set(registros.map((r) => (Number(r.id_car) === 0 ? t("noCar") : r.cod_imovel)))).join(", ");
  const linhasClasses = (primeiro.classes_mapbiomas || [])
    .map((c) => `<div>${esc(c.codigo)} — ${esc(nomeClasse(c.codigo, c.classe))}</div><div>${pct(c.percentual)}% (${num(Math.round(c.area_m2))} m²)</div>`)
    .join("");
  const dado = coordenadas && coordenadas.nascentes ? coordenadas.nascentes[String(Number(idNascente))] : null;
  const linhaCoord = dado
    ? `<p><strong>${esc(t("coords"))}</strong> ${dado.lat.toFixed(6)}, ${dado.lon.toFixed(6)} · <a href="${linkMapa(dado.lat, dado.lon)}" target="_blank" rel="noopener">${esc(t("openOsm"))}</a> · <a href="#Mapa" data-ver-no-mapa="${esc(Number(idNascente))}">${esc(t("openOurMap"))}</a> ${info("coordenadas")}</p><p><strong>${esc(t("altitudes"))}</strong> ${esc(t("altitudesText", { z: dado.nascente, a: dado.alto, b: dado.baixo }))}</p>`
    : "";
  const linhaIncl =
    dado && dado.inclinacao != null
      ? `<p><strong>${esc(t("slope"))}</strong> ${esc(t("slopeText", { g: num(dado.inclinacao, 1), p: num(dado.inclinacao_pct, 0), d: (t("dirNames") || {})[dado.desce_para] || dado.desce_para }))} ${info("inclinacao")}</p>`
      : "";
  const fogoN = coordenadas && coordenadas.fogo ? coordenadas.fogo[String(Number(idNascente))] : null;
  const linhaFogo = `<p><strong>${esc(t("fireLine"))}</strong> ${
    fogoN
      ? Object.keys(fogoN).sort().map((ano) => esc(t("fireYear", { ano, a: areaTexto(fogoN[ano].circulo_100m_m2), b: areaTexto(fogoN[ano].app_50m_m2) }))).join("; ")
      : esc(t("fireNone"))
  } ${info("fogo")}</p>`;
  const linhaCorrigir = `<p><button type="button" class="link-corrigir" data-corrigir="existencia" data-nascente="${esc(Number(idNascente))}">⚑ ${esc(f("corr").perguntaNascente)}</button></p>`;
  return `<div class="appendix-report-panel spring-history-card"><h3>${esc(t("seriesTitle"))} ${info("imagens")}</h3>${linhaDaSerie(idNascente, coordenadas)}<div class="appendix-detail-box"><p><strong>${esc(t("springLabel"))}</strong> ${esc(primeiro.id_planilha)}</p>${linhaCoord}${linhaIncl}${linhaFogo}${linhaCorrigir}<p><strong>${esc(t("properties"))}</strong> ${esc(propriedades)} ${info("propriedade")}</p><p><strong>${esc(t("zone"))}</strong> ${esc(primeiro.tx_zona || "—")} / ${esc(primeiro.tx_subzona || "—")} ${info("zona")}</p><p><strong>${esc(t("predominant"))}</strong> ${textoClasse(primeiro.classe_predominante)}</p></div><div class="mini-table search-result-table appendix-mini-table"><div class="head">${esc(t("classIn2023"))}</div><div class="head">${esc(t("shareOf50"))} ${info("classes")}</div>${linhasClasses}</div></div>`;
}

/* Painel principal da busca por propriedade. */
function painelPropriedade(busca, dados, coordenadas) {
  if (!dados) return `<div class="placeholder">${esc(t("loading"))}</div>`;
  const grupos = agruparPorPropriedade(dados);
  const grupo = acharPropriedade(busca, grupos);
  if (!grupo) {
    const comCar = grupos.filter((g) => !g.semCar);
    return `<div class="alert">${esc(t("propertyNotFound", { b: String(busca).trim(), n: comCar.length, min: comCar[0].idCar, max: comCar[comCar.length - 1].idCar }))}</div>`;
  }
  const nascentes = umPorNascente(grupo.items).sort((a, b) => Number(a.id_planilha) - Number(b.id_planilha));
  const linhas = nascentes
    .slice(0, 60)
    .map((r) => linhaDaSerie(r.id_planilha, coordenadas, t("springN", { id: r.id_planilha })))
    .join("");
  const titulo = `<h3>${esc(t("seriesTitle"))} ${info("imagens")}</h3>`;
  if (grupo.semCar) {
    return `<div class="appendix-report-panel property-table-panel">${titulo}<div class="appendix-detail-box"><div class="property-id-card featured"><div class="property-number-large">${esc(t("noCarTitle"))}</div><div class="car-code-small">${esc(t("noCarSub"))}</div></div><p><strong>${esc(t("springsCount"))}</strong> ${nascentes.length}${nascentes.length > 60 ? ` ${esc(t("first60"))}` : ""}</p></div><div class="appendix-row-stack">${linhas}</div></div>`;
  }
  const primeiro = grupo.items[0] || {};
  const classes = Array.from(new Set(grupo.items.map((r) => (r.classe_predominante ? `${r.classe_predominante.codigo} — ${nomeClasse(r.classe_predominante.codigo, r.classe_predominante.classe)}` : "—"))));
  return `<div class="appendix-report-panel property-table-panel">${titulo}<div class="appendix-detail-box"><div class="property-id-card featured"><div class="property-number-large">${esc(t("property", { n: grupo.idCar }))} ${info("propriedade")}</div><div class="car-code-small">${esc(t("car", { c: grupo.cods.join(", ") }))}</div></div><p><strong>${esc(t("records"))}</strong> ${grupo.items.length} · <strong>${esc(t("linkedSprings"))}</strong> ${nascentes.length}</p><p><strong>${esc(t("zonesOfSprings"))}</strong> ${esc(zonasDe(grupo.items))} ${info("zona")}</p><p><strong>${esc(t("areaCar"))}</strong> ${num(primeiro.num_area)} ha · <strong>${esc(t("status"))}</strong> ${esc(situacaoCar(primeiro.situacao))} / ${esc(primeiro.condicao_i || "—")}</p></div><div class="appendix-row-stack">${linhas}</div><p class="muted">${esc(t("predominantInGroup", { l: classes.join("; ") }))}</p></div>`;
}

function gradeCarregando() {
  return elemento(`<div class="grid"><aside class="side">${legendaClasses()}</aside><main class="main"><div class="placeholder">${esc(t("loading"))}</div></main></div>`);
}

/* ------------------------------------------------------------------ */
/* Abas. Cada função monta a aba; o que foi digitado fica em estado.campos */
/* ------------------------------------------------------------------ */

function abaBuscarNascente() {
  let dados = null, coordenadas = null;
  const raiz = elemento(`<div class="grid appendix-grid"><aside class="side appendix-side"><label for="campo-nascente">${esc(t("springId"))}</label><input id="campo-nascente" type="number" min="1" max="1326" value="${esc(estado.campos.nascente)}"><button class="search-primary-button">${esc(t("searchSpring"))}</button><p><strong>${esc(t("properties"))}</strong></p><div class="property-stack"></div><hr>${legendaClasses()}</aside><main class="main appendix-main"></main></div>`);
  const campo = raiz.querySelector("input");
  const pilha = raiz.querySelector(".property-stack");
  const principal = raiz.querySelector("main");

  function atualizar() {
    const id = estado.campos.nascente;
    const registros = todosRegistros(dados).filter((r) => String(r.id_planilha) === String(Number(id)));
    const porPropriedade = Array.from(new Map(registros.map((r) => [String(r.id_car ?? 0), r])).values());
    pilha.innerHTML = porPropriedade.length
      ? porPropriedade
          .map((r) =>
            Number(r.id_car) === 0
              ? `<div class="property-id-card"><div class="property-number-large">${esc(t("noCar"))}</div></div>`
              : `<div class="property-id-card"><div class="property-number-large">${esc(t("property", { n: r.id_car }))}</div><div class="car-code-small">${esc(t("car", { c: r.cod_imovel }))}</div></div>`,
          )
          .join("")
      : `<span class="appendix-blue-value">—</span>`;
    principal.innerHTML = painelNascente(id, dados, coordenadas);
    prepararReguas(principal);
  }

  campo.addEventListener("input", () => {
    estado.campos.nascente = campo.value;
    atualizar();
  });
  atualizar();
  Promise.all([carregarConsultas(), carregarCoordenadas()]).then(([d, c]) => {
    dados = d;
    coordenadas = c;
    atualizar();
  });
  return raiz;
}

function abaBuscarPropriedade() {
  let dados = null, coordenadas = null;
  const raiz = elemento(`<div class="grid appendix-grid"><aside class="side appendix-side"><label for="campo-propriedade">${esc(t("propertyField"))} ${info("propriedadeBusca")}</label><input id="campo-propriedade" type="text" value="${esc(estado.campos.propriedade)}" placeholder="${esc(t("propertyPlaceholder"))}"><button class="search-primary-button">${esc(t("searchProperty"))}</button><p class="lista-nascentes"></p><hr>${legendaClasses()}</aside><main class="main appendix-main"></main></div>`);
  const campo = raiz.querySelector("input");
  const lista = raiz.querySelector(".lista-nascentes");
  const principal = raiz.querySelector("main");

  function atualizar() {
    const grupo = dados ? acharPropriedade(estado.campos.propriedade, agruparPorPropriedade(dados)) : null;
    const ids = grupo ? umPorNascente(grupo.items).map((r) => Number(r.id_planilha)).sort((a, b) => a - b).join(", ") : "—";
    lista.innerHTML = `<strong>${esc(t("springsInProperty"))}</strong><br>${esc(ids)}`;
    principal.innerHTML = painelPropriedade(estado.campos.propriedade, dados, coordenadas);
    prepararReguas(principal);
  }

  campo.addEventListener("input", () => {
    estado.campos.propriedade = campo.value;
    atualizar();
  });
  atualizar();
  Promise.all([carregarConsultas(), carregarCoordenadas()]).then(([d, c]) => {
    dados = d;
    coordenadas = c;
    atualizar();
  });
  return raiz;
}

function abaClassePredominante() {
  const raiz = gradeCarregando();
  Promise.all([carregarConsultas(), carregarCoordenadas()]).then(([dados, coordenadas]) => {
    if (!dados) return;
    const classes = agruparPorClasse(dados);
    const rotulo = (c) => `${c.codigo} — ${nomeClasse(c.codigo)} (${c.items.length})`;
    raiz.className = "grid appendix-grid";
    raiz.innerHTML = `<aside class="side appendix-side"><label for="campo-classe">${esc(t("byClass"))} ${info("classe")}</label><select id="campo-classe">${classes.map((c) => `<option value="${esc(c.key)}">${esc(rotulo(c))}</option>`).join("")}</select><div class="class-ranking-list compact-ranking"></div><hr>${legendaClasses()}</aside><main class="main appendix-main"><div class="appendix-list-heading"><h3>${esc(t("springsWithClass"))} ${info("imagens")}</h3><strong class="titulo-lista"></strong></div><div class="appendix-record-list"></div><button type="button" class="mostrar-mais" hidden></button></main>`;
    const seletor = raiz.querySelector("select");
    const ranking = raiz.querySelector(".class-ranking-list");
    const tituloLista = raiz.querySelector(".titulo-lista");
    const listaRegistros = raiz.querySelector(".appendix-record-list");
    const botaoMais = raiz.querySelector(".mostrar-mais");
    const PAGINA = 20; // fichas por vez: a lista inteira (até 1.033 nascentes) deixava a aba pesada
    let itens = [], atual = null, mostradas = 0;
    const ficha = (r, i) => {
      const cp = r.classe_predominante;
      const texto = [
        `${i + 1}. ${t("cardSpring", { id: r.id_planilha })}`,
        t("cardProperty", { p: Number(r.id_car) === 0 ? t("noCar") : r.id_car }),
        t("cardCar", { c: r.cod_imovel || "sem car" }),
        t("cardClass", { c: `${atual.codigo} — ${nomeClasse(atual.codigo)}`, p: pct(r.selectedClassPercent) }),
        t("cardPred", { c: cp ? `${cp.codigo} — ${nomeClasse(cp.codigo, cp.classe)}` : t("noPred"), p: cp ? pct(cp.percentual) : "—" }),
      ].join("\n");
      return `<article class="appendix-text-card lulc-record-card"><pre>${esc(texto)}</pre>${linhaDaSerie(r.id_planilha, coordenadas)}</article>`;
    };
    function mostrarMais() {
      const fatia = itens.slice(mostradas, mostradas + PAGINA);
      listaRegistros.insertAdjacentHTML("beforeend", fatia.map((r, k) => ficha(r, mostradas + k)).join(""));
      mostradas += fatia.length;
      const faltam = itens.length - mostradas;
      botaoMais.hidden = faltam <= 0;
      botaoMais.textContent = t("showMore", { n: Math.min(PAGINA, faltam), r: faltam });
      prepararReguas(listaRegistros);
    }
    botaoMais.addEventListener("click", mostrarMais);

    function atualizar() {
      atual = classes.find((c) => c.key === estado.campos.classe) || classes[0];
      seletor.value = atual.key;
      ranking.innerHTML = classes
        .slice(0, 9)
        .map((c, i) => `<button class="${c.key === atual.key ? "rank-button active" : "rank-button"}" data-chave="${esc(c.key)}">${esc(`${i + 1}. ${rotulo(c)}`)}</button>`)
        .join("");
      itens = atual.items.slice().sort((a, b) => b.selectedClassPercent - a.selectedClassPercent || Number(a.id_planilha) - Number(b.id_planilha));
      tituloLista.textContent = t("classListTitle", { c: `${atual.codigo} — ${nomeClasse(atual.codigo)}`, n: itens.length });
      listaRegistros.innerHTML = "";
      listaRegistros.scrollTop = 0;
      mostradas = 0;
      mostrarMais();
    }

    seletor.addEventListener("change", () => {
      estado.campos.classe = seletor.value;
      atualizar();
    });
    ranking.addEventListener("click", (evento) => {
      const botao = evento.target.closest("button[data-chave]");
      if (!botao) return;
      estado.campos.classe = botao.dataset.chave;
      atualizar();
    });
    atualizar();
  });
  return raiz;
}

function abaTransicoes() {
  const raiz = gradeCarregando();
  Promise.all([carregarConsultas(), carregarSerie(), carregarCoordenadas()]).then(([dados, serie, coordenadas]) => {
    if (!dados || !serie) return;
    const grupos = agruparPorTransicao(dados, serie);
    raiz.className = "grid appendix-grid";
    raiz.innerHTML = `<aside class="side appendix-side"><label for="campo-transicao">${esc(t("transitionsLabel"))} ${info("transicoes")}</label><select id="campo-transicao">${grupos.map((g) => `<option value="${g.key}">${esc(`${nomeGrupoTransicao(g)} (${g.items.length})`)}</option>`).join("")}</select><div class="class-ranking-list compact-ranking"></div><p class="muted">${esc(t("transitionsNote", { m: LIMIAR_TRANSICAO_M2 }))}</p><hr>${legendaClasses()}</aside><main class="main appendix-main"><div class="appendix-list-heading"><strong class="titulo-lista"></strong> ${info("imagens")}</div><div class="appendix-transition-list"></div></main>`;
    const seletor = raiz.querySelector("select");
    const ranking = raiz.querySelector(".class-ranking-list");
    const tituloLista = raiz.querySelector(".titulo-lista");
    const listaTransicoes = raiz.querySelector(".appendix-transition-list");

    function atualizar() {
      const atual = grupos.find((g) => g.key === estado.campos.transicao) || grupos[0];
      seletor.value = atual.key;
      ranking.innerHTML = grupos
        .map((g) => `<button class="${atual.key === g.key ? "rank-button active" : "rank-button"}" data-chave="${g.key}">${esc(`${nomeGrupoTransicao(g)} (${g.items.length})`)}</button>`)
        .join("");
      tituloLista.textContent = t("transitionsTitle", { g: nomeGrupoTransicao(atual), n: atual.items.length });
      listaTransicoes.innerHTML = atual.items
        .map((r, i) => {
          const sinal = r.delta > 0 ? "+" : "−";
          const propriedade = Number(r.id_car) === 0 ? t("noCar") : `${r.id_car} · ${r.cod_imovel}`;
          return `<article class="appendix-transition-item transicao-item"><div class="transicao-par"><figure><figcaption>2018${seloFogo(coordenadas, r.id_planilha, 2018)}</figcaption>${quadroDoAno(r.id_planilha, 2018, coordenadas && coordenadas.nascentes ? coordenadas.nascentes[String(Number(r.id_planilha))] : null)}</figure><figure><figcaption>2023${seloFogo(coordenadas, r.id_planilha, 2023)}</figcaption>${quadroDoAno(r.id_planilha, 2023, coordenadas && coordenadas.nascentes ? coordenadas.nascentes[String(Number(r.id_planilha))] : null)}</figure></div><div><p><strong>${i + 1}. ${esc(t("trSpring"))}</strong> ${esc(r.id_planilha)}</p><p><strong>${esc(t("trProperty"))}</strong> ${esc(propriedade)}</p><p><strong>${esc(atual.tipo[estado.idioma] || atual.tipo.pt)}:</strong> ${esc(t("trValues", { p1: pct(r.p2018), p2: pct(r.p2023) }))}</p><p><strong>${esc(t("trChange"))}</strong> ${esc(t("trChangeText", { s: sinal, pp: pct(Math.abs(r.p2023 - r.p2018)), m: num(Math.round(Math.abs(r.delta))) }))}</p></div></article>`;
        })
        .join("");
    }

    seletor.addEventListener("change", () => {
      estado.campos.transicao = seletor.value;
      atualizar();
    });
    ranking.addEventListener("click", (evento) => {
      const botao = evento.target.closest("button[data-chave]");
      if (!botao) return;
      estado.campos.transicao = botao.dataset.chave;
      atualizar();
    });
    atualizar();
  });
  return raiz;
}

function enderecoDoMapa() {
  const nascente = estado.mapaNascente ? `&nascente=${encodeURIComponent(estado.mapaNascente)}` : "";
  return `${MAPA_URL}?lang=${estado.idioma}&tema=${estado.tema}${nascente}`;
}

function abaMapa() {
  const raiz = elemento(`<div class="grid" style="grid-template-columns:1fr"><main class="main"><div class="map-frame"><iframe class="real-map-iframe" title="${esc(t("mapReal"))} — ${esc(t("apa"))}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="${enderecoDoMapa()}"></iframe><div class="map-overlay-title"><b>${esc(t("mapReal"))}</b><br>${esc(t("apa"))}</div></div></main><aside class="side"><label>${esc(t("mapLabel"))} ${info("mapa")}</label><button class="botao-centralizar">${esc(t("centerApa"))}</button><div class="alert"><strong>${esc(t("mapLayers"))}</strong> ${esc(t("mapLayersText"))}</div><p class="muted">${esc(t("mapNote"))}</p></aside></div>`);
  const iframe = raiz.querySelector("iframe");
  raiz.querySelector(".botao-centralizar").addEventListener("click", () => {
    estado.mapaNascente = null; // volta para a APA inteira
    iframe.src = enderecoDoMapa(); // recarrega só o mapa, não a página
  });
  return raiz;
}

/* ------------------------------------------------------------------ */
/* Formulários: ficha de campo (aba Identificação) e "Sugerir correção" */
/* Textos em formularios.js. Sem servidor: o envio sai pelo e-mail de   */
/* quem preenche, e uma cópia fica guardada neste aparelho.             */
/* ------------------------------------------------------------------ */

/* Textos de um grupo do formulário no idioma atual (o que faltar vem do português). */
function f(grupo) {
  return Object.assign({}, FORM.pt[grupo], (FORM[estado.idioma] || FORM.pt)[grupo]);
}
function fm(texto, valores) {
  return String(texto).replace(/\{(\w+)\}/g, (x, k) => (valores && valores[k] !== undefined ? valores[k] : x));
}
const rotuloDe = (lista, valor) => (valor ? (lista.find(([v]) => v === valor) || [null, valor])[1] : "—");
const rotulosDe = (lista, valores) => (valores && valores.length ? valores.map((v) => rotuloDe(lista, v)).join(", ") : "—");

/* Termo de participação: texto que abre e fecha, e a caixa de aceite (obrigatória para enviar). */
function blocoTermo(comNome) {
  const tm = f("termo");
  return `<fieldset class="termo"><details><summary>${esc(tm.ler)}</summary><div class="texto-termo">${TERMOS[estado.idioma] || TERMOS.pt}</div></details><label class="caixa"><input type="checkbox" name="aceito"> <span>${esc(tm.aceito)}</span></label>${comNome ? `<label class="caixa"><input type="checkbox" name="nomePublico"> <span>${esc(tm.nomePublico)}</span></label>` : ""}</fieldset>`;
}

function capturarGps(form) {
  const co = f("comum"), aviso = form.querySelector(".aviso-gps");
  if (!navigator.geolocation) { aviso.textContent = co.gpsNao; return; }
  aviso.textContent = co.gpsEspera;
  navigator.geolocation.getCurrentPosition(
    (p) => {
      form.elements.lat.value = p.coords.latitude.toFixed(6);
      form.elements.lon.value = p.coords.longitude.toFixed(6);
      aviso.textContent = fm(co.gpsOk, { p: Math.round(p.coords.accuracy) });
      form.dispatchEvent(new Event("input", { bubbles: true }));
    },
    (e) => { aviso.textContent = fm(co.gpsErro, { e: e.message }); },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
  );
}

/* Cópia local de cada envio (as últimas 50), para nada se perder se o e-mail não sair. */
function guardarEnvio(tipo, assunto, corpo) {
  try {
    const lista = JSON.parse(localStorage.getItem("obs_envios") || "[]");
    lista.push({ quando: new Date().toISOString(), tipo, assunto, corpo });
    localStorage.setItem("obs_envios", JSON.stringify(lista.slice(-50)));
  } catch (erro) { /* sem armazenamento: segue só com o e-mail */ }
}
function enviarPorEmail(tipo, assunto, corpo) {
  guardarEnvio(tipo, assunto, corpo);
  window.location.href = `mailto:${CONTATO_EMAIL}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo.replace(/\n/g, "\r\n"))}`;
}
function copiarTexto(texto) {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texto).catch(() => copiarAntigo(texto));
  return Promise.resolve(copiarAntigo(texto));
}
function copiarAntigo(texto) {
  const area = document.createElement("textarea");
  area.value = texto;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try { document.execCommand("copy"); } catch (erro) { /* o texto continua no formulário */ }
  area.remove();
}
let coordenadasCache = null;
carregarCoordenadas().then((c) => { coordenadasCache = c; });

/* ---- Balão "Sugerir correção" (em todas as abas) ---- */
function balaoCorrecao() {
  const c = f("corr");
  return `<button type="button" class="balao-correcao" data-corrigir="" title="${esc(c.balaoTitulo)}" aria-label="${esc(c.balaoTitulo)}"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor"/><path d="M12 7v5M12 14.5v.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg><span>${esc(c.balao)}</span></button>`;
}

function textoCorrecao(form) {
  const c = f("corr"), co = f("comum"), v = (n) => ((form.elements[n] && form.elements[n].value) || "").trim();
  const tipo = (form.querySelector("input[name=tipo]:checked") || {}).value || "";
  const rotTipo = rotuloDe(c.tipos, tipo);
  const n = v("nascente");
  const atual = n && coordenadasCache && coordenadasCache.nascentes ? coordenadasCache.nascentes[String(Number(n))] : null;
  const L = [`${c.titulo} — Observatório das Nascentes v.${VERSAO}`, "", `${c.oQue} ${rotTipo}`, `${c.nascente}: ${n || "—"}`];
  if (atual) L.push(`${t("coords")} ${atual.lat.toFixed(6)}, ${atual.lon.toFixed(6)} (Observatório)`);
  L.push(`${c.propriedade}: ${v("propriedade") || "—"}`);
  if (tipo === "existencia" || tipo === "posicao") L.push(`${c.comoSabe} ${rotuloDe(c.comoSabeOpcoes, v("como"))}`);
  if (tipo === "posicao") L.push(`${c.ondeEsta} ${v("lat") || "—"}, ${v("lon") || "—"}`);
  const fotos = Array.from((form.elements.fotos && form.elements.fotos.files) || []).map((a) => a.name).join(", ");
  L.push("", `${c.descricao}:`, v("descricao") || "—", "", `${c.fotos}: ${fotos || "—"}`, `${c.nome}: ${v("nome") || "—"}`, `${c.emailTel}: ${v("contato") || "—"}`, "", `${f("termo").aceito} ${co.sim}`, `${new Date().toLocaleString(LOCALE[estado.idioma])} · ${location.href.split("#")[0]}`);
  return { assunto: fm(c.assunto, { tipo: rotTipo, n: n || "—" }), corpo: L.join("\n") };
}

function abrirCorrecao(contexto = {}) {
  const c = f("corr"), co = f("comum");
  const anterior = document.querySelector("dialog.dialogo-form");
  if (anterior) anterior.remove();
  let nasc = contexto.nascente;
  if (nasc === undefined || nasc === "") nasc = estado.aba === "Buscar por Nascente" ? estado.campos.nascente : estado.aba === "Mapa" && estado.mapaNascente ? estado.mapaNascente : "";
  const prop = contexto.propriedade !== undefined ? contexto.propriedade : estado.aba === "Buscar por Propriedade" ? estado.campos.propriedade : "";
  const cartoes = c.tipos.map(([v, r]) => `<label class="opcao-cartao"><input type="radio" name="tipo" value="${v}"${contexto.tipo === v ? " checked" : ""}> <span>${esc(r)}</span></label>`).join("");
  const comoSabe = c.comoSabeOpcoes.map(([v, r]) => `<option value="${v}">${esc(r)}</option>`).join("");
  const d = document.createElement("dialog");
  d.className = "dialogo-form";
  d.setAttribute("aria-labelledby", "titulo-correcao");
  d.innerHTML = `<form class="form-obs" novalidate data-tipo="${esc(contexto.tipo || "")}">
    <div class="dialogo-topo"><h3 id="titulo-correcao">${esc(c.titulo)}</h3><button type="button" class="fechar-dialogo" aria-label="${esc(co.fechar)}">×</button></div>
    <p>${esc(c.intro)}</p>
    <fieldset><legend>${esc(c.oQue)}</legend><div class="opcoes-cartoes">${cartoes}</div></fieldset>
    <div class="linha-2"><label>${esc(c.nascente)}<input name="nascente" type="number" min="1" max="1326" value="${esc(nasc || "")}"></label><label>${esc(c.propriedade)}<input name="propriedade" value="${esc(prop || "")}"></label></div>
    <label class="so-existencia-posicao">${esc(c.comoSabe)}<select name="como"><option value=""></option>${comoSabe}</select></label>
    <fieldset class="so-posicao"><legend>${esc(c.ondeEsta)}</legend><p class="muted">${esc(c.ondeDica)}</p><button type="button" class="botao-gps-form">${esc(co.gps)}</button><div class="linha-2"><label>${esc(co.lat)}<input name="lat" inputmode="decimal" placeholder="-22.80"></label><label>${esc(co.lon)}<input name="lon" inputmode="decimal" placeholder="-46.95"></label></div><p class="aviso-gps muted" aria-live="polite"></p></fieldset>
    <label>${esc(c.descricao)}<textarea name="descricao" rows="4" placeholder="${esc(c.descricaoDica)}"></textarea></label>
    <label>${esc(c.fotos)}<input name="fotos" type="file" accept="image/*" multiple></label>
    <fieldset><legend>${esc(c.contato)}</legend><div class="linha-2"><label>${esc(c.nome)}<input name="nome" autocomplete="name"></label><label>${esc(c.emailTel)}<input name="contato" autocomplete="email"></label></div></fieldset>
    ${blocoTermo(false)}
    <p class="erro-form" role="alert"></p>
    <div class="acoes-form"><button type="button" class="botao-primario enviar-email">${esc(co.enviar)}</button><button type="button" class="copiar-texto">${esc(co.copiar)}</button></div>
    <p class="muted aviso-envio" aria-live="polite">${esc(fm(co.comoEnvia, { e: CONTATO_EMAIL }))}</p>
  </form>`;
  document.body.appendChild(d);
  const form = d.querySelector("form"), erro = d.querySelector(".erro-form"), aviso = d.querySelector(".aviso-envio");
  form.addEventListener("change", (e) => {
    if (e.target.name === "tipo") form.dataset.tipo = e.target.value; // mostra só os campos que esse tipo pede
  });
  d.querySelector(".botao-gps-form").addEventListener("click", () => capturarGps(form));
  d.querySelector(".fechar-dialogo").addEventListener("click", () => d.close());
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); // clique fora da caixa fecha
  const valido = () => {
    const problemas = [];
    if (!form.querySelector("input[name=tipo]:checked")) problemas.push(c.faltaTipo);
    if (!form.elements.descricao.value.trim()) problemas.push(c.faltaDescricao);
    if (!form.elements.aceito.checked) problemas.push(co.faltaTermo);
    erro.textContent = problemas.join(" ");
    return !problemas.length;
  };
  d.querySelector(".enviar-email").addEventListener("click", () => {
    if (!valido()) return;
    const { assunto, corpo } = textoCorrecao(form);
    enviarPorEmail("correcao", assunto, corpo);
    aviso.textContent = co.abriu;
  });
  d.querySelector(".copiar-texto").addEventListener("click", () => {
    if (!valido()) return;
    const { assunto, corpo } = textoCorrecao(form);
    guardarEnvio("correcao", assunto, corpo);
    copiarTexto(`${assunto}\n\n${corpo}`).then(() => { aviso.textContent = fm(co.copiado, { e: CONTATO_EMAIL }); });
  });
  d.showModal();
  const primeiro = form.querySelector("input[name=tipo]:checked") ? form.elements.descricao : form.querySelector("input[name=tipo]");
  if (primeiro) primeiro.focus();
}
window.OBS_abrirCorrecao = abrirCorrecao; // o painel do mapa (iframe) também abre a correção

/* ---- Ficha de campo da aba Identificação ---- */
function linhaEspecie(reino, dados = {}) {
  const F = f("id");
  const grupos = reino === "animal" ? F.gruposAnimal : F.gruposPlanta;
  const sel = (nome, lista, valor) => `<select name="${nome}"><option value=""></option>${lista.map(([v, r]) => `<option value="${v}"${valor === v ? " selected" : ""}>${esc(r)}</option>`).join("")}</select>`;
  return `<fieldset class="especie" data-reino="${reino === "animal" ? "animal" : "planta"}"><legend>${esc(reino === "animal" ? F.animal : F.planta)}</legend>
    <div class="linha-3"><label>${esc(F.grupo)}${sel("grupo", grupos, dados.grupo)}</label><label>${esc(F.nomePopular)}<input name="nomePopular" value="${esc(dados.nomePopular || "")}"></label><label>${esc(F.nomeCientifico)}<input name="nomeCientifico" lang="la" value="${esc(dados.nomeCientifico || "")}"></label></div>
    <div class="linha-3"><label>${esc(F.registro)}${sel("registro", F.registroOpcoes, dados.registro)}</label><label>${esc(F.quantidade)}${sel("quantidade", F.quantidadeOpcoes, dados.quantidade)}</label><label>${esc(F.origem)}${sel("origem", F.origemOpcoes, dados.origem)}</label></div>
    <label>${esc(F.obs)}<input name="obs" value="${esc(dados.obs || "")}"></label>
    <button type="button" class="remover-especie">${esc(F.remover)}</button></fieldset>`;
}

const CAIXAS_UNICAS = ["aceito", "nomePublico"];
function lerFicha(form) {
  const dados = { especies: [] };
  for (const el of form.elements) {
    if (!el.name || el.closest(".especie") || el.type === "file") continue;
    if (el.type === "checkbox") {
      if (CAIXAS_UNICAS.includes(el.name)) dados[el.name] = el.checked;
      else {
        dados[el.name] = dados[el.name] || [];
        if (el.checked) dados[el.name].push(el.value);
      }
    } else if (el.type === "radio") {
      if (el.checked) dados[el.name] = el.value;
    } else dados[el.name] = el.value;
  }
  form.querySelectorAll(".especie").forEach((fs) => {
    const e = { reino: fs.dataset.reino };
    fs.querySelectorAll("[name]").forEach((el) => { e[el.name] = el.value; });
    dados.especies.push(e);
  });
  dados.fotos = Array.from((form.elements.fotos && form.elements.fotos.files) || []).map((a) => a.name);
  return dados;
}
function preencherFicha(form, dados) {
  for (const el of form.elements) {
    if (!el.name || el.closest(".especie") || el.type === "file" || !(el.name in dados)) continue;
    const v = dados[el.name];
    if (el.type === "checkbox") el.checked = CAIXAS_UNICAS.includes(el.name) ? !!v : Array.isArray(v) && v.includes(el.value);
    else if (el.type === "radio") el.checked = v === el.value;
    else el.value = v;
  }
  const lista = form.querySelector(".lista-especies");
  lista.innerHTML = (dados.especies || []).map((e) => linhaEspecie(e.reino, e)).join("");
}
function textoFicha(d) {
  const F = f("id"), co = f("comum"), tm = f("termo"), x = (v) => (v && String(v).trim()) || "—";
  const L = [`${fm(F.assunto, { n: x(d.nascente) })} — Observatório das Nascentes v.${VERSAO}`, ""];
  L.push(`== ${F.secQual}`, `${F.nascente}: ${x(d.nascente)}`, `${F.propriedade}: ${x(d.propriedade)}`, `${F.nomeNascente}: ${x(d.nomeNascente)}`, `${F.data}: ${x(d.data)}`, `${co.lat}, ${co.lon}: ${x(d.lat)}, ${x(d.lon)}`, "");
  L.push(
    `== ${F.secHoje}`,
    `${F.existe} ${rotuloDe(F.existeOpcoes, d.existe)}`,
    `${F.tipo} ${rotuloDe(F.tipoOpcoes, d.tipo)}`,
    `${F.vazao} ${rotuloDe(F.vazaoOpcoes, d.vazao)}`,
    `${F.aspecto} ${rotulosDe(F.aspectoOpcoes, d.aspecto)}`,
    `${F.usos} ${rotulosDe(F.usosOpcoes, d.usos)}`,
    `${F.entorno} ${rotuloDe(F.entornoOpcoes, d.entorno)}`,
    `${F.cerca} ${rotuloDe(F.cercaOpcoes, d.cerca)}`,
    `${F.ameacas} ${rotulosDe(F.ameacasOpcoes, d.ameacas)}`,
    "",
    `== ${F.secBio}`,
  );
  (d.especies || []).forEach((e, i) => {
    const grupos = e.reino === "animal" ? F.gruposAnimal : F.gruposPlanta;
    const partes = [e.reino === "animal" ? F.animal : F.planta, rotuloDe(grupos, e.grupo), x(e.nomePopular) + (e.nomeCientifico ? ` (${e.nomeCientifico})` : ""), `${F.registro}: ${rotuloDe(F.registroOpcoes, e.registro)}`, `${F.quantidade}: ${rotuloDe(F.quantidadeOpcoes, e.quantidade)}`, `${F.origem}: ${rotuloDe(F.origemOpcoes, e.origem)}`];
    if (e.obs) partes.push(e.obs);
    L.push(`${i + 1}. ${partes.join(" · ")}`);
  });
  if (!(d.especies || []).length) L.push("—");
  L.push("", `== ${F.secPessoas}`, `${F.responsavel}: ${x(d.responsavel)}`, `${F.apoiador}: ${x(d.apoiador)}`, `${F.fotos}: ${(d.fotos || []).join(", ") || "—"}`, `${F.descricao}: ${x(d.descricao)}`, `${F.oportunidades}: ${x(d.oportunidades)}`, `${F.desafios}: ${x(d.desafios)}`, "");
  L.push(`== ${F.secContato}`, `${F.nome}: ${x(d.nome)}`, `${F.emailTel}: ${x(d.contato)}`, `${F.perfil} ${rotuloDe(F.perfilOpcoes, d.perfil)}`, "");
  L.push(`== ${F.secTermo}`, `${tm.aceito} ${d.aceito ? co.sim : co.nao}`, `${tm.nomePublico} ${d.nomePublico ? co.sim : co.nao}`, "", `${new Date().toLocaleString(LOCALE[estado.idioma])} · ${location.href.split("#")[0]}`);
  return L.join("\n");
}

const CHAVE_FICHA = "obs_ficha_campo";
function abaIdentificacao() {
  const F = f("id"), co = f("comum");
  const grupo = (titulo, nome, lista, tipo = "radio") =>
    `<fieldset><legend>${esc(titulo)}</legend><div class="opcoes-chips">${lista.map(([v, r]) => `<label class="chip"><input type="${tipo}" name="${nome}" value="${v}"> <span>${esc(r)}</span></label>`).join("")}</div></fieldset>`;
  const hoje = new Date();
  const dataHoje = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
  const perfis = F.perfilOpcoes.map(([v, r]) => `<option value="${v}">${esc(r)}</option>`).join("");
  const raiz = elemento(`<div class="grid ficha-campo" style="grid-template-columns:1fr"><main class="main"><form class="form-obs ficha" novalidate>
    <p class="intro-ficha">${esc(F.intro)}</p>
    <section><h4>${esc(F.secQual)}</h4>
      <div class="linha-3"><label>${esc(F.nascente)}<input name="nascente" type="number" min="1" max="1326" value="${esc(estado.campos.nascente || "")}"></label><label>${esc(F.propriedade)}<input name="propriedade"></label><label>${esc(F.data)}<input name="data" type="date" value="${dataHoje}"></label></div>
      <label>${esc(F.nomeNascente)}<input name="nomeNascente"></label>
      <button type="button" class="botao-gps-form">${esc(co.gps)}</button>
      <div class="linha-2"><label>${esc(co.lat)}<input name="lat" inputmode="decimal"></label><label>${esc(co.lon)}<input name="lon" inputmode="decimal"></label></div><p class="aviso-gps muted" aria-live="polite"></p>
    </section>
    <section><h4>${esc(F.secHoje)}</h4>
      ${grupo(F.existe, "existe", F.existeOpcoes)}${grupo(F.tipo, "tipo", F.tipoOpcoes)}${grupo(F.vazao, "vazao", F.vazaoOpcoes)}${grupo(F.aspecto, "aspecto", F.aspectoOpcoes, "checkbox")}${grupo(F.usos, "usos", F.usosOpcoes, "checkbox")}${grupo(F.entorno, "entorno", F.entornoOpcoes)}${grupo(F.cerca, "cerca", F.cercaOpcoes)}${grupo(F.ameacas, "ameacas", F.ameacasOpcoes, "checkbox")}
    </section>
    <section><h4>${esc(F.secBio)}</h4><p class="muted">${esc(F.bioIntro)}</p><div class="lista-especies"></div><p class="sem-especies muted">${esc(F.semEspecies)}</p>
      <div class="acoes-form"><button type="button" class="add-especie" data-reino="planta">${esc(F.addPlanta)}</button><button type="button" class="add-especie" data-reino="animal">${esc(F.addAnimal)}</button></div></section>
    <section><h4>${esc(F.secPessoas)}</h4>
      <div class="linha-2"><label>${esc(F.responsavel)}<input name="responsavel"></label><label>${esc(F.apoiador)}<input name="apoiador"></label></div>
      <label>${esc(F.fotos)}<input name="fotos" type="file" accept="image/*" multiple></label><p class="muted">${esc(F.fotosDica)}</p>
      <label>${esc(F.descricao)}<textarea name="descricao" rows="3"></textarea></label>
      <label>${esc(F.oportunidades)}<textarea name="oportunidades" rows="3"></textarea></label>
      <label>${esc(F.desafios)}<textarea name="desafios" rows="3"></textarea></label>
    </section>
    <section><h4>${esc(F.secContato)}</h4><div class="linha-3"><label>${esc(F.nome)}<input name="nome" autocomplete="name"></label><label>${esc(F.emailTel)}<input name="contato" autocomplete="email"></label><label>${esc(F.perfil)}<select name="perfil"><option value=""></option>${perfis}</select></label></div></section>
    <section><h4>${esc(F.secTermo)}</h4>${blocoTermo(true)}</section>
    <p class="erro-form" role="alert"></p><p class="aviso-ficha muted" aria-live="polite"></p>
    <div class="acoes-form"><button type="button" class="botao-primario enviar-email">${esc(co.enviar)}</button><button type="button" class="copiar-texto">${esc(co.copiar)}</button><button type="button" class="salvar-ficha">${esc(F.salvar)}</button><button type="button" class="limpar-ficha">${esc(F.limpar)}</button></div>
    <p class="muted">${esc(fm(co.comoEnvia, { e: CONTATO_EMAIL }))}</p>
  </form></main></div>`);
  const form = raiz.querySelector("form"), lista = raiz.querySelector(".lista-especies");
  const erro = raiz.querySelector(".erro-form"), aviso = raiz.querySelector(".aviso-ficha");
  const semEspecies = () => { raiz.querySelector(".sem-especies").hidden = !!lista.children.length; };
  const hora = (iso) => new Date(iso).toLocaleString(LOCALE[estado.idioma], { dateStyle: "short", timeStyle: "short" });
  const salvar = (mostrar) => {
    try {
      const quando = new Date().toISOString();
      localStorage.setItem(CHAVE_FICHA, JSON.stringify({ quando, dados: lerFicha(form) }));
      if (mostrar) aviso.textContent = fm(F.salvo, { h: hora(quando) });
    } catch (e) { /* sem armazenamento neste aparelho */ }
  };
  // continua a ficha guardada neste aparelho, se houver
  try {
    const guardada = JSON.parse(localStorage.getItem(CHAVE_FICHA) || "null");
    if (guardada && guardada.dados) {
      preencherFicha(form, guardada.dados);
      aviso.textContent = fm(F.restaurado, { h: hora(guardada.quando) });
    }
  } catch (e) { /* ficha guardada ilegível: começa vazia */ }
  semEspecies();
  let espera = 0;
  form.addEventListener("input", () => { clearTimeout(espera); espera = setTimeout(() => salvar(false), 400); });
  form.addEventListener("change", () => { clearTimeout(espera); espera = setTimeout(() => salvar(false), 400); });
  form.addEventListener("click", (e) => {
    const add = e.target.closest(".add-especie");
    if (add) {
      lista.insertAdjacentHTML("beforeend", linhaEspecie(add.dataset.reino));
      lista.lastElementChild.querySelector("select").focus();
      semEspecies();
      salvar(false);
      return;
    }
    const remover = e.target.closest(".remover-especie");
    if (remover) {
      remover.closest(".especie").remove();
      semEspecies();
      salvar(false);
    }
  });
  raiz.querySelector(".botao-gps-form").addEventListener("click", () => capturarGps(form));
  raiz.querySelector(".salvar-ficha").addEventListener("click", () => salvar(true));
  raiz.querySelector(".limpar-ficha").addEventListener("click", () => {
    if (!window.confirm(F.confirmaLimpar)) return;
    try { localStorage.removeItem(CHAVE_FICHA); } catch (e) { /* nada guardado */ }
    form.reset();
    form.elements.data.value = dataHoje;
    lista.innerHTML = "";
    semEspecies();
    erro.textContent = "";
    aviso.textContent = F.limpo;
  });
  const pronto = () => {
    erro.textContent = form.elements.aceito.checked ? "" : co.faltaTermo;
    return form.elements.aceito.checked;
  };
  raiz.querySelector(".enviar-email").addEventListener("click", () => {
    if (!pronto()) return;
    const d = lerFicha(form);
    salvar(false);
    enviarPorEmail("ficha", fm(F.assunto, { n: d.nascente || "—" }), textoFicha(d));
    aviso.textContent = co.abriu;
  });
  raiz.querySelector(".copiar-texto").addEventListener("click", () => {
    if (!pronto()) return;
    const d = lerFicha(form), assunto = fm(F.assunto, { n: d.nascente || "—" }), corpo = textoFicha(d);
    guardarEnvio("ficha", assunto, corpo);
    copiarTexto(`${assunto}\n\n${corpo}`).then(() => { aviso.textContent = fm(co.copiado, { e: CONTATO_EMAIL }); });
  });
  return raiz;
}

function abaPlataforma() {
  const i = estado.idioma;
  const metas = (METAS_ETAPA[i] || METAS_ETAPA.pt).map((meta) => `<li>${esc(meta)}</li>`).join("");
  const linhas = (CAMADAS_PLATAFORMA[i] || CAMADAS_PLATAFORMA.pt)
    .map(([nome, atual, situacao, proximo]) => `<div>${esc(nome)}</div><div><strong>${esc(atual)}</strong><br><span class="muted">${esc(situacao)}</span></div><div>${esc(proximo)}</div>`)
    .join("");
  return elemento(`<div class="grid"><aside class="side"><label>${esc(t("chosenModel"))}</label><div class="alert"><strong>${esc(t("option3"))}</strong><br>${esc(t("option3Text"))}</div><div class="clarity-box">${esc(t("platformStatus"))}</div><h5>${esc(t("guardrails"))}</h5><ul>${metas}</ul></aside><main class="main"><h4>${esc(t("platformTitle"))}</h4><div class="mini-table"><div class="head">${esc(t("layer"))}</div><div class="head">${esc(t("stateIn", { v: VERSAO }))}</div><div class="head">${esc(t("nextPoint"))}</div>${linhas}</div><div class="cards"><div class="card"><span class="badge-ok">${esc(t("connectedNow"))}</span><h5>${esc(t("frontendStatic"))}</h5><p class="muted">${esc(t("frontendStaticText", { v: VERSAO }))}</p></div><div class="card"><span class="badge-ok">${esc(t("preserved"))}</span><h5>${esc(t("baseLook"))}</h5><p class="muted">${esc(t("baseLookText"))}</p></div><div class="card"><span class="badge-plan">${esc(t("stillIsolated"))}</span><h5>${esc(t("postgisGee"))}</h5><p class="muted">${esc(t("postgisGeeText"))}</p></div></div></main></div>`);
}

function abaInteligenciaAmbiental() {
  const i = estado.idioma;
  const cartoes = (INDICADORES[i] || INDICADORES.pt)
    .map((ind) => `<div class="card"><span class="badge-plan">${esc(t("proposed"))}</span><h5>${esc(ind.title)}</h5><div class="metric">${esc(ind.metric)}</div><p class="muted">${esc(ind.text)}</p></div>`)
    .join("");
  const passos = t("intelSteps").map((p) => `<li>${esc(p)}</li>`).join("");
  return elemento(`<div class="grid"><aside class="side"><label>${esc(t("complement"))}</label><div class="alert"><strong>${esc(t("option7"))}</strong><br>${esc(t("option7Text"))}</div><div class="clarity-box">${esc(t("dryRun"))}</div></aside><main class="main"><h4>${esc(t("intelTitle"))}</h4><div class="cards">${cartoes}</div><ol>${passos}</ol></main></div>`);
}

function abaSobre() {
  const fontes = FONTES.map((f) => `<li><a href="${f.url}" target="_blank" rel="noopener">${esc(f.nome)}</a></li>`).join("");
  const explicacoes = ["imagens", "regua", "coordenadas", "classes", "propriedade", "transicoes"]
    .map((k) => `<li>${(INFO[estado.idioma] || INFO.pt)[k]}</li>`)
    .join("");
  return elemento(`<section class="sobre"><h4>${esc(t("aboutTitle"))}</h4><p>${esc(MODO_USUARIO ? t("aboutText").split(/(?<=\.) /)[0] : t("aboutText"))} (v.${VERSAO})</p><h5>${esc(t("aboutSources"))}</h5><ul>${fontes}</ul><ul class="sobre-explicacoes">${explicacoes}</ul><p>${esc(t("aboutContact"))}</p><h5>${esc(t("aboutIdentityTitle"))}</h5><p>${esc(t("footerStyle"))}</p></section>`);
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
/* Parte de cima da página                                              */
/* ------------------------------------------------------------------ */

/* Versão para quem usa (a página principal do site): sem as partes de desenvolvimento, isto é, sem as abas
   Plataforma e Inteligência Ambiental, a faixa da etapa, a faixa da API e o link da versão anterior.
   A página de reconstruida/ continua com tudo, para quem desenvolve. */
const MODO_USUARIO = window.OBS_MODO === "usuario";
const ABAS_DESENVOLVIMENTO = ["Plataforma", "Inteligência Ambiental"];
const ABAS_VISIVEIS = MODO_USUARIO ? ABAS.filter((a) => !ABAS_DESENVOLVIMENTO.includes(a)) : ABAS;

function cabecalho() {
  // v.1.2.16 (padrão do Portal Digital da APA): marca à esquerda; idioma e modo claro/escuro à direita
  return `<header class="project-header"><div class="marca-obs"><img class="project-logo" src="${BASE}/logo-observatorio-nascentes.webp" alt="${esc(t("logoAlt"))}" width="80" height="80"><h2 class="titulo-principal"><span>${esc(t("titleLead"))}</span> ${esc(t("titleMiddle"))} <br><span>${esc(t("titleEnd"))}</span> · ${esc(t("apa"))} <small class="versao-site">v.${VERSAO}</small></h2></div>${ferramentasTopo()}</header>`;
}

function ferramentasTopo() {
  const idiomas = ["pt", "en", "es"]
    .map((i) => `<button class="${estado.idioma === i ? "language-pill active" : "language-pill"}" data-idioma="${i}" aria-pressed="${estado.idioma === i}">${i.toUpperCase()}</button>`)
    .join("");
  const escuro = estado.tema === "escuro";
  const tema = `<button class="light-mode-pill" data-tema-alternar aria-label="${esc(t("themeSwitch"))}" title="${esc(t("themeSwitch"))}">${escuro ? "☾" : "☀"} ${esc(escuro ? t("themeDark") : t("themeLight"))}</button>`;
  return `<div class="ferramentas-topo" aria-label="${esc(t("language"))}">${idiomas}${tema}</div>`;
}
/* Acesso rápido, como os "links importantes" do Portal Digital da APA: pictogramas brancos em círculo verde #007345.
   Aparece só na primeira aba, que faz o papel da página inicial. */
const PICTOGRAMAS = {
  nascente: '<path d="M12 2.5c-.4 0-.8.2-1 .6C9 6.3 5.5 11.1 5.5 14.6a6.5 6.5 0 0 0 13 0c0-3.5-3.5-8.3-5.5-11.5-.2-.4-.6-.6-1-.6zm-3.3 12.3c.6 0 1 .4 1 1 0 1.2 1 2.2 2.2 2.2.6 0 1 .4 1 1s-.4 1-1 1a4.2 4.2 0 0 1-4.2-4.2c0-.6.4-1 1-1z"/>',
  propriedade: '<path d="M12 3 2.5 10.6l1.2 1.5 1.3-1V20h5.5v-5.2h3V20H19v-8.9l1.3 1 1.2-1.5L12 3zm0 2.6 5 4V18h-1.5v-5.2h-7V18H7V9.6l5-4z"/>',
  mapa: '<path d="M12 2a7 7 0 0 0-7 7c0 5.2 6.1 12.2 6.4 12.5.3.4.9.4 1.2 0C12.9 21.2 19 14.2 19 9a7 7 0 0 0-7-7zm0 9.8a2.8 2.8 0 1 1 0-5.6 2.8 2.8 0 0 1 0 5.6z"/>',
  ficha: '<path d="M9 2h6a1 1 0 0 1 1 1v1h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2V3a1 1 0 0 1 1-1zm1 2v2h4V4h-4zM7.5 10v2h9v-2h-9zm0 4v2h9v-2h-9zm0 4v1.5h6V18h-6z"/>',
};
function acessoRapido() {
  const item = (aba, picto, sub) => `<button type="button" data-aba="${aba}"><span class="pictograma" aria-hidden="true"><svg viewBox="0 0 24 24">${PICTOGRAMAS[picto]}</svg></span><strong>${esc(nomeAba(aba))}</strong><small>${esc(t(sub))}</small></button>`;
  return `<section class="acesso-rapido" aria-label="${esc(t("quickAccess"))}">${item("Buscar por Nascente", "nascente", "qaSpring")}${item("Buscar por Propriedade", "propriedade", "qaProperty")}${item("Mapa", "mapa", "openMap")}${item("Identificação", "ficha", "qaField")}</section><p class="dica-icones">${esc(t("iconsHint")).replace("ⓘ", '<span class="info info-exemplo" aria-hidden="true"><span class="info-i">i</span></span>')}</p>`;
}
function tituloPagina() {
  return `<div class="titulo-pagina"><h1>${esc(nomeAba(estado.aba))}</h1></div>`;
}
function rodape() {
  const email = typeof CONTATO_EMAIL === "string" ? CONTATO_EMAIL : "";
  return `<footer class="rodape-apa"><div class="rodape-marcas"><img src="${BASE}/logo-observatorio-nascentes.webp" alt="" width="56" height="56" loading="lazy"><span><strong>${esc(t("footerName"))}</strong>${esc(t("apa"))} · v.${VERSAO}</span></div><div class="rodape-faixa"><div><span>${esc(t("footerProject"))}</span><span>${esc(t("footerStyle"))}</span>${email ? `<a href="mailto:${esc(email)}">${esc(t("footerContact"))}: ${esc(email)}</a>` : ""}</div></div></footer>`;
}

function faixaEtapa() {
  return `<div class="milestone-strip"><strong>${esc(t("milestone"))} v.${VERSAO} —</strong> ${esc(t("milestoneText"))}</div>`;
}

function faixaApi(situacao) {
  const conectada = !!(situacao && situacao.connected);
  const conjuntos = situacao && situacao.datasets ? situacao.datasets.datasets : STATUS_ESTATICO.datasets;
  const nascentes = conjuntos && conjuntos.nascentes_campinas ? conjuntos.nascentes_campinas.feature_count : undefined;
  const car = conjuntos && conjuntos.car ? conjuntos.car.feature_count : undefined;
  return `<div class="backend-strip" aria-live="polite"><span class="${conectada ? "badge-ok" : "badge-plan"}">${esc(conectada ? t("backendOn") : t("backendOff"))}</span><strong> ${esc(t("apiLabel"))}</strong> ${esc(conectada ? t("apiOn") : t("apiOff"))} <span class="backend-detail">${esc(t("apiCounts", { n: num(nascentes), c: num(car) }))}</span></div>`;
}

function botoesTopo() {
  if (MODO_USUARIO) return ""; // na versão para quem usa, o mapa abre pelo menu e pelo acesso rápido
  return `<div class="top-actions"><button data-aba="Mapa">${esc(t("openMap"))}</button><button data-aba="Plataforma">${esc(t("seePlatform"))}</button><button data-aba="Inteligência Ambiental">${esc(t("seeIntelligence"))}</button><a class="btn" href="${LINK_BASE_ANTERIOR}">${esc(t("previousBase"))}</a></div>`;
}

function barraDeAbas() {
  const botoes = ABAS_VISIVEIS.map((aba) => `<button class="tabbtn ${estado.aba === aba ? "active" : ""}" data-aba="${aba}">${esc(nomeAba(aba))}</button>`).join("");
  return `<nav class="tabs" aria-label="${esc(t("tabsLabel"))}">${botoes}</nav>`;
}

/* ------------------------------------------------------------------ */
/* Aplicativo                                                           */
/* ------------------------------------------------------------------ */

const app = document.getElementById("app");

function aplicarTemaEIdioma() {
  document.documentElement.dataset.tema = estado.tema;
  document.documentElement.lang = { pt: "pt-BR", en: "en", es: "es" }[estado.idioma];
  document.title = `${t("titleLead")} ${t("titleEnd")} v.${VERSAO}`;
}

/* Monta a parte de cima e a aba aberta. */
function desenhar() {
  aplicarTemaEIdioma();
  const faixas = MODO_USUARIO ? "" : faixaEtapa() + faixaApi(estado.situacaoApi); // só na versão de desenvolvimento
  const inicio = estado.aba === ABAS_VISIVEIS[0] ? acessoRapido() : ""; // a primeira aba é a página inicial
  app.innerHTML = cabecalho() + faixas + botoesTopo() + barraDeAbas() + inicio + tituloPagina();
  app.appendChild(estado.telaAba);
  app.insertAdjacentHTML("beforeend", rodape() + balaoCorrecao()); // rodapé e balão "Sugerir correção", em todas as abas
}

function montarAba() {
  const tela = MONTAR_ABA[estado.aba]();
  if (!ABAS_COM_NASCENTES.includes(estado.aba) || !usar3d()) {
    estado.telaAba = tela;
    return;
  }
  // abas com nascentes: o seletor de visão fica no topo (e acompanha a rolagem)
  const envoltorio = document.createElement("div");
  envoltorio.className = "tela-com-visao";
  envoltorio.innerHTML = controleVisao();
  envoltorio.appendChild(tela);
  estado.telaAba = envoltorio;
}

function abrirAba(titulo) {
  window.location.hash = encodeURIComponent(titulo);
  if (titulo === estado.aba) return;
  estado.aba = titulo;
  montarAba();
  desenhar();
}

/* Cliques nos botões de idioma e tema, nos atalhos e nas abas. */
app.addEventListener("click", (evento) => {
  const botaoIdioma = evento.target.closest("[data-idioma]");
  if (botaoIdioma) {
    estado.idioma = botaoIdioma.dataset.idioma;
    gravarPreferencia("obs_idioma", estado.idioma);
    montarAba(); // a aba é refeita no novo idioma, com o que já foi digitado
    desenhar();
    return;
  }
  if (evento.target.closest("[data-tema-alternar]")) {
    estado.tema = estado.tema === "escuro" ? "claro" : "escuro";
    gravarPreferencia("obs_tema", estado.tema);
    if (estado.aba === "Mapa") montarAba(); // o mapa recebe o tema pelo endereço
    desenhar();
    return;
  }
  const botaoVisao = evento.target.closest("[data-visao]");
  if (botaoVisao) {
    // 2D, 3D ou Panorâmica, para todas as abas (e o painel do mapa)
    const v = botaoVisao.dataset.visao;
    if (window.Relevo3D) window.Relevo3D.definirVisao(v);
    else {
      window.OBS_3D_VISAO = v;
      marcarVisao(v);
    }
    return;
  }
  const botaoExagero = evento.target.closest("[data-exagero]");
  if (botaoExagero) {
    // 1×, 1,5×, 2× ou 3×, para todas as abas (e o painel do mapa); no 2D, passa para o 3D
    const x = Number(botaoExagero.dataset.exagero);
    if (window.Relevo3D) window.Relevo3D.definirExagero(x);
    else {
      window.OBS_3D_EXAGERO = x;
      marcarExagero(x);
    }
    return;
  }
  const corrigir = evento.target.closest("[data-corrigir]");
  if (corrigir) {
    abrirCorrecao({ tipo: corrigir.dataset.corrigir || undefined, nascente: corrigir.dataset.nascente });
    return;
  }
  const verNoMapa = evento.target.closest("[data-ver-no-mapa]");
  if (verNoMapa) {
    // abre a aba Mapa já centrada nesta nascente, com o painel dela aberto
    evento.preventDefault();
    estado.mapaNascente = verNoMapa.dataset.verNoMapa;
    if (estado.aba === "Mapa") {
      montarAba();
      desenhar();
    } else abrirAba("Mapa");
    estado.telaAba.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const botaoAba = evento.target.closest("[data-aba]");
  if (botaoAba && !estado.telaAba.contains(botaoAba)) {
    if (botaoAba.dataset.aba === "Mapa") estado.mapaNascente = null; // pela aba ou pelos atalhos, o mapa abre na APA inteira
    abrirAba(botaoAba.dataset.aba);
  }
});

/* ---- Ícones ⓘ: posição da explicação na tela, abrir e fechar ---- */
function posicionarInfo(icone) {
  const caixa = icone.querySelector(".info-texto");
  if (!caixa) return;
  caixa.classList.add("visivel");
  const r = icone.getBoundingClientRect();
  const largura = Math.min(380, window.innerWidth - 20);
  caixa.style.width = `${largura}px`;
  caixa.style.left = `${Math.min(Math.max(10, r.left + r.width / 2 - largura / 2), window.innerWidth - largura - 10)}px`;
  caixa.style.top = "0px";
  const altura = caixa.offsetHeight;
  let topo = r.bottom + 8;
  if (topo + altura > window.innerHeight - 10) topo = Math.max(10, r.top - altura - 8);
  caixa.style.top = `${topo}px`;
}
function fecharInfo(icone) {
  const caixa = icone.querySelector(".info-texto");
  if (caixa) caixa.classList.remove("visivel");
  icone.classList.remove("fixo");
}
document.addEventListener("mouseover", (e) => {
  const icone = e.target.closest(".info");
  if (icone) posicionarInfo(icone);
});
document.addEventListener("mouseout", (e) => {
  const icone = e.target.closest(".info");
  if (icone && !icone.contains(e.relatedTarget) && !icone.classList.contains("fixo")) fecharInfo(icone);
});
document.addEventListener("focusin", (e) => {
  const icone = e.target.closest && e.target.closest(".info");
  if (icone) posicionarInfo(icone);
});
document.addEventListener("focusout", (e) => {
  const icone = e.target.closest && e.target.closest(".info");
  if (icone && !icone.classList.contains("fixo")) fecharInfo(icone);
});
document.addEventListener("click", (e) => {
  const icone = e.target.closest(".info");
  document.querySelectorAll(".info.fixo").forEach((outro) => {
    if (outro !== icone) fecharInfo(outro);
  });
  if (!icone) return;
  e.preventDefault();
  e.stopPropagation();
  if (icone.classList.contains("fixo")) fecharInfo(icone);
  else {
    icone.classList.add("fixo");
    posicionarInfo(icone);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.querySelectorAll(".info .info-texto.visivel").forEach((c) => fecharInfo(c.parentElement));
});
window.addEventListener("scroll", () => document.querySelectorAll(".info.fixo").forEach(posicionarInfo), { passive: true });

/* Se o 3D não funcionar, as séries voltam às imagens paradas e as réguas mudam de escala. */
document.addEventListener("obs-3d-falhou", () => desenharReguas(document.body, true));
document.addEventListener("obs-3d-visao", (e) => marcarVisao(e.detail.visao)); // o seletor mostra a visão escolhida
document.addEventListener("obs-3d-exagero", (e) => marcarExagero(e.detail.exagero));
setTimeout(() => {
  if (window.Relevo3D || window.OBS_3D === false || !TEM_WEBGL) return;
  window.OBS_3D = false; // o motor 3D não carregou: usa as imagens paradas
  document.querySelectorAll("canvas.c3d").forEach((c) => {
    const img = document.createElement("img");
    img.src = c.dataset.img || "";
    img.alt = c.getAttribute("aria-label") || "";
    c.replaceWith(img);
  });
  desenharReguas(document.body, true);
}, 15000);

/* Abre a aba indicada no endereço (ex.: .../#Mapa). */
const abaDoEndereco = decodeURIComponent(window.location.hash.replace("#", ""));
if (abaDoEndereco && ABAS_VISIVEIS.includes(abaDoEndereco)) estado.aba = abaDoEndereco;
montarAba();
desenhar();

situacaoDaApi().then((situacao) => {
  estado.situacaoApi = situacao;
  const faixa = app.querySelector(".backend-strip");
  if (faixa) faixa.outerHTML = faixaApi(situacao);
});
