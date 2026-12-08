#!/usr/bin/env python3
"""星座の絵（本人が ChatGPT で作った画像と、Codex が作った画像）を、アプリ用に小さくする。

使い方（web/ の中で）:
    python3 tools/make_art_images.py

../星座の絵_依頼/受け取り/<星座のキー>.png（1024×1024・背景は透明）を読み、
img/art/<星座のキー>.webp（512×512）を作る。もとの画像は変えない。
はしの数ピクセルは透明にする（生成の絵は、はしに不要な画素が残ることがあるため）。
絵を足したら、js/data/art-images.js の ART_IMAGES にもその星座を足す（位置合わせの値は 下絵/下絵の位置合わせ.json）。
"""
import os
import sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', '星座の絵_依頼', '受け取り')
OUT = os.path.join(HERE, '..', 'img', 'art')
SIZE = 512
EDGE = 4  # はしから何ピクセルを透明にするか（小さくした後の大きさで）
# 体のとちゅうで終わる絵を、なだらかに消す。{キー: (ここから消えはじめる x, ここで消える x)}（もとの 1024 の大きさで。右へ向かって消す）
# おうし座は前半身だけの絵。もとの絵は後ろが 56px ほどで消え、まっすぐ切ったように見えるので、約4倍の幅でぼかす（v0.17.1）
FADE_RIGHT = {'taurus': (600, 880)}


def fade_right(im, x0, x1):
    """x0 から x1 へ向かって、絵をなだらかに透明にする（x1 より右は透明）"""
    w, h = im.size
    k = w / 1024.0
    a, b = x0 * k, x1 * k
    px = im.load()
    for x in range(int(a), w):
        t = min(1.0, (x - a) / max(1.0, b - a))
        keep = (1 - t) ** 1.6  # はじめは早く、終わりはゆっくり消える（霧にとけるように）
        for y in range(h):
            r, g, bl, al = px[x, y]
            if al:
                px[x, y] = (r, g, bl, int(al * keep))


def main():
    os.makedirs(OUT, exist_ok=True)
    total = 0
    names = sorted(f for f in os.listdir(SRC) if f.endswith('.png'))
    if not names:
        sys.exit('画像がありません: ' + SRC)
    for name in names:
        im = Image.open(os.path.join(SRC, name)).convert('RGBA')
        if im.size[0] != im.size[1]:
            sys.exit(name + ' が正方形ではありません')
        im = im.resize((SIZE, SIZE), Image.LANCZOS)
        if name[:-4] in FADE_RIGHT:
            fade_right(im, *FADE_RIGHT[name[:-4]])
        px = im.load()
        for i in range(SIZE):
            for e in range(EDGE):
                for x, y in ((i, e), (i, SIZE - 1 - e), (e, i), (SIZE - 1 - e, i)):
                    r, g, b, _ = px[x, y]
                    px[x, y] = (r, g, b, 0)
        out = os.path.join(OUT, name[:-4] + '.webp')
        im.save(out, 'WEBP', quality=80, method=6)
        size = os.path.getsize(out)
        total += size
        print('%-16s %6.1f KB' % (os.path.basename(out), size / 1024))
    print('合計 %.1f KB（%d 枚）' % (total / 1024, len(names)))


if __name__ == '__main__':
    main()
