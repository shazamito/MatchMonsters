#!/usr/bin/env python3
"""Trata as ilustrações dos monstros geradas fora do repositório (IA de imagem) e grava em
apps/web/src/assets/monsters/<formId>.webp.

Uso: python3 tools/art/prepare-monsters.py <pasta-ou-arquivos...> [--rembg] [--size 512]

- O nome do arquivo deve ser o nome do monstro (ex.: Ignix.png, infernox.jpg); acentos/espaços são ignorados.
- Fundo: imagens já transparentes são mantidas; fundo branco/liso é removido por preenchimento a partir das bordas
  (ou com o modelo rembg, se instalado e com --rembg).
- Recorta no contorno, centraliza com o "chão" a 94% da altura, quadrado de --size px, WebP com transparência.
"""
import re
import sys
import unicodedata
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/src/assets/monsters'
CATALOG = ROOT / 'packages/game-content/src/catalog.ts'


def form_ids() -> set[str]:
    return set(re.findall(r"id: '([a-z0-9]+)', name:", CATALOG.read_text(encoding='utf-8')))


def norm(name: str) -> str:
    s = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]', '', s)


def remove_flat_background(img: Image.Image, tol: int = 38) -> Image.Image:
    """Remove o fundo liso ligado às bordas (flood fill por cor parecida com a dos cantos)."""
    rgba = np.array(img.convert('RGBA'))
    if (rgba[..., 3] < 250).mean() > 0.05:  # já tem transparência
        return img.convert('RGBA')
    rgb = rgba[..., :3].astype(np.int32)
    h, w = rgb.shape[:2]
    corners = np.array([rgb[0, 0], rgb[0, w - 1], rgb[h - 1, 0], rgb[h - 1, w - 1]])
    bg = np.median(corners, axis=0)
    close = np.abs(rgb - bg).max(axis=2) <= tol
    seen = np.zeros((h, w), bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if close[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if close[y, x] and not seen[y, x]:
                seen[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and close[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                q.append((ny, nx))
    alpha = Image.fromarray(np.where(seen, 0, 255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.8))
    # tira o halo branco das bordas puxando a cor das bordas para longe do fundo
    a = np.array(alpha).astype(np.float32) / 255
    edge = (a > 0) & (a < 1)
    out = rgba.copy()
    for c in range(3):
        ch = out[..., c].astype(np.float32)
        ch[edge] = np.clip((ch[edge] - bg[c] * (1 - a[edge])) / np.maximum(a[edge], 0.2), 0, 255)
        out[..., c] = ch.astype(np.uint8)
    out[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(out)


def remove_rembg(img: Image.Image) -> Image.Image:
    from rembg import remove  # type: ignore

    return remove(img.convert('RGBA'))


def frame(img: Image.Image, size: int) -> Image.Image:
    bbox = img.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox()
    if not bbox:
        raise ValueError('imagem vazia depois de remover o fundo')
    img = img.crop(bbox)
    w, h = img.size
    usable = size * 0.9
    s = min(usable / w, usable / h)
    img = img.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    x = (size - img.width) // 2
    y = round(size * 0.94) - img.height
    canvas.alpha_composite(img, (x, max(0, y)))
    return canvas


def main(argv: list[str]) -> int:
    use_rembg = '--rembg' in argv
    size = 512
    if '--size' in argv:
        size = int(argv[argv.index('--size') + 1])
    paths: list[Path] = []
    for a in argv:
        if a.startswith('--') or a.isdigit():
            continue
        p = Path(a)
        paths += sorted(x for x in p.iterdir() if x.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp')) if p.is_dir() else [p]
    ids = form_ids()
    OUT.mkdir(parents=True, exist_ok=True)
    done, skipped = [], []
    for p in paths:
        fid = norm(p.stem)
        if fid not in ids:
            skipped.append(p.name)
            continue
        img = Image.open(p)
        img = remove_rembg(img) if use_rembg else remove_flat_background(img)
        frame(img, size).save(OUT / f'{fid}.webp', 'WEBP', quality=88, method=6)
        done.append(fid)
    print(f'{len(done)} gravadas em {OUT.relative_to(ROOT)}: {", ".join(done)}')
    if skipped:
        print('Ignoradas (nome não bate com nenhum monstro):', ', '.join(skipped))
    missing = sorted(ids - {f.stem for f in OUT.glob("*.webp")})
    print(f'Faltam {len(missing)}: {", ".join(missing)}')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
