# The old version (1.1) kept as it was on 2026-12-14, at classic/app.html (Zaher: keep it to go back to).
# app-1.1.html is the frozen live page; this only adds a ☰ item back to version 2. Run: cd src && python3 classic/make_classic.py
import os
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(H))
doc = open(f'{H}/app-1.1.html').read()
js = r'''<script>
(function(){ var t = document.querySelector('[role="menuitem"][data-act="tbl"]'); if (!t) return;
  var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = '▦ النسخة الجديدة 2.0'; t.after(b);
  b.addEventListener('click', function(){ try { localStorage.removeItem('aeq-classic'); } catch(e){}
    if (/\/uula-math\/classic\//.test(location.pathname)) location.replace('../app.html'); else location.reload(); }); })();
</script>'''
i = doc.rindex('</body>'); doc = doc[:i] + js + doc[i:]
os.makedirs(f'{ROOT}/classic', exist_ok=True)
open(f'{ROOT}/classic/app.html', 'w').write(doc)
print('built classic/app.html', len(doc))
