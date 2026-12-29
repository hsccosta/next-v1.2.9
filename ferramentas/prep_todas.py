"""Dados do 3D do app (v.1.2.12), para todas as nascentes.

Por nascente NNNN:
  data/relevo3d/NNNN.json   alturas do MDE de 5 m (+-105 m), em decímetros acima do ponto mais baixo, e os pontos
                            mais alto, mais baixo e da nascente (os mesmos das imagens);
  images/relevo3d/NNNN.webp textura vista de cima com os 8 anos (4 colunas x 2 linhas, 2016-2019 em cima),
                            cada ano em 256 px: classes do MapBiomas (das imagens 2D), curvas de 5 m, APP de 50 m,
                            seta do declive (branca no fundo escuro, preta no claro) e contorno branco do que mudou desde o ano anterior.
Uso: python3 prep_todas.py SAIDA 1-1326
"""
import sys, os, json, base64
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
import vista3d_final as V

# pastas de entrada (mude com as variáveis de ambiente PNG_2D e MDE_NPZ; no Windows: Downloads\lulc e
# Downloads\lulc_relevo\_script\mde_nascentes.npz). Precisa de vista3d_final.py na mesma pasta.
PNG = os.environ.get('PNG_2D', '/home/claude/lulc_gerar/saida')
# cicatrizes de fogo (v.1.2.14): imagens 1200 x 1200 px de fire_2016-2025 (círculo de 100 m com centro em 599,5 px e raio
# de 585,5 px; fogo em vermelho) e a tabela data/fogo_2016_2025.json, que diz quais nascentes e anos têm fogo
FOGO_DIR = os.environ.get('FOGO_DIR', '/mnt/user-data/uploads/observatório das nascentes/fire_2016-2025/fire_2016-2025')
FOGO = json.load(open(os.environ.get('FOGO_JSON', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'fogo_2016_2025.json')), encoding='utf-8'))['nascentes']
FOGO_C, FOGO_R = 599.5, 585.5
COR_FOGO, ALFA_FOGO = np.array([1.0, 0.27, 0.0]), 0.55             # laranja-avermelhado translúcido
# seta do declive (v.1.2.15): branca com borda escura sobre fundo escuro, preta com borda branca sobre fundo claro.
# O fundo é a média da luminosidade (L* da CIE) dos pixels sob a seta e a borda, já com o fogo e as linhas do ano.
# Com o limite em 55: floresta, silvicultura, água e área urbana contam como escuros; pastagem, mosaico de usos,
# lavouras e as cicatrizes de fogo sobre pastagem, como claros.
FUNDO_CLARO_L = 55

def cores_da_seta(fundo):
    """(cor da seta, cor da borda) para os pixels do fundo (RGB de 0 a 1, sRGB)."""
    lin = np.where(fundo <= .04045, fundo / 12.92, ((fundo + .055) / 1.055) ** 2.4)
    Y = float((lin @ np.array([.2126, .7152, .0722])).mean())
    L = 116 * np.cbrt(Y) - 16 if Y > .008856 else 903.3 * Y
    return (.05, 1.0) if L >= FUNDO_CLARO_L else (1.0, .05)

NPZ = os.environ.get('MDE_NPZ', '/mnt/user-data/uploads/Downloads/lulc_relevo/_script/mde_nascentes.npz')
ANOS = list(range(2016, 2024))
N, MARGEM = 248, 4                 # o círculo ocupa 248 px; 4 px de borda repetida em volta (256 px por ano)
CORTE = 105                        # alturas de -105 a +105 m (42 x 42 células de 5 m)
Z = None

def grade():
    v = np.linspace(-100, 100, N); gx, gy = np.meshgrid(v, v[::-1]); return gx, gy

def interpola(z, gx, gy):
    L, C = (V.MEIO - gy) / V.RES - .5, (gx + V.MEIO) / V.RES - .5
    a, b = L.astype(int), C.astype(int); u, w = L - a, C - b
    return (z[a, b] * (1 - u) + z[a + 1, b] * u) * (1 - w) + (z[a, b + 1] * (1 - u) + z[a + 1, b + 1] * u) * w

def mascara_fogo(i, ano, gx, gy):
    """Área queimada no ano, na grade da textura (None se a nascente não teve fogo naquele ano)."""
    if str(ano) not in FOGO.get(str(i), {}): return None
    a = np.asarray(Image.open(f'{FOGO_DIR}/{ano}/{i:04d}.png').convert('RGB'))
    px = np.clip(np.rint(FOGO_C + gx * FOGO_R / 100), 0, 1199).astype(int)
    py = np.clip(np.rint(FOGO_C - gy * FOGO_R / 100), 0, 1199).astype(int)
    s = a[py, px].astype(int)
    m = (s[..., 0] > 150) & (s[..., 1] < 120) & (s[..., 2] < 120)
    return ~V.engorda(~V.engorda(m, 1), 1)                             # fecha o risco do círculo de 50 m desenhado na imagem

