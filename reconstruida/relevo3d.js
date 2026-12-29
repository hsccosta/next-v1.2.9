/* Observatório das Nascentes — blocos 3D girando (v.1.2.12).
 *
 * Desenha todos os <canvas class="c3d" data-nascente="N" data-ano="AAAA"> visíveis na página com um só contexto
 * WebGL: o bloco é montado uma vez por nascente (relevo do Copernicus GLO-30, 5 m, sem exagero) e cada canvas
 * recebe a textura do seu ano (MapBiomas 10 m com curvas de 5 m, APP de 50 m, seta do declive e contorno branco
 * do que mudou desde o ano anterior). ▲ branco = ponto mais alto, ▼ preto = mais baixo, bolinha azul = nascente;
 * os três são símbolos chapados, sempre de frente para quem olha e por cima do terreno.
 *
 * Três visões, escolhidas no topo das abas e valendo para todas (v.1.2.14):
 *   - "2d" (abertura): parados e de frente, vistos de cima, com o norte para cima, como um mapa;
 *   - "3d": arrastar qualquer bloco gira (para os lados) e inclina (para cima e para baixo) todos juntos; no toque,
 *     só gira. Começa 40° acima do horizonte; clique duplo volta a esse início;
 *   - "panoramica": o 3D 40° acima do horizonte, girando sozinho no sentido horário, uma volta a cada 28,8 s
 *     (30% mais rápido que o protótipo).
 * Exagero vertical (v.1.2.15), no mesmo seletor e valendo para todos: 1× (escala real, a abertura), 1,5×, 2× ou 3×.
 * Multiplica as alturas do relevo e dos símbolos; a base de 14 m não muda. No 2D (de cima) o exagero não aparece,
 * então escolher mais de 1× no 2D passa para o 3D.
 * Fora da Panorâmica, cada bloco só é desenhado quando algo muda (a página fica leve).
 * Dados: <base>/data/relevo3d/NNNN.json e <base>/images/relevo3d/NNNN.webp (feitos por prep_todas.py).
 * Se o aparelho não tiver WebGL, cada canvas volta a ser a imagem parada (atributo data-img).
 */
import * as THREE from "./vendor/three.module.min.js";

const BASE = window.OBS_BASE || "..";
const R = 100, NR = 36, NS = 96, BASE_BLOCO = 14;
const GRAU = Math.PI / 180;
const DE_FRENTE = 89.9 * GRAU;                // 2D: de frente, vista de cima (90° exatos confundem o "para cima" da câmera)
const MELHOR_ANGULO = 40 * GRAU;              // 3D e Panorâmica: 40° acima do horizonte
const ELEVACAO_MIN = 15 * GRAU, ELEVACAO_MAX = DE_FRENTE;
const GIRO_POR_PX = 0.6 * GRAU, INCLINACAO_POR_PX = 0.35 * GRAU; // sensibilidade do arraste
const MEIA_LARGURA = 101;                    // metros da metade da largura do quadro (o círculo tem 100 m de raio)
const VELOCIDADE = ((2 * Math.PI) / 60) * 1.6 * 1.3; // rad/s: protótipo (1,6) + 30% => uma volta em 28,8 s
const MAX_NASCENTES_EM_MEMORIA = 60;

/* Altura (m) da metade do quadro para um desnível e uma inclinação. Todos os quadros têm a proporção da vista de
   frente (101 x 112 m, a mesma em todas as nascentes); se uma inclinação pedir mais altura, o quadro se afasta. */
const alturaNecessaria = (rel, el) => R * Math.sin(el) + ((rel + BASE_BLOCO) / 2) * Math.cos(el) + 12; // 12 m de folga para os símbolos
const ALTURA_DE_FRENTE = R + 12;
function enquadramento(rel, el) {
  const hh = Math.max(alturaNecessaria(rel, el), ALTURA_DE_FRENTE);
  return { hh, hw: (hh * MEIA_LARGURA) / ALTURA_DE_FRENTE };
}
const vista = { azimute: 0, elevacao: DE_FRENTE }; // a mesma para todos os blocos da página
const VISOES = ["2d", "3d", "panoramica"];
let visao = VISOES.includes(window.OBS_3D_VISAO) ? window.OBS_3D_VISAO : "2d"; // o seletor de visão
const EXAGEROS = [1, 1.5, 2, 3];
let exagero = EXAGEROS.includes(Number(window.OBS_3D_EXAGERO)) ? Number(window.OBS_3D_EXAGERO) : 1;

