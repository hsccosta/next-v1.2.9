"""Vista 3D sem exagero, versão final de 27/12/2026 (base: vista3d_nascentes.py do Albers, Copernicus GLO-30).
Símbolos: ▲ branco = ponto mais alto, ▼ preto = ponto mais baixo (no círculo de 100 m), ponto azul = nascente,
curvas de 5 m, seta branca saindo da nascente no sentido médio do declive (círculo de 100 m),
contorno branco do que mudou de classe desde o ano anterior, linha preta = APP de 50 m. Sem régua e sem texto.
A régua de altitudes fica no app (uma por sequência), não nas imagens. 2016 não tem contorno (não há ano anterior).
Uso: python3 vista3d_final.py gera PASTA_PNG_2D mde_nascentes.npz SAIDA_PNG SAIDA_WEBP 1-1326 2016-2023 A"""
import os, sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont

EXAGERO, INCL = 1.0, 55.0
PASSO, BASE = 0.25, 14.0
MEIO, RES = 160, 5
AZ, ALT = 315, 45
R_MARCA, EQUID = 6.0, 5.0
ESTILO = "A"
CORES = {
    "A": dict(alto=(1, 1, 1), alto_borda=(.05, .05, .05), baixo=(.05, .05, .05), baixo_borda=(1, 1, 1),
              curva=None, curva_fator=.55, seta=(1, 1, 1), seta_borda=(.05, .05, .05), regua=(40, 40, 40), numeros=False),
    "B": dict(alto=(1, .56, 0), alto_borda=(.2, .1, 0), baixo=(.16, .71, .96), baixo_borda=(.02, .1, .25),
              curva=(.48, .37, .23), curva_fator=None, seta=(.08, .40, .75), seta_borda=(1, 1, 1), regua=(123, 94, 59), numeros=True),
}
FONTE = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

def grade():
    n = int(200 / PASSO) + 1; v = np.linspace(-100, 100, n); gx, gy = np.meshgrid(v, v[::-1]); return n, gx, gy