def uma(i):
    global Z
    if Z is None: Z = np.load(NPZ)['Z']
    z = Z[i - 1].astype(float)
    gx, gy = grade(); r = np.hypot(gx, gy); dentro = r <= 100
    zi = interpola(z, gx, gy)
    g = V.relevo(z)                                                     # mesmos pontos das imagens (grade de 0,25 m)
    alto, baixo, zn = g['alto'], g['baixo'], g['zn']
    gyz, gxz = np.gradient(z, V.RES); gyz = -gyz                       # declive médio no círculo de 100 m
    cc = (np.arange(z.shape[0]) + .5) * V.RES - V.MEIO; X, Y = np.meshgrid(cc, cc[::-1]); m = np.hypot(X, Y) <= 100
    dx, dy = -float(gxz[m].mean()), -float(gyz[m].mean())
    faixa = np.floor(zi / V.EQUID); lin = np.zeros_like(dentro)
    for ax in (0, 1): lin |= faixa != np.roll(faixa, 1, axis=ax)
    lin = lin | np.roll(lin, 1, axis=0) | np.roll(lin, 1, axis=1)          # curvas de 5 m com 2 px (dobro, v.1.2.13)
    lin &= dentro
    app = np.abs(r - 50) < .6
    seta = borda = np.zeros_like(dentro)
    nrm = np.hypot(dx, dy)
    if nrm > 1e-6:
        ux, uy = dx / nrm, dy / nrm; al = gx * ux + gy * uy; tr = gx * -uy + gy * ux
        # seta grossa (haste de 4,4 m, ponta de 20 m) com borda fina; a cor depende do fundo de cada ano (v.1.2.15)
        seta = ((al >= 2.6) & (al <= 28) & (np.abs(tr) <= 2.2)) | ((al >= 28) & (al <= 40) & (np.abs(tr) <= (40 - al) * .85))
        borda = V.engorda(seta, 1) & ~seta
    fora = r > 99.4                                                     # fora do círculo: repete a cor da borda
    fi = np.clip(np.rint((100 - gy[fora] * 99.4 / r[fora]) / 200 * (N - 1)), 0, N - 1).astype(int)
    fj = np.clip(np.rint((gx[fora] * 99.4 / r[fora] + 100) / 200 * (N - 1)), 0, N - 1).astype(int)
    lado = N + 2 * MARGEM
    atlas = np.zeros((2 * lado, 4 * lado, 3), 'uint8'); q_ant = None
    for k, ano in enumerate(ANOS):
        q = V.amostra_png(f'{PNG}/{ano}/{i:04d}.png', dict(gx=gx, gy=gy, r=r))
        c = q[..., :3].astype(float) / 255
        fogo = mascara_fogo(i, ano, gx, gy)
        if fogo is not None:                                            # cicatriz de fogo do ano, translúcida, por baixo das linhas
            fogo &= dentro
            c[fogo] = c[fogo] * (1 - ALFA_FOGO) + COR_FOGO * ALFA_FOGO
        c[lin] *= .55
        c[app] = .05
        if q_ant is not None:
            mud = (np.abs(q[..., :3].astype(np.int16) - q_ant[..., :3].astype(np.int16)).sum(-1) > 24) & dentro
            if mud.any(): c[V.engorda(mud, 2) & ~mud & dentro] = 1          # contorno branco com 2 px (dobro, v.1.2.13)
        pe = (seta | borda) & dentro
        if pe.any():
            cor_seta, cor_borda = cores_da_seta(c[pe])
            c[borda & dentro] = cor_borda; c[seta & dentro] = cor_seta
        c[fora] = c[fi, fj]
        q_ant = q
        t = np.pad((np.clip(c, 0, 1) * 255 + .5).astype('uint8'), ((MARGEM, MARGEM), (MARGEM, MARGEM), (0, 0)), mode='edge')
        lin_, col_ = divmod(k, 4)
        atlas[lin_ * lado:(lin_ + 1) * lado, col_ * lado:(col_ + 1) * lado] = t
    k0 = (V.MEIO - CORTE) // V.RES; n = 2 * CORTE // V.RES
    zc = z[k0:k0 + n, k0:k0 + n]
    base = baixo[2]
    dm = np.clip(np.rint((zc - base) * 10), -32768, 32767).astype('<i2')
    dados = dict(v=1, lado=n, res=V.RES, origem=[-CORTE, CORTE], base=round(base, 2),
                 z=base64.b64encode(dm.tobytes()).decode(),
                 alto=[round(alto[0], 2), round(alto[1], 2), round(alto[2], 2)],
                 baixo=[round(baixo[0], 2), round(baixo[1], 2), round(baixo[2], 2)],
                 nascente=round(zn, 2), textura=dict(lado=lado, circulo=N, margem=MARGEM, colunas=4, linhas=2, anos=ANOS))
    return i, atlas, dados

def grava(saida, i, atlas, dados):
    for p in ('data/relevo3d', 'images/relevo3d'): os.makedirs(f'{saida}/{p}', exist_ok=True)
    Image.fromarray(atlas).save(f'{saida}/images/relevo3d/{i:04d}.webp', format='WEBP', quality=82, method=5)
    with open(f'{saida}/data/relevo3d/{i:04d}.json', 'w') as f: json.dump(dados, f, separators=(',', ':'))

if __name__ == '__main__':
    saida, faixa = sys.argv[1], sys.argv[2]
    a, _, b = faixa.partition('-'); ids = list(range(int(a), int(b or a) + 1))
    ids = [i for i in ids if not os.path.exists(f'{saida}/images/relevo3d/{i:04d}.webp')]
    erros = []
    with ProcessPoolExecutor(2) as ex:
        for k, fut in enumerate([ex.submit(uma, i) for i in ids]):
            try:
                grava(saida, *fut.result())
            except Exception as e:
                erros.append(f'{ids[k]}: {e}')
            if k % 100 == 0: print('feitas', k, flush=True)
    print('fim', len(ids) - len(erros), 'erros', len(erros), erros[:10], flush=True)
