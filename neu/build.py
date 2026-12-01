"""Baut aus index.html, styles.css und app.js eine einzelne Datei für die claude.ai-Seite.

Aufruf: python3 neu/build.py <ziel.html> [Titel]
Der Titel ist z. B. „Juna & Matti Test“ für die Test-Version.
"""
import html as h
import re
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
out = Path(sys.argv[1])
title = sys.argv[2] if len(sys.argv) > 2 else 'Juna & Matti'

page = (here / 'index.html').read_text()
head = re.search(r'<head>(.*?)</head>', page, re.S).group(1)
metas = '\n'.join(t for t in re.findall(r'<meta\b[^>]*>', head)
                  if 'charset' not in t and 'name="viewport"' not in t)
body = re.search(r'<body[^>]*>(.*?)<script src', page, re.S).group(1).strip()
css = (here / 'styles.css').read_text()
js = (here / 'app.js').read_text()
emojis = (here.parent / 'emojis.js').read_text()  # Emoji-Auswahl wie in der bisherigen App
assert '</script' not in js + emojis and '</style' not in css

out.write_text(
    f'<title>{h.escape(title, quote=False)}</title>\n'
    '<meta name="claude:viewport-fit-sides" content="cover">\n'
    f'{metas}\n<style>\n{css}</style>\n{body}\n<script>\n{emojis}</script>\n<script>\n{js}</script>\n'
)
print(f'{out}: {out.stat().st_size} Bytes')