/* ---------- Se não houver WebGL, volta para as imagens paradas ---------- */
function voltarParaImagens() {
  window.OBS_3D = false;
  document.querySelectorAll("canvas.c3d").forEach((c) => {
    const img = document.createElement("img");
    img.src = c.dataset.img || "";
    img.alt = c.getAttribute("aria-label") || "";
    img.loading = "lazy";
    c.replaceWith(img);
  });
  document.dispatchEvent(new Event("obs-3d-falhou"));
}

let renderer;
try {
  const glCanvas = document.createElement("canvas");
  renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, powerPreference: "low-power" });
} catch (erro) {
  console.warn("Sem WebGL; o app usa as imagens paradas.", erro);
  voltarParaImagens();
}

if (renderer) {
  renderer.setPixelRatio(1);
  renderer.setSize(512, 512, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0x000000, 0);
  renderer.setScissorTest(true);
  const gl = renderer.domElement;

  /* ---------- Cena única: terreno, base, fundo e marcadores ---------- */
  const cena = new THREE.Scene();
  cena.add(new THREE.HemisphereLight(0xffffff, 0xb8a890, 0.62 * Math.PI));
  const sol = new THREE.DirectionalLight(0xffffff, 0.52 * Math.PI); // sol do noroeste, 45° de altura, fixo no terreno
  sol.position.set(-0.5, Math.SQRT1_2, -0.5).multiplyScalar(400);
  cena.add(sol);
  const matTerreno = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const terreno = new THREE.Mesh(new THREE.BufferGeometry(), matTerreno);
  const lado = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial({ color: 0x8c7866 }));
  const fundo = new THREE.Mesh(new THREE.CircleGeometry(R, NS), new THREE.MeshLambertMaterial({ color: 0x6f5e50 }));
  fundo.rotation.x = Math.PI / 2;
  fundo.position.y = -BASE_BLOCO;
  cena.add(terreno, lado, fundo);

  /* Marcadores: símbolos chapados sempre de frente para quem olha (como na régua e nas imagens paradas),
     centrados no ponto e desenhados por cima do terreno. */
  const chapado = (cor, ordem) => {
    const m = new THREE.MeshBasicMaterial({ color: cor, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
    return { m, ordem };
  };
  function triangulo(cima, cor, corBorda) {
    const h = 14, w = h / Math.sqrt(3);
    const geo = (escala) => {
      const f = new THREE.Shape(), hh = h * escala, ww = w * escala; // centroide no ponto
      if (cima) { f.moveTo(-ww, -hh / 3); f.lineTo(ww, -hh / 3); f.lineTo(0, (2 * hh) / 3); }
      else { f.moveTo(-ww, hh / 3); f.lineTo(ww, hh / 3); f.lineTo(0, (-2 * hh) / 3); }
      f.closePath();
      return new THREE.ShapeGeometry(f);
    };
    const g = new THREE.Group();
    const borda = chapado(corBorda, 10), miolo = chapado(cor, 11);
    const mb = new THREE.Mesh(geo(1.32), borda.m); mb.renderOrder = borda.ordem;
    const mm = new THREE.Mesh(geo(1), miolo.m); mm.renderOrder = miolo.ordem;
    g.add(mb, mm);
    return g;
  }
  const marcaAlto = triangulo(true, 0xffffff, 0x111111);   // ▲ branco com borda preta
  const marcaBaixo = triangulo(false, 0x111111, 0xffffff); // ▼ preto com borda branca
  const marcaNascente = new THREE.Group();                  // bolinha azul com borda branca
  {
    const borda = chapado(0xffffff, 12), miolo = chapado(0x08306b, 13);
    const mb = new THREE.Mesh(new THREE.CircleGeometry(4.2, 24), borda.m); mb.renderOrder = borda.ordem;
    const mm = new THREE.Mesh(new THREE.CircleGeometry(3, 24), miolo.m); mm.renderOrder = miolo.ordem;
    marcaNascente.add(mb, mm);
  }
  cena.add(marcaAlto, marcaBaixo, marcaNascente);

  const cam = new THREE.OrthographicCamera(-MEIA_LARGURA, MEIA_LARGURA, 100, -100, 1, 3000);

  /* ---------- Dados de cada nascente ---------- */
  const recursos = new Map(); // id -> { pronto, falhou, geo, geoLado, alto, baixo, nasc, texturas, hh, alvoY, uso }
  const carregador = new THREE.TextureLoader();
  const anisotropia = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  function nome(id) {
    return String(Number(id)).padStart(4, "0");
  }

  function montarGeometria(d) {
    const n = d.lado, bin = atob(d.z), dm = new Int16Array(n * n);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const dv = new DataView(bytes.buffer);
    for (let i = 0; i < n * n; i++) dm[i] = dv.getInt16(2 * i, true);
    // altura (m acima do ponto mais baixo) por interpolação bilinear do MDE de 5 m, como nas imagens
    const h = (x, y) => {
      const L = Math.min(Math.max((d.origem[1] - y) / d.res - 0.5, 0), n - 1.001);
      const C = Math.min(Math.max((x - d.origem[0]) / d.res - 0.5, 0), n - 1.001);
      const i = Math.floor(L), j = Math.floor(C), u = L - i, w = C - j, q = (a, b) => dm[a * n + b] / 10;
      return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - w) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * w;
    };
    const tx = d.textura, s = tx.circulo / tx.lado, m = tx.margem / tx.lado;
    const pos = [0, h(0, 0), 0], uv = [m + s / 2, m + s / 2], idx = [];
    for (let a = 1; a <= NR; a++) {
      const r = (R * a) / NR;
      for (let k = 0; k < NS; k++) {
        const t = (2 * Math.PI * k) / NS, x = r * Math.cos(t), y = r * Math.sin(t);
        pos.push(x, h(x, y), -y); // x = leste, -z = norte
        uv.push(m + (s * (x + R)) / (2 * R), m + (s * (y + R)) / (2 * R));
      }
    }
    for (let k = 0; k < NS; k++) idx.push(0, 1 + k, 1 + ((k + 1) % NS));
    for (let a = 1; a < NR; a++) {
      for (let k = 0; k < NS; k++) {
        const p00 = 1 + (a - 1) * NS + k, p01 = 1 + (a - 1) * NS + ((k + 1) % NS);
        const p10 = 1 + a * NS + k, p11 = 1 + a * NS + ((k + 1) % NS);
        idx.push(p00, p10, p11, p00, p11, p01);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const lp = [], li = [];
    for (let k = 0; k < NS; k++) {
      const t = (2 * Math.PI * k) / NS, x = R * Math.cos(t), y = R * Math.sin(t);
      lp.push(x, h(x, y), -y, x, -BASE_BLOCO, -y);
    }
    for (let k = 0; k < NS; k++) {
      const tS = 2 * k, bS = tS + 1, tN = 2 * ((k + 1) % NS), bN = tN + 1;
      li.push(bS, bN, tN, bS, tN, tS);
    }
    const geoLado = new THREE.BufferGeometry();
    geoLado.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
    geoLado.setIndex(li);
    geoLado.computeVertexNormals();
    // marcadores nos mesmos pontos das imagens, afastados da borda o bastante para o símbolo caber no quadro
    const lim = 90;
    const recua = ([x, y]) => { const r = Math.hypot(x, y); return r <= lim ? [x, y] : [(x * lim) / r, (y * lim) / r]; };
    const [ax, ay] = recua(d.alto), [bx, by] = recua(d.baixo);
    const rel = d.alto[2] - d.baixo[2];
    return {
      geo, geoLado,
      alto: new THREE.Vector3(ax, h(ax, ay), -ay),
      baixo: new THREE.Vector3(bx, h(bx, by), -by),
      nasc: new THREE.Vector3(0, h(0, 0), 0),
      rel,
      alvoY: (rel - BASE_BLOCO) / 2,
      // alturas sem exagero, para refazer o bloco quando o exagero muda
      real: {
        terreno: Float32Array.from(pos.filter((_, i) => i % 3 === 1)),
        lado: Float32Array.from(lp.filter((_, i) => i % 3 === 1)),
        alto: h(ax, ay), baixo: h(bx, by), nasc: h(0, 0), rel,
      },
      exagero: 1,
    };
  }

  /* Exagero vertical: multiplica as alturas (acima do ponto mais baixo) do terreno, do topo das bordas e dos
     símbolos. O fundo da base continua 14 m abaixo do ponto mais baixo. */
  function exagerar(rec) {
    if (rec.exagero === exagero) return;
    const e = exagero, r = rec.real;
    const pt = rec.geo.attributes.position;
    for (let i = 0; i < r.terreno.length; i++) pt.setY(i, r.terreno[i] * e);
    pt.needsUpdate = true;
    rec.geo.computeVertexNormals();
    rec.geo.computeBoundingSphere();
    const pl = rec.geoLado.attributes.position;
    for (let i = 0; i < r.lado.length; i += 2) pl.setY(i, r.lado[i] * e); // os pares são o topo; os ímpares, o fundo
    pl.needsUpdate = true;
    rec.geoLado.computeVertexNormals();
    rec.geoLado.computeBoundingSphere();
    rec.alto.y = r.alto * e;
    rec.baixo.y = r.baixo * e;
    rec.nasc.y = r.nasc * e;
    rec.rel = r.rel * e;
    rec.alvoY = (rec.rel - BASE_BLOCO) / 2;
    rec.exagero = e;
  }

  function carregar(id) {
    let rec = recursos.get(id);
    if (rec) { rec.uso = performance.now(); return rec; }
    rec = { pronto: false, falhou: false, uso: performance.now() };
    recursos.set(id, rec);
    const json = fetch(`${BASE}/data/relevo3d/${nome(id)}.json`).then((r) => {
      if (!r.ok) throw new Error(`relevo3d/${nome(id)}.json: ${r.status}`);
      return r.json();
    });
    const imagem = new Promise((ok, erro) => carregador.load(`${BASE}/images/relevo3d/${nome(id)}.webp`, ok, undefined, erro));
    Promise.all([json, imagem])
      .then(([d, atlas]) => {
        if (recursos.get(id) !== rec) { atlas.dispose(); return; } // descartado enquanto carregava
        Object.assign(rec, montarGeometria(d));
        atlas.colorSpace = THREE.SRGBColorSpace;
        atlas.anisotropy = anisotropia;
        const tx = d.textura;
        rec.anos = tx.anos;
        rec.texturas = tx.anos.map((ano, k) => {
          const t = atlas.clone(); // mesma imagem, outro pedaço
          t.repeat.set(1 / tx.colunas, 1 / tx.linhas);
          t.offset.set((k % tx.colunas) / tx.colunas, (tx.linhas - 1 - Math.floor(k / tx.colunas)) / tx.linhas);
          t.needsUpdate = true;
          return t;
        });
        rec.atlas = atlas;
        rec.pronto = true;
        // proporção do quadro desta nascente (a altura depende do desnível)
        document.querySelectorAll(`canvas.c3d[data-nascente="${Number(id)}"]`).forEach(ajustarProporcao);
        pendente = true;
      })
      .catch((erro) => {
        rec.falhou = true;
        console.warn("Bloco 3D indisponível; fica a imagem parada.", erro);
        document.querySelectorAll(`canvas.c3d[data-nascente="${Number(id)}"]`).forEach((c) => {
          const img = document.createElement("img");
          img.src = c.dataset.img || "";
          img.alt = c.getAttribute("aria-label") || "";
          c.replaceWith(img);
        });
      });
    liberarSobra();
    return rec;
  }

  function descartar(rec) {
    rec.geo?.dispose();
    rec.geoLado?.dispose();
    rec.texturas?.forEach((t) => t.dispose());
    rec.atlas?.dispose();
  }

  function liberarSobra() {
    if (recursos.size <= MAX_NASCENTES_EM_MEMORIA) return;
    const emUso = new Set([...visiveis].map((c) => c.dataset.nascente));
    const antigos = [...recursos.entries()].filter(([id]) => !emUso.has(id)).sort((a, b) => a[1].uso - b[1].uso);
    for (const [id, rec] of antigos.slice(0, recursos.size - MAX_NASCENTES_EM_MEMORIA)) {
      descartar(rec);
      recursos.delete(id);
    }
  }

  /* ---------- Canvases da página ---------- */
  const visiveis = new Set();
  const registrados = new WeakSet();
  let pendente = true;

  function ajustarProporcao(c) {
    c.style.aspectRatio = `${MEIA_LARGURA} / ${ALTURA_DE_FRENTE}`; // igual para todas as nascentes
  }

  function dimensionar(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(c.clientWidth * dpr)), h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (gl.width < w || gl.height < h) renderer.setSize(Math.max(gl.width, w), Math.max(gl.height, h), false);
  }

  const observaVisivel = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        const c = e.target;
        if (e.isIntersecting) {
          visiveis.add(c);
          carregar(c.dataset.nascente);
          ajustarProporcao(c);
          dimensionar(c);
        } else if (visiveis.delete(c)) {
          c.width = 1; // libera a memória do desenho fora da tela
          c.height = 1;
        }
      }
      pendente = true;
    },
    { rootMargin: "200px 0px" },
  );
  const observaTamanho = new ResizeObserver((entradas) => {
    for (const e of entradas) if (visiveis.has(e.target)) dimensionar(e.target);
    pendente = true;
  });

  function registrar(c) {
    if (registrados.has(c)) return;
    registrados.add(c);
    observaVisivel.observe(c);
    observaTamanho.observe(c);
    ajustarProporcao(c);
  }
  function procurar(raiz) {
    if (raiz.nodeType !== 1) return;
    if (raiz.matches("canvas.c3d")) registrar(raiz);
    raiz.querySelectorAll("canvas.c3d").forEach(registrar);
  }
  procurar(document.body);
  new MutationObserver((mudancas) => mudancas.forEach((m) => m.addedNodes.forEach(procurar))).observe(document.body, { childList: true, subtree: true });

  /* ---------- Arraste: gira e inclina todos os blocos juntos ---------- */
  let arrasto = null;
  /* Troca a visão. Dentro do mapa (iframe), quem manda é a página do app, para o seletor valer nos dois. */
  function aplicarVisao(nova, angulo) {
    const anterior = visao;
    visao = VISOES.includes(nova) ? nova : "2d";
    if (angulo) { vista.azimute = angulo.azimute; vista.elevacao = angulo.elevacao; } // mesmo ângulo do app
    else if (visao === "2d") { vista.azimute = 0; vista.elevacao = DE_FRENTE; }
    else if (visao === "panoramica" || anterior === "2d") vista.elevacao = MELHOR_ANGULO;
    document.documentElement.classList.toggle("modo-arraste-3d", visao === "3d");
    if (visao !== "3d" && arrasto) { arrasto = null; document.documentElement.classList.remove("arrastando-3d"); }
    pendente = true;
    document.dispatchEvent(new CustomEvent("obs-3d-visao", { detail: { visao } }));
  }
  function aplicarExagero(novo) {
    exagero = EXAGEROS.includes(Number(novo)) ? Number(novo) : 1;
    pendente = true;
    document.dispatchEvent(new CustomEvent("obs-3d-exagero", { detail: { exagero } }));
  }
  let pai = null;
  try { pai = window.parent !== window && window.parent.Relevo3D ? window.parent : null; } catch (erro) { pai = null; }
  function definirVisao(nova) {
    if (pai) pai.Relevo3D.definirVisao(nova);
    else aplicarVisao(nova);
  }
  function definirExagero(novo) {
    if (pai) { pai.Relevo3D.definirExagero(novo); return; }
    aplicarExagero(novo);
    if (exagero > 1 && visao === "2d") aplicarVisao("3d"); // de cima o exagero não aparece
  }
  if (pai) {
    aplicarVisao(pai.Relevo3D.visao, pai.Relevo3D.angulo);
    aplicarExagero(pai.Relevo3D.exagero);
    pai.document.addEventListener("obs-3d-visao", (e) => aplicarVisao(e.detail.visao));
    pai.document.addEventListener("obs-3d-exagero", (e) => aplicarExagero(e.detail.exagero));
  } else {
    aplicarVisao(visao);
    aplicarExagero(exagero);
  }

  document.addEventListener("pointerdown", (e) => {
    const c = e.target.closest ? e.target.closest("canvas.c3d") : null;
    if (!c || e.button > 0 || visao !== "3d") return;
    arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY, toque: e.pointerType === "touch" };
    try { c.setPointerCapture(e.pointerId); } catch (erro) { /* sem captura, segue pelo documento */ }
    document.documentElement.classList.add("arrastando-3d");
    if (!arrasto.toque) e.preventDefault(); // não seleciona texto
  });
  document.addEventListener("pointermove", (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
    arrasto.x = e.clientX;
    arrasto.y = e.clientY;
    vista.azimute -= dx * GIRO_POR_PX; // puxar para a direita leva a frente do bloco para a direita
    if (!arrasto.toque && dy) vista.elevacao = Math.min(ELEVACAO_MAX, Math.max(ELEVACAO_MIN, vista.elevacao + dy * INCLINACAO_POR_PX));
    pendente = true;
  });
  const soltar = (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    arrasto = null;
    document.documentElement.classList.remove("arrastando-3d");
  };
  document.addEventListener("pointerup", soltar);
  document.addEventListener("pointercancel", soltar);
  document.addEventListener("dblclick", (e) => {
    if (visao !== "3d" || !(e.target.closest && e.target.closest("canvas.c3d"))) return;
    vista.azimute = 0; // volta ao início do 3D: do sul, 40° acima do horizonte
    vista.elevacao = MELHOR_ANGULO;
    pendente = true;
  });

  /* ---------- Desenho: todos com o mesmo ângulo, ~30 quadros por segundo ---------- */
  let ultimo = 0;
  function desenhar(agora) {
    requestAnimationFrame(desenhar);
    const passo = Math.min(Math.max(agora - ultimo, 0), 100) / 1000;
    const parado = visao !== "panoramica";          // parado: só desenha quando algo mudou
    if (document.hidden || !visiveis.size) { ultimo = agora; return; }
    if (parado ? !pendente : agora - ultimo < 33) return;
    ultimo = agora;
    pendente = false;
    if (!parado) vista.azimute += VELOCIDADE * passo; // azimute crescendo = blocos girando no sentido horário (vistos de cima)
    const teta = vista.azimute, polar = Math.PI / 2 - vista.elevacao;
    for (const c of visiveis) {
      if (!c.isConnected) { visiveis.delete(c); observaVisivel.unobserve(c); observaTamanho.unobserve(c); continue; }
      const rec = recursos.get(c.dataset.nascente);
      if (!rec || !rec.pronto) continue;
      const k = rec.anos.indexOf(Number(c.dataset.ano));
      if (k < 0) continue;
      rec.uso = agora;
      exagerar(rec);
      if (c.width < 2) dimensionar(c);
      const w = c.width, h = c.height;
      terreno.geometry = rec.geo;
      lado.geometry = rec.geoLado;
      matTerreno.map = rec.texturas[k];
      marcaAlto.position.copy(rec.alto);
      marcaBaixo.position.copy(rec.baixo);
      marcaNascente.position.copy(rec.nasc);
      const q = enquadramento(rec.rel, vista.elevacao);
      cam.top = q.hh;
      cam.bottom = -q.hh;
      cam.left = -q.hw;
      cam.right = q.hw;
      cam.updateProjectionMatrix();
      cam.position.set(1000 * Math.sin(polar) * Math.sin(teta), rec.alvoY + 1000 * Math.cos(polar), 1000 * Math.sin(polar) * Math.cos(teta));
      cam.lookAt(0, rec.alvoY, 0);
      for (const mk of [marcaAlto, marcaBaixo, marcaNascente]) mk.quaternion.copy(cam.quaternion); // de frente para a câmera
      renderer.setViewport(0, 0, w, h);
      renderer.setScissor(0, 0, w, h);
      renderer.render(cena, cam);
      const ctx = c.getContext("2d");
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(gl, 0, gl.height - h, w, h, 0, 0, w, h);
    }
  }
  requestAnimationFrame(desenhar);

  gl.addEventListener("webglcontextlost", (e) => { e.preventDefault(); });
  gl.addEventListener("webglcontextrestored", () => {
    recursos.forEach(descartar);
    recursos.clear();
    visiveis.forEach((c) => carregar(c.dataset.nascente));
    pendente = true;
  });

  window.Relevo3D = {
    versao: "1.2.15",
    meiaLargura: MEIA_LARGURA,
    alturaDeFrente: ALTURA_DE_FRENTE,
    segundosPorVolta: (2 * Math.PI) / VELOCIDADE,
    get visao() { return visao; },
    get angulo() { return { azimute: vista.azimute, elevacao: vista.elevacao }; },
    definirVisao,
    exageros: EXAGEROS,
    get exagero() { return exagero; },
    definirExagero,
    get elevacaoGraus() { return vista.elevacao / GRAU; },
    get azimuteGraus() { return vista.azimute / GRAU; },
    get desenhando() { return visiveis.size; },
    get emMemoria() { return recursos.size; },
  };
  document.dispatchEvent(new Event("obs-3d-pronto"));
}
