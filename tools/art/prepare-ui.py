#!/usr/bin/env python3
"""Trata as imagens de interface geradas fora do repositório (gemas, troféu, logo...) e grava em
apps/web/src/assets/ui/<nome>.webp.

Uso: python3 tools/art/prepare-ui.py <arquivos...> [--size 256]
     python3 tools/art/prepare-ui.py --fundo <arquivos...>   (cenários e fundos: sem recorte, lado maior 1920 px,
                                                          gravados em apps/web/src/assets/cenas/)

- O nome do arquivo (sem extensão) vira o nome do asset (ex.: gema-fogo.jpeg -> gema-fogo.webp).
- O fundo sai por IA (rembg, modelo isnet-general-use; `pip install "rembg[cpu]"`).
- Recorta no contorno, centraliza num quadrado com 4% de margem, --size px, WebP com transparência.
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'apps/web/src/assets/ui'


def main() -> None:
    args = sys.argv[1:]
    size = 256
    if '--size' in args:
        i = args.index('--size')
        size = int(args[i + 1])
        del args[i:i + 2]
    if '--fundo' in args:
        args.remove('--fundo')
        out = ROOT / 'apps/web/src/assets/cenas'
        out.mkdir(parents=True, exist_ok=True)
        for f in args:
            p = Path(f)
            img = Image.open(p).convert('RGB')
            img.thumbnail((1920, 1920), Image.LANCZOS)
            dst = out / f'{p.stem.lower()}.webp'
            img.save(dst, 'WEBP', quality=78, method=6)
            print(dst.relative_to(ROOT), img.size, dst.stat().st_size)
        return
    from rembg import new_session, remove

    session = new_session('isnet-general-use')
    OUT.mkdir(parents=True, exist_ok=True)
    for f in args:
        p = Path(f)
        img = remove(Image.open(p).convert('RGB'), session=session).convert('RGBA')
        a = img.getchannel('A').point(lambda v: 0 if v < 12 else v)
        img.putalpha(a)
        img = img.crop(a.getbbox())
        side = int(max(img.size) * 1.08)
        sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
        sq.paste(img, ((side - img.width) // 2, (side - img.height) // 2))
        sq = sq.resize((size, size), Image.LANCZOS)
        dst = OUT / f'{p.stem.lower()}.webp'
        sq.save(dst, 'WEBP', quality=88, method=6)
        print(dst.relative_to(ROOT), dst.stat().st_size)


if __name__ == '__main__':
    main()
