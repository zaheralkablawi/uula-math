# Builds the visual-editor version into ../../next/ (the live ../../app.html is not touched).
# Run after build_addin.py:  cd src && python3 build_addin.py && python3 visual/build_next.py
import os, re
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H))
doc = open(f'{ROOT}/build/app.html').read()
js = open(f'{H}/grid.js').read() + '\n' + open(f'{H}/visual.js').read(); css = open(f'{H}/visual.css').read()
K = 'window.__aeq = { render, parse, st, makeSVG, canvas };'
assert doc.count(K) == 1, 'hook line changed in the source'
doc = doc.replace(K, K + ' window.__aeqIn = { update, HINTW };', 1)
assert doc.count('</body>') >= 1 and '</head>' in doc
doc = doc.replace('</head>', f'<style>{css}</style></head>', 1)
i = doc.rindex('</body>'); doc = doc[:i] + f'<script>{js}</script>' + doc[i:]
doc = doc.replace('<title>UULA Arabic Math</title>', '<title>UULA Arabic Math (مرئي)</title>', 1)
os.makedirs(f'{ROOT}/build/next', exist_ok=True)
open(f'{ROOT}/build/next/app.html', 'w').write(doc)
open(f'{ROOT}/build/next/taskpane.html', 'w').write(open(f'{ROOT}/build/taskpane.html').read())
print('built next/app.html', len(doc))