def relevo(z):
    n, gx, gy = grade()
    L, C = (MEIO - gy) / RES - .5, (gx + MEIO) / RES - .5
    i, j = L.astype(int), C.astype(int); u, w = L - i, C - j
    bil = lambda q: (q[i, j] * (1 - u) + q[i + 1, j] * u) * (1 - w) + (q[i, j + 1] * (1 - u) + q[i + 1, j + 1] * u) * w
    zi = bil(z); r = np.hypot(gx, gy); dentro = r <= 99.2
    zm = np.where(dentro, zi, np.nan); kmax = np.nanargmax(zm); kmin = np.nanargmin(zm)
    return dict(n=n, gx=gx, gy=gy, r=r, dentro=dentro, zi=zi, bil=bil,
                alto=(float(gx.flat[kmax]), float(gy.flat[kmax]), float(zi.flat[kmax])),
                baixo=(float(gx.flat[kmin]), float(gy.flat[kmin]), float(zi.flat[kmin])), zn=float(zi[n // 2, n // 2]))

def geometria(z):
    g = relevo(z); n, gx, gy, r, dentro, zi = g["n"], g["gx"], g["gy"], g["r"], g["dentro"], g["zi"]
    dy, dx = np.gradient(z * EXAGERO, RES); dy = -dy; a, h = np.radians(AZ), np.radians(ALT)
    s = g["bil"]((np.sin(h) - np.cos(h) * (dx * np.sin(a) + dy * np.cos(a))) / np.sqrt(1 + dx**2 + dy**2))
    t = np.radians(INCL); zz = (zi - zi[dentro].min()) * EXAGERO + BASE
    alto = gy * np.sin(t) + zz * np.cos(t); base = gy * np.sin(t)
    topo = alto[dentro].max(); H = int((topo - base[dentro].min()) / PASSO) + 4
    A = ((topo - alto) / PASSO).astype(int) + 1; B = ((topo - base) / PASSO).astype(int) + 1
    idx = np.full(H * n, -1, "int32"); col = np.arange(n)
    for k in range(n):
        c = col[dentro[k]]
        if not len(c): continue
        a0, b0 = A[k, c], B[k, c]; tam = b0 - a0 + 1
        ini = np.repeat(a0 - np.r_[0, np.cumsum(tam)[:-1]], tam) + np.arange(tam.sum())
        idx[ini * n + np.repeat(c, tam)] = -2
        for q in range(4): idx[(a0 + q) * n + c] = k * n + c
    p = np.sin(h)
    g.update(H=H, idx=idx, esc=1 - .5 * np.clip((p - s) / p, 0, 1), luz=.15 * np.clip((s - p) / (1 - p), 0, 1))
    gyz, gxz = np.gradient(z, RES); gyz = -gyz
    cc = (np.arange(z.shape[0]) + .5) * RES - MEIO; X, Y = np.meshgrid(cc, cc[::-1]); m = np.hypot(X, Y) <= 100
    g["declive"] = (-float(gxz[m].mean()), -float(gyz[m].mean()))
    # linha do topo do terreno (para centrar a régua)
    g["topo_px"] = int(np.median(A[dentro]))
    return g

def triangulo(gx, gy, px, py, R, cima):
    u = gx - px; v = (gy - py) * (1 if cima else -1)
    return (v >= -R / 2) & (v <= R) & (np.abs(u) <= (R - v) / np.sqrt(3))

def recua(x, y, lim):
    rr = np.hypot(x, y); return (x, y) if rr <= lim else (x * lim / rr, y * lim / rr)

def engorda(m, d):
    o = m.copy()
    for s in range(1, d + 1):
        for ax in (0, 1): o |= np.roll(m, s, ax) | np.roll(m, -s, ax)
    return o

def amostra_png(arq, g):
    im = np.asarray(Image.open(arq).convert("RGBA")); a = im[..., 3] > 127
    ys, xs = np.where(a); lx, ly = xs.max() - xs.min() + 1, ys.max() - ys.min() + 1
    e = (lx + ly) / 400; cx, cy = (xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2
    if abs(lx - ly) > 3 * e: raise ValueError("recorte circular deformado")
    def amostra(f):
        X = np.clip(np.rint(cx + g["gx"] * e * f), 0, im.shape[1] - 1).astype(int)
        Y = np.clip(np.rint(cy - g["gy"] * e * f), 0, im.shape[0] - 1).astype(int)
        return im[Y, X]
    q = amostra(1).copy()
    for f in (.99, .98, .97):
        falta = (q[..., 3] < 128) & (g["r"] <= 99.2)
        if not falta.any(): break
        q[falta] = amostra(f)[falta]
    if ((q[..., 3] < 128) & (g["r"] <= 99.2)).any(): raise ValueError("falha dentro do círculo")
    return q

def camadas_fixas(g):
    """Curvas, APP, seta e triângulos não mudam de um ano para outro: calcula uma vez por nascente."""
    K = CORES[ESTILO]; gx, gy, r, dentro = g["gx"], g["gy"], g["r"], g["dentro"]
    faixa = np.floor(g["zi"] / EQUID); lin = np.zeros_like(dentro)
    for ax in (0, 1): lin |= faixa != np.roll(faixa, 1, axis=ax)
    camadas = [(engorda(lin, 1) & dentro, "curva")]
    camadas.append(((np.abs(r - 50) < .45), (.05, .05, .05)))                       # APP de 50 m
    seta_fixa = []
    dx, dy = g["declive"]; nrm = np.hypot(dx, dy)
    if nrm > 1e-6:
        ux, uy = dx / nrm, dy / nrm; al = gx * ux + gy * uy; tr = gx * -uy + gy * ux
        seta = ((al >= 2.6) & (al <= 30) & (np.abs(tr) <= 1.0)) | ((al >= 30) & (al <= 40) & (np.abs(tr) <= (40 - al) * .55))
        seta_fixa = [(engorda(seta, 3) & ~seta & dentro, K["seta_borda"]), (seta & dentro, K["seta"])]
    lim = 99.2 - R_MARCA - 1.5; tri = []
    for (pt, cima, cor, borda) in ((g["alto"], True, K["alto"], K["alto_borda"]), (g["baixo"], False, K["baixo"], K["baixo_borda"])):
        px, py = recua(pt[0], pt[1], lim)
        tri += [(triangulo(gx, gy, px, py, R_MARCA + 1.6, cima) & dentro, borda), (triangulo(gx, gy, px, py, R_MARCA, cima) & dentro, cor)]
    g["fixas_antes"] = camadas; g["fixas_depois"] = seta_fixa + tri + [((r < 2.6), (1, 1, 1)), ((r < 1.9), (.03, .19, .42))]

def desenha(arq, g, q_ant=None):
    """Devolve (imagem, amostra) para reaproveitar a amostra como "ano anterior" do próximo ano."""
    K = CORES[ESTILO]; dentro = g["dentro"]
    if "fixas_antes" not in g: camadas_fixas(g)
    q = amostra_png(arq, g); c = q[..., :3] / 255.0
    c = c * g["esc"][..., None]; c += (1 - c) * g["luz"][..., None]
    for m, cor in g["fixas_antes"]:
        if cor == "curva": c[m] *= K["curva_fator"]
        else: c[m] = cor
    if q_ant is not None:                                                            # contorno branco do que mudou
        mud = (np.abs(q[..., :3].astype(np.int16) - q_ant[..., :3].astype(np.int16)).sum(-1) > 24) & dentro
        if mud.any(): c[engorda(mud, 3) & ~mud & dentro] = 1
    for m, cor in g["fixas_depois"]: c[m] = cor
    n, idx = g["n"], g["idx"]; out = np.zeros((len(idx), 4), "uint8")
    ok = idx >= 0; out[ok, :3] = (np.clip(c.reshape(-1, 3)[idx[ok]], 0, 1) * 255 + .5).astype("uint8")
    w = np.where(idx == -2)[0]
    out[w, :3] = (np.array([.55, .47, .40]) * (.95 - .1 * (w % n) / n)[:, None] * 255).astype("uint8")
    out[idx != -1, 3] = 255
    return Image.fromarray(out.reshape(g["H"], n, 4), "RGBA"), q   # sem régua: ela fica no app

def com_regua(bloco, g, K):
    """Régua tracejada à direita, na mesma escala vertical do bloco (sem exagero): 1 m = cos(55°)/0,25 px."""
    k = np.cos(np.radians(INCL)) / PASSO
    zmax, zmin, zn = g["alto"][2], g["baixo"][2], g["zn"]
    larg = 190 if K["numeros"] else 70
    W, H = bloco.width + larg, bloco.height
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0)); im.paste(bloco, (0, 0))
    d = ImageDraw.Draw(im); x = bloco.width + 34
    meio = g["topo_px"] + (H - g["topo_px"]) * .35
    y_alto = meio - (zmax - zmin) * k / 2; y_baixo = meio + (zmax - zmin) * k / 2; y_nasc = y_baixo - (zn - zmin) * k
    cor = tuple(K["regua"]) + (255,)
    y = y_alto
    while y < y_baixo:                                                   # linha tracejada
        d.line([(x, y), (x, min(y + 9, y_baixo))], fill=cor, width=3); y += 16
    def tri(yc, cima, fill, borda):
        s = 13; pts = [(x - s, yc + s * .55), (x + s, yc + s * .55), (x, yc - s * .95)] if cima else [(x - s, yc - s * .55), (x + s, yc - s * .55), (x, yc + s * .95)]
        d.polygon(pts, fill=tuple(int(v * 255) for v in fill) + (255,), outline=tuple(int(v * 255) for v in borda) + (255,), width=3)
    tri(y_alto, True, K["alto"], K["alto_borda"]); tri(y_baixo, False, K["baixo"], K["baixo_borda"])
    d.ellipse([x - 9, y_nasc - 9, x + 9, y_nasc + 9], fill=(255, 255, 255, 255)); d.ellipse([x - 6, y_nasc - 6, x + 6, y_nasc + 6], fill=(8, 48, 107, 255))
    if K["numeros"]:
        f = ImageFont.truetype(FONTE, 24)
        for yy, v in ((y_alto, zmax), (y_nasc, zn), (y_baixo, zmin)):
            d.text((x + 22, yy - 14), f"{v:.0f} m", fill=cor, font=f)
    return im

def _uma(args):
    i, z, png, saida, web, anos = args; feitos, erros, g, q_ant = 0, [], None, None
    for ano in sorted(anos):
        alvo = os.path.join(saida, ano, f"{i:04d}.png"); alvo_w = os.path.join(web, ano, f"{i:04d}.webp") if web else None
        if os.path.exists(alvo) and (not web or os.path.exists(alvo_w)): q_ant = None; continue
        try:
            if g is None: g = geometria(z.astype(float))
            if q_ant is None:
                ant = os.path.join(png, str(int(ano) - 1), f"{i:04d}.png")
                q_ant = amostra_png(ant, g) if os.path.exists(ant) else None
            img, q_ant = desenha(os.path.join(png, ano, f"{i:04d}.png"), g, q_ant)
            img.save(alvo + ".parcial", format="PNG", compress_level=6); os.replace(alvo + ".parcial", alvo)
            if web:
                wimg = img.resize((240, round(img.height * 240 / img.width)), Image.LANCZOS)
                wimg.save(alvo_w + ".parcial", format="WEBP", quality=85, method=4); os.replace(alvo_w + ".parcial", alvo_w)
            feitos += 1
        except Exception as ex: erros.append(f"{ano}/{i:04d}: {ex}")
    return feitos, erros

def lista(t):
    r = []
    for p in t.split(","):
        a, _, b = p.partition("-"); r += range(int(a), int(b or a) + 1)
    return r

def gera(png, npz, saida, web, ids, anos, estilo="A"):
    from concurrent.futures import ProcessPoolExecutor
    global ESTILO; ESTILO = estilo
    if os.path.realpath(png) == os.path.realpath(saida): sys.exit("A saída não pode ser a pasta dos originais.")
    anos = [str(a) for a in lista(anos)]; Z = np.load(npz)["Z"]; web = None if web == "-" else web
    for a in anos:
        os.makedirs(os.path.join(saida, a), exist_ok=True)
        if web: os.makedirs(os.path.join(web, a), exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        R = list(ex.map(_uma, [(i, Z[i - 1], png, saida, web, anos) for i in lista(ids)], chunksize=2))
    print("gravadas", sum(r[0] for r in R), "erros", sum(len(r[1]) for r in R), flush=True)
    for r in R:
        for m in r[1]: print(m)

if __name__ == "__main__":
    if sys.argv[1] == "gera": gera(*sys.argv[2:])
