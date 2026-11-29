#!/usr/bin/env python3
"""版を上げる。 使い方: python3 tools/bump_version.py 0.4.1

index.html の ?v= と画面の版番号、すべての JS の import に同じ ?v= を付ける。
（import に付けないと、更新直後に新しいファイルと古いファイルが混ざって動かなくなる）
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ver = sys.argv[1] if len(sys.argv) > 1 else None
if not ver or not re.fullmatch(r"\d+\.\d+\.\d+", ver):
    sys.exit("版を 0.4.1 のように指定してください")

index = ROOT / "index.html"
html = index.read_text(encoding="utf-8")
html = re.sub(r"\?v=[0-9.]+", "?v=" + ver, html)
html = re.sub(r'(<span id="version">)v[0-9.]+', r"\g<1>v" + ver, html)
index.write_text(html, encoding="utf-8")

count = 0
# テストも同じ ?v= で読む（付けないと、同じファイルが2回読まれて状態が2つになる）
# test/*.html の中の import も同じ（ブラウザで開くテストが、古いファイルを使い続けないように）
files = (sorted((ROOT / "js").rglob("*.js")) + sorted((ROOT / "test").glob("*.js")) + sorted((ROOT / "test").glob("*.mjs"))
         + sorted((ROOT / "test").glob("*.html")))
for js in files:
    src = js.read_text(encoding="utf-8")
    new = re.sub(r"(from\s+'\.{1,2}/[^'?]+\.js)(\?v=[0-9.]+)?'", r"\g<1>?v=" + ver + "'", src)
    if new != src:
        js.write_text(new, encoding="utf-8")
        count += 1
print("v" + ver + " にしました（index.html と JS・テスト " + str(count) + " ファイル）")
