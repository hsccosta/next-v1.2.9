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
const PASTA_IMAGENS = "images/lulc_relevo_2016_2023"; // <ano>/<nnnn>.webp, 240 px, sem exagero
/* Mudança mínima para contar como transição: 100 m², um pixel do MapBiomas 10 m. */
const LIMIAR_TRANSICAO_M2 = 100;
/* Régua: as imagens têm 801 px de largura no original e 1 m de altitude ocupa
   cos(55°)/0,25 px (vista inclinada a 55°, 0,25 m por pixel). A régua usa o triplo. */
const PX_POR_M_ORIGINAL = Math.cos((55 * Math.PI) / 180) / 0.25;
/* v.1.2.12: as séries usam blocos 3D girando (relevo3d.js). As imagens paradas ficam só como reserva,
   para aparelhos sem WebGL ou se o 3D não carregar. */
const MEIA_LARGURA_3D = 101; // metros da metade da largura de cada quadro 3D (o mesmo valor de relevo3d.js)
const ELEVACAO_3D = (40 * Math.PI) / 180; // vista inicial dos blocos 3D, 40° acima do horizonte (relevo3d.js)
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
const carregarCoordenadas = () => carregar(ARQUIVO_COORDENADAS);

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

/* Proporção do quadro 3D: a altura depende do desnível (mesma conta de relevo3d.js). */
function proporcao3d(dado) {
  if (!dado) return "";
  const el = ELEVACAO_3D, hh = 100 * Math.sin(el) + ((dado.alto - dado.baixo + 14) / 2) * Math.cos(el) + 12;
  return ` style="aspect-ratio:${MEIA_LARGURA_3D} / ${hh.toFixed(2)}"`;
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
  const figuras = ANOS_SERIE.map((ano) => `<figure class="lulc-strip-cell"><figcaption>${ano}</figcaption>${quadroDoAno(idNascente, ano, dado)}</figure>`).join("");
  const regua = dado
    ? `<div class="regua" data-alto="${dado.alto}" data-baixo="${dado.baixo}" data-nascente="${dado.nascente}"><div class="regua-topo">${info("regua")}</div><svg class="regua-svg" aria-hidden="true"></svg></div>`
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
    const motor = em3d && window.Relevo3D ? window.Relevo3D : null;
    const chave = `${largura}${em3d ? `c${motor ? motor.elevacaoGraus.toFixed(1) : ""}` : "i"}`; // muda com a inclinação
    if (!forcar && regua.dataset.largura === chave) continue;
    regua.dataset.largura = chave;
    const rel = Number(regua.dataset.alto) - Number(regua.dataset.baixo);
    // px por metro: 3,75 vezes a escala vertical do quadro ao lado. No 3D, o giro não muda essa escala;
    // a inclinação muda, e a régua acompanha (evento obs-3d-angulo).
    const k = em3d
      ? FATOR_REGUA * (motor ? motor.escalaVertical(rel, largura) : Math.cos(ELEVACAO_3D) * (largura / (2 * MEIA_LARGURA_3D)))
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
  return `<div class="appendix-report-panel spring-history-card"><h3>${esc(t("seriesTitle"))} ${info("imagens")}</h3>${linhaDaSerie(idNascente, coordenadas)}<div class="appendix-detail-box"><p><strong>${esc(t("springLabel"))}</strong> ${esc(primeiro.id_planilha)}</p>${linhaCoord}<p><strong>${esc(t("properties"))}</strong> ${esc(propriedades)} ${info("propriedade")}</p><p><strong>${esc(t("zone"))}</strong> ${esc(primeiro.tx_zona || "—")} / ${esc(primeiro.tx_subzona || "—")} ${info("zona")}</p><p><strong>${esc(t("predominant"))}</strong> ${textoClasse(primeiro.classe_predominante)}</p></div><div class="mini-table search-result-table appendix-mini-table"><div class="head">${esc(t("classIn2023"))}</div><div class="head">${esc(t("shareOf50"))} ${info("classes")}</div>${linhasClasses}</div></div>`;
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
    raiz.innerHTML = `<aside class="side appendix-side"><label for="campo-classe">${esc(t("byClass"))} ${info("classe")}</label><select id="campo-classe">${classes.map((c) => `<option value="${esc(c.key)}">${esc(rotulo(c))}</option>`).join("")}</select><div class="class-ranking-list compact-ranking"></div><hr>${legendaClasses()}</aside><main class="main appendix-main"><div class="appendix-list-heading"><h3>${esc(t("springsWithClass"))} ${info("imagens")}</h3><strong class="titulo-lista"></strong></div><div class="appendix-record-list"></div></main>`;
    const seletor = raiz.querySelector("select");
    const ranking = raiz.querySelector(".class-ranking-list");
    const tituloLista = raiz.querySelector(".titulo-lista");
    const listaRegistros = raiz.querySelector(".appendix-record-list");

    function atualizar() {
      const atual = classes.find((c) => c.key === estado.campos.classe) || classes[0];
      seletor.value = atual.key;
      ranking.innerHTML = classes
        .slice(0, 9)
        .map((c, i) => `<button class="${c.key === atual.key ? "rank-button active" : "rank-button"}" data-chave="${esc(c.key)}">${esc(`${i + 1}. ${rotulo(c)}`)}</button>`)
        .join("");
      const itens = atual.items.slice().sort((a, b) => b.selectedClassPercent - a.selectedClassPercent || Number(a.id_planilha) - Number(b.id_planilha));
      tituloLista.textContent = t("classListTitle", { c: `${atual.codigo} — ${nomeClasse(atual.codigo)}`, n: itens.length });
      listaRegistros.innerHTML = itens
        .map((r, i) => {
          const cp = r.classe_predominante;
          const ficha = [
            `${i + 1}. ${t("cardSpring", { id: r.id_planilha })}`,
            t("cardProperty", { p: Number(r.id_car) === 0 ? t("noCar") : r.id_car }),
            t("cardCar", { c: r.cod_imovel || "sem car" }),
            t("cardClass", { c: `${atual.codigo} — ${nomeClasse(atual.codigo)}`, p: pct(r.selectedClassPercent) }),
            t("cardPred", { c: cp ? `${cp.codigo} — ${nomeClasse(cp.codigo, cp.classe)}` : t("noPred"), p: cp ? pct(cp.percentual) : "—" }),
          ].join("\n");
          return `<article class="appendix-text-card lulc-record-card"><pre>${esc(ficha)}</pre>${linhaDaSerie(r.id_planilha, coordenadas)}</article>`;
        })
        .join("");
      prepararReguas(listaRegistros);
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
          return `<article class="appendix-transition-item transicao-item"><div class="transicao-par"><figure><figcaption>2018</figcaption>${quadroDoAno(r.id_planilha, 2018, coordenadas && coordenadas.nascentes ? coordenadas.nascentes[String(Number(r.id_planilha))] : null)}</figure><figure><figcaption>2023</figcaption>${quadroDoAno(r.id_planilha, 2023, coordenadas && coordenadas.nascentes ? coordenadas.nascentes[String(Number(r.id_planilha))] : null)}</figure></div><div><p><strong>${i + 1}. ${esc(t("trSpring"))}</strong> ${esc(r.id_planilha)}</p><p><strong>${esc(t("trProperty"))}</strong> ${esc(propriedade)}</p><p><strong>${esc(atual.tipo[estado.idioma] || atual.tipo.pt)}:</strong> ${esc(t("trValues", { p1: pct(r.p2018), p2: pct(r.p2023) }))}</p><p><strong>${esc(t("trChange"))}</strong> ${esc(t("trChangeText", { s: sinal, pp: pct(Math.abs(r.p2023 - r.p2018)), m: num(Math.round(Math.abs(r.delta))) }))}</p></div></article>`;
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

function abaIdentificacao() {
  const raiz = elemento(`<div class="grid"><aside class="side"><label>${esc(t("idPropertyCar"))}</label><input type="number"><label>${esc(t("idSpring"))}</label><input type="number" value="1"><p>${esc(t("noPhoto"))}</p></aside><main class="main"><h4>${esc(t("selfDeclared"))}</h4><label>${esc(t("springName"))}</label><input><label>${esc(t("guardian"))}</label><input><label>${esc(t("supporter"))}</label><input><label>${esc(t("sendPhotos"))}</label><input type="file" multiple><button class="botao-gps">${esc(t("gps"))}</button><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label>${esc(t("latitude"))}</label><input class="campo-lat" readonly value=""></div><div><label>${esc(t("longitude"))}</label><input class="campo-lon" readonly value=""></div></div><pre class="mensagem"></pre><label>${esc(t("description"))}</label><textarea rows="3"></textarea><label>${esc(t("opportunities"))}</label><textarea rows="3"></textarea><label>${esc(t("challenges"))}</label><textarea rows="3"></textarea><button class="botao-salvar">${esc(t("saveDraft"))}</button></main></div>`);
  const mensagem = raiz.querySelector(".mensagem");
  const avisar = (texto) => {
    mensagem.textContent = texto || t("draftWaiting", { v: VERSAO });
  };
  raiz.querySelector(".botao-gps").addEventListener("click", () => {
    if (!navigator.geolocation) return avisar(t("gpsNo"));
    avisar(t("gpsWait"));
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        const lat = posicao.coords.latitude.toFixed(6);
        const lon = posicao.coords.longitude.toFixed(6);
        raiz.querySelector(".campo-lat").value = lat;
        raiz.querySelector(".campo-lon").value = lon;
        avisar(t("gpsOk", { lat, lon, p: Math.round(posicao.coords.accuracy) }));
      },
      (erro) => avisar(t("gpsErr", { e: erro.message })),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });
  raiz.querySelector(".botao-salvar").addEventListener("click", () => avisar(t("draftSaved", { v: VERSAO })));
  avisar("");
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
  return elemento(`<section class="sobre"><h4>${esc(t("aboutTitle"))}</h4><p>${esc(t("aboutText"))} (v.${VERSAO})</p><h5>${esc(t("aboutSources"))}</h5><ul>${fontes}</ul><ul class="sobre-explicacoes">${explicacoes}</ul><p>${esc(t("aboutContact"))}</p></section>`);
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

function cabecalho() {
  return `<header class="project-header"><img class="project-logo" src="${BASE}/logo-observatorio-nascentes.webp" alt="Logo" width="80" height="80"><h2 class="titulo-principal">${esc(t("titleLead"))} <span>${esc(t("titleMiddle"))}</span><br>${esc(t("titleEnd"))} <span>v.${VERSAO} - ${esc(t("apa"))}</span></h2></header>`;
}

function esbocoCelular() {
  const idiomas = ["pt", "en", "es"]
    .map((i) => `<button class="${estado.idioma === i ? "language-pill active" : "language-pill"}" data-idioma="${i}" aria-pressed="${estado.idioma === i}">${i.toUpperCase()}</button>`)
    .join("");
  const escuro = estado.tema === "escuro";
  const tema = `<button class="light-mode-pill" data-tema-alternar aria-label="${esc(t("themeSwitch"))}" title="${esc(t("themeSwitch"))}">${escuro ? "☾" : "☀"} ${esc(escuro ? t("themeDark") : t("themeLight"))}</button>`;
  const atalhos = ["Buscar por Nascente", "Buscar por Propriedade", "Mapa"]
    .map((aba) => `<button class="mobile-action-card" data-aba="${aba}"><strong>${esc(nomeAba(aba))}</strong><span>${esc(aba === "Mapa" ? t("openMap") : t("quickSearch"))}</span></button>`)
    .join("");
  return `<section class="mobile-light-sketch"><div><span class="badge-plan">${esc(t("sketchBadge"))}</span><h3>${esc(t("sketchTitle"))}</h3><p>${esc(t("sketchText"))}</p></div><div class="mobile-language-row" aria-label="${esc(t("language"))}">${idiomas}${tema}</div><div class="mobile-card-grid">${atalhos}<button class="mobile-action-card" data-aba="Identificação"><strong>${esc(nomeAba("Identificação"))}</strong><span>${esc(t("fieldMode"))}</span></button><button class="mobile-action-card" data-aba="Plataforma"><strong>${esc(nomeAba("Plataforma"))}</strong><span>${esc(t("savedDraft"))}</span></button></div></section>`;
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
  return `<div class="top-actions"><button data-aba="Mapa">${esc(t("openMap"))}</button><button data-aba="Plataforma">${esc(t("seePlatform"))}</button><button data-aba="Inteligência Ambiental">${esc(t("seeIntelligence"))}</button><a class="btn" href="${LINK_BASE_ANTERIOR}">${esc(t("previousBase"))}</a></div>`;
}

function barraDeAbas() {
  const botoes = ABAS.map((aba) => `<button class="tabbtn ${estado.aba === aba ? "active" : ""}" data-aba="${aba}">${esc(nomeAba(aba))}</button>`).join("");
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
  app.innerHTML = cabecalho() + esbocoCelular() + faixaEtapa() + faixaApi(estado.situacaoApi) + botoesTopo() + barraDeAbas();
  app.appendChild(estado.telaAba);
}

function montarAba() {
  estado.telaAba = MONTAR_ABA[estado.aba]();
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
document.addEventListener("obs-3d-angulo", () => desenharReguas(document.body)); // inclinação mudou pelo arraste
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
if (abaDoEndereco && ABAS.includes(abaDoEndereco)) estado.aba = abaDoEndereco;
montarAba();
desenhar();

situacaoDaApi().then((situacao) => {
  estado.situacaoApi = situacao;
  const faixa = app.querySelector(".backend-strip");
  if (faixa) faixa.outerHTML = faixaApi(situacao);
});
