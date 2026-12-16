# Builds version 2.0 (the visual editor) into build/next/app.html; publish it as ../../app.html (live since 2026-12-14).
# Run after build_addin.py:  cd src && python3 build_addin.py && python3 visual/build_next.py
import os, re
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H))
doc = open(f'{ROOT}/build/app.html').read()
js = open(f'{H}/grid.js').read() + '\n' + open(f'{H}/visual.js').read(); css = open(f'{H}/visual.css').read()
K = 'window.__aeq = { render, parse, st, makeSVG, canvas };'
assert doc.count(K) == 1, 'hook line changed in the source'
doc = doc.replace(K, K + ' window.__aeqIn = { update, HINTW, revSeq, insert };', 1)
assert doc.count('</body>') >= 1 and '</head>' in doc
doc = doc.replace('</head>', f'<style>{css}</style></head>', 1)
i = doc.rindex('</body>'); doc = doc[:i] + f'<script>{js}</script>' + doc[i:]
# version 2.0 (Zaher 2026-12-14): this page is the live app.html; the old 1.1 stays at classic/app.html
assert doc.count('<span id="appVer">1.1</span>') == 1
doc = doc.replace('<span id="appVer">1.1</span>', '<span id="appVer">2.0</span>', 1)
# chosen «النسخة القديمة»: open it at once (inside UULA Toolkit its loader picks classic/ itself)
doc = doc.replace('<head>', """<head><script>try{if(localStorage.getItem('aeq-classic')==='1'&&/\\/uula-math\\/(app\\.html)?$/.test(location.pathname))location.replace('classic/app.html'+location.search);}catch(e){}</script>""", 1)
os.makedirs(f'{ROOT}/build/next', exist_ok=True)
open(f'{ROOT}/build/next/app.html', 'w').write(doc)
open(f'{ROOT}/build/next/taskpane.html', 'w').write(open(f'{ROOT}/build/taskpane.html').read())
print('built next/app.html', len(doc))
