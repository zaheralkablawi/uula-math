# Builds the Office add-in (PowerPoint + Word) from the current editor page.
import re, os, shutil
from PIL import Image, ImageDraw
S=os.path.dirname(os.path.abspath(__file__))  # src/
OUT=os.path.join(S,'..','build')               # build output (not committed); app.html is copied to the repo root to deploy
shutil.rmtree(OUT, ignore_errors=True); os.makedirs(OUT)
page=open(f'{S}/arabic-eq/index.html').read()
def rep(a,b):
    global page
    assert page.count(a)==1,(a[:60],page.count(a)); page=page.replace(a,b)
# 1) insert-into-document buttons
_GEAR = '<svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="2.6"/><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/></svg>'
_SWAPS = '<svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11M12 4l3 3-3 3"/><path d="M16 13H5M8 10l-3 3 3 3"/></svg>'
_ib = re.search(r'<button class="ib" id="mathBtn".*?</button>', page, re.S).group(0)
_PEN = '<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4H4.5A1.5 1.5 0 0 0 3 5.5v9A1.5 1.5 0 0 0 4.5 16h9a1.5 1.5 0 0 0 1.5-1.5V11"/><path d="M3.5 14l3.5-3.6 2.4 2.3 1.6-1.5 3.5 3.3"/><path d="M17.5 4.2a3 3 0 1 0 .3 3.3"/><path d="M17.7 2.4v2h-2"/></svg>'
_UPD = '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M16 10a6 6 0 1 1-1.8-4.3"/><path d="M16.2 3.2v3.5h-3.5"/></svg>'
rep('<div class="appmenu">', '<button type="button" class="ib updbtn" id="updBtn" hidden aria-label="يوجد تحديث جديد" data-tip="تحديث جديد">'+_UPD+'<span class="dot"></span></button>\n    <div class="appmenu">')
rep('<button type="button" role="menuitem" data-act="about">', '<button type="button" role="menuitem" id="chkUpd">التحقق من التحديثات</button>\n        <button type="button" role="menuitem" data-act="about">')
rep(_ib, _ib+'<button class="ib" id="editEq" type="button" hidden aria-label="تعديل معادلة من الشريحة" data-tip="تعديل المعادلة المحددة">'+_PEN+'</button>')
_ci = re.search(r'<button class="btn primary iconbtn" id="copyImg".*?</button>', page, re.S).group(0)
_INS = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.5v9"/><path d="M6.5 8l3.5 3.5L13.5 8"/><rect x="3" y="12.5" width="14" height="5" rx="1.5"/></svg>'
_SWAP = '<svg viewBox="0 0 20 20" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h11M12 4l3 3-3 3"/><path d="M16 13H5M8 10l-3 3 3 3"/></svg>'
rep(_ci, '<button class="btn primary iconbtn" id="insertDoc" type="button" hidden title="إدراج" aria-label="إدراج">'+_INS+'</button>\n        '+_ci.replace('btn primary iconbtn','btn iconbtn'))
# remember the size of the last render (in CSS px at 96 dpi)
# 2) Office glue, appended before the closing script of the IIFE
glue = r"""
// ===== updates: notice a new version on the site and reload the pane without restarting PowerPoint =====
(function(){
  const head = () => fetch('app.html?chk=' + Date.now(), { method:'HEAD', cache:'no-store' })
    .then(r => r.ok ? (r.headers.get('etag') || r.headers.get('last-modified')) : null).catch(() => null);
  let base = null, last = 0;
  const show = () => { $('updBtn').hidden = false; };
  const note = m => { status.style.color = 'var(--muted)'; status.textContent = m; setTimeout(() => { if (status.textContent === m) status.textContent = ''; }, 5000); };
  async function check(manual){
    last = Date.now(); const t = await head();
    if (!base){ base = t; if (manual) note(t ? 'لديك آخر إصدار.' : 'تعذّر الاتصال.'); return; }
    if (t && t !== base){ show(); if (manual) note('يوجد تحديث.'); }
    else if (manual) note(t ? 'لديك آخر إصدار.' : 'تعذّر الاتصال.');
  }
  head().then(t => { base = t; });                    // the version this pane was opened with
  setInterval(() => check(false), 60 * 60 * 1000);    // every hour
  const soon = () => { if (Date.now() - last > 60 * 60 * 1000) check(false); };
  window.addEventListener('focus', soon); document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(); });
  $('updBtn').addEventListener('click', () => { try { save('aeq-draft', src.value); } catch(e){} location.replace('app.html?v=' + Date.now()); });
  $('chkUpd').addEventListener('click', () => { $('appMenu').hidden = true; check(true); });
})();
// ===== Office add-in layout: preview + writing box stay fixed on top, only the symbols scroll =====
(function(){
  const grid = document.querySelector('.grid'); if (!grid) return;
  const secs = grid.querySelectorAll(':scope > section'); if (secs.length < 2) return;
  const panel = secs[0], prev = secs[1];
  const top = document.createElement('div'); top.className = 'topfix';
  const w = document.createElement('div'); w.className = 'panel wtop';
  [panel.querySelector('.symhead'), panel.querySelector('.settings.fmt'), $('src'), $('sugg'), $('err')].forEach(el => el && w.appendChild(el));
  top.append(prev, w); grid.insertBefore(top, panel);
})();
// ===== Office add-in: insert the equation into the slide or document =====
const ADDIN_VER='24';
const TAG='UULA_AEQ'; // hidden tag on each inserted equation: its code and formatting, so it can be edited later
let matchedVal = null, matchedPt = false; // the size was taken from a text box on the slide, so it is already in slide points (no scaling to the slide width)
// before Dec 2026 مسافة{n} was n quarters of the font size; now n is in cm: keep the old width
const oldSpaces = (code, pt) => String(code).replace(/مسافة\{([^{}]*)\}/g, (m0, v) => { const n = parseFloat(String(v).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫،,]/g, '.'));
  if (!isFinite(n)) return m0; const cm = Math.round(n * .25 * pt / 72 * 2.54 * 100) / 100; return 'مسافة{' + String(cm).replace('.', ',').replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]) + '}'; });
const eqMeta = code => encodeURIComponent(JSON.stringify({ v:1, sp:'cm', c:code, color:st.color, align:st.align, ls:st.lsp||1, pt:st.pt, weight:st.weight, m:matchedPt }));
let insAt=null; // جدول الموضوعي beside a selected picture: {right, top} on the slide instead of its middle
let insSize=null; // جدول اختيارات: the table's own size (px), not the last equation's
const SLIDE_W=540; // UULA booklet slides are 540 pt wide; «outside on the right» starts just after that
function officeInsert(data, type, place, fallback, meta){ return new Promise(done => officeInsert0(data, type, place, fallback ? () => fallback().then(done) : null, meta, done)); }
async function slideIds(){ try { return await PowerPoint.run(async ctx => { const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
  if (!sl.items.length) return null; const sh = sl.items[0].shapes; sh.load('items/id'); await ctx.sync(); return sh.items.map(x => x.id); }); } catch(e){ return null; } }
async function officeInsert0(data, type, place, fallback, meta, done){
  const before = (window.PowerPoint && typeof hasPPT==='function' && hasPPT()) ? await slideIds() : null; // the new picture = the shape that was not there before
  const w=(insSize?insSize.w:st.lastW)*.75, h=(insSize?insSize.h:st.lastH)*.75; insSize=null; // points, so the size matches the font size (on a 540 pt wide booklet slide)
  const opts = { coercionType: type, imageWidth: w, imageHeight: h };
  const at = insAt; insAt = null; // taken once, by this insertion only
  const info = place && place.info, outside = place && place.outside, keepId = place && place.center ? place.refId : null;
  if (place && !outside && typeof place.left !== 'number') place = null;
  const ppt = window.PowerPoint && typeof hasPPT==='function' && hasPPT();
  // PowerPoint: insert centered, then measure the slide from where it landed, scale to the slide width and move it into place
  Office.context.document.setSelectedDataAsync(data, opts, async r => {
    if (r.status !== Office.AsyncResultStatus.Succeeded){
      if (fallback){ flash('أُدرجت PNG بدل SVG.', false); return fallback(); }
      flash('تعذّر الإدراج: ' + (r.error && r.error.message || ''), false); return done(false); }
    let ok = true;
    if (ppt) ok = await placeNew({ w, h, at, place, outside, oldId: place ? (outside ? place.refId : place.id) : keepId, meta, noScale: matchedPt, before, ink: place && (place.old || place.text) ? inkBox() : null });
    if (place && !outside){ const gone = await deleteOld(place.id); for (const x of (place.extra || [])) await deleteOld(x); if (place.old) await deleteMarkers(place);
      flash(gone ? (place.old ? 'وُضعت المعادلة مكان القديمة وحُذف الكائن القديم.' : 'وُضعت المعادلة مكان القديمة وحُذفت القديمة.') : 'وُضعت المعادلة مكانها، لكن تعذّر حذف القديمة فنُقلت خارج الشريحة.', gone); }
    else if (outside) flash(ok && ok.side ? 'أُدرجت المعادلة خارج الشريحة على ' + (ok.side==='left' ? 'اليسار' : 'اليمين') + '.' : 'أُدرجت المعادلة.', true);
    else flash(info || ('أُدرجت المعادلة في الوسط. v'+ADDIN_VER), !info);
    clearAfterInsert(); done(true);
  });
}
// after inserting: empty the writing box (the equation stays in «السابقة»; ⌘Z brings it back)
function clearAfterInsert(){ if (!src.value) return; src.setRangeText('', 0, src.value.length, 'end'); snap(true); schedule(); }
// delete the replaced object only once the new equation is in; if PowerPoint refuses, move it off the slide instead
// names compared without ⚠ (and other signs), extra spaces, or the word «علامة» before/after: «⚠ علامة MathType 149» ↔ «⚠ MathType 149»
const nameKey = n => String(n||'').replace(/[\u2600-\u27BF\uFE0F\u200B-\u200F\u202A-\u202E]/g,' ').replace(/علامة/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
const isMarker = n => /علامة/.test(String(n||''));
const isOldEq = x => !!x && (/ole|unsupported|embed/i.test(String(x.type||'')) || /^(MathType|Object|Equation|معادلة|كائن)/i.test(nameKey(x.name)));
// where the writing itself lies inside the picture (the picture has a clear margin): fractions of its width/height
function inkBox(){ try { if (st.bg) return {l:0,t:0,r:1,b:1}; const c = window.__aeq && window.__aeq.canvas; if (!c || !c.width) return {l:0,t:0,r:1,b:1};
  const w=c.width, h=c.height, d=c.getContext('2d').getImageData(0,0,w,h).data; let x0=w, y0=h, x1=-1, y1=-1;
  for (let y=0; y<h; y++){ const row=y*w*4; for (let x=0; x<w; x++){ if (d[row+x*4+3] > 24){ if (x<x0) x0=x; if (x>x1) x1=x; if (y<y0) y0=y; if (y>y1) y1=y; } } }
  if (x1<0) return {l:0,t:0,r:1,b:1}; return { l:x0/w, t:y0/h, r:(x1+1)/w, b:(y1+1)/h }; } catch(e){ return {l:0,t:0,r:1,b:1}; } }
async function deleteMarkers(place){ // the red dashed frame(s) that marked the replaced object: same name (old naming) or around it, once no old object is left inside
  if (!place) return 0;
  try { return await PowerPoint.run(async ctx => { const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync(); if (!sl.items.length) return 0;
    const shs = sl.items[0].shapes; shs.load('items/id,items/name,items/type,items/left,items/top,items/width,items/height'); await ctx.sync();
    const key = nameKey(place.name), cx = place.left + place.width/2, cy = place.top + place.height/2;
    const inside = (m, x, y) => x >= m.left && x <= m.left + m.width && y >= m.top && y <= m.top + m.height;
    const olds = shs.items.filter(x => !isMarker(x.name) && x.id !== place.id && isOldEq(x));
    let n = 0;
    for (const m of shs.items){ if (!isMarker(m.name)) continue;
      const byName = key && nameKey(m.name) === key, around = typeof place.left === 'number' && inside(m, cx, cy);
      if (!byName && !around) continue;
      if (around && !byName && olds.some(o => inside(m, o.left + o.width/2, o.top + o.height/2))) continue; // still marks another equation
      m.delete(); n++; }
    await ctx.sync(); return n; }); } catch(e){ return 0; } }
async function deleteOld(id){
  try { return await PowerPoint.run(async ctx => {
    const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
    const sh = sl.items[0].shapes.getItem(id);
    try { sh.delete(); await ctx.sync(); return true; }
    catch(e){ sh.load('width'); await ctx.sync(); sh.left = -(sh.width + 36); await ctx.sync(); return false; }
  }); } catch(e){ return false; }
}
// the picture just inserted (selected, else the newest shape on the slide), never the old/selected object
async function newestShape(ctx, oldId, before){
  if (before){ const was = new Set(before); // several tries: PowerPoint may need a moment to list the new picture
    for (let k = 0; k < 6; k++){ const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
      if (sl.items.length){ const shapes = sl.items[0].shapes; shapes.load('items/id'); await ctx.sync();
        const fresh = shapes.items.filter(x => !was.has(x.id)); if (fresh.length) return fresh[fresh.length-1]; }
      await new Promise(r => setTimeout(r, 120)); } }
  const sel = ctx.presentation.getSelectedShapes(); sel.load('items/id'); await ctx.sync();
  let sh = sel.items.find(x => x.id !== oldId);
  if (!sh){ const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
    if (!sl.items.length) return null; const shapes = sl.items[0].shapes; shapes.load('items/id'); await ctx.sync(); sh = [...shapes.items].reverse().find(x => x.id !== oldId); }
  return sh || null;
}
async function placeNew(o){
  try { return await PowerPoint.run(async ctx => {
    const sh = await newestShape(ctx, o.oldId, o.before); if (!sh) return false;
    sh.load('left,top,width,height'); await ctx.sync();
    const slideW = 2*sh.left + sh.width, slideH = 2*sh.top + sh.height; // it was dropped in the middle of the slide
    const f = o.noScale ? 1 : slideW > 100 ? Math.min(3, Math.max(.5, slideW / SLIDE_W)) : 1; // wide 16:9 slide (960 pt) → about 1.8× bigger
    const W = o.w*f, H = o.h*f;
    sh.width = W; sh.height = H;
    let side = null;
    if (o.outside){ // beside the slide, on the side nearest the last selected shape, level with its top
      const r = o.place.ref;
      const off = r && (r.left >= slideW - 1 || r.left + r.width <= 1); // the shape is itself beside the slide (e.g. the equation just inserted)
      side = r && (r.left + r.width/2) < slideW/2 ? 'left' : 'right';
      sh.left = side === 'left' ? -W - 18 : slideW + 18;
      if (off) sh.top = Math.min(r.top + r.height + 12, Math.max(0, slideH - H)); // stack under it
      else if (r) sh.top = r.top;
      else { const y = (outStack.slide === o.place.slide) ? outStack.y : 0; sh.top = Math.min(y, Math.max(0, slideH - H)); }
      outStack = { slide: o.place.slide, y: sh.top + H + 12 };
    }
    else if (o.place && o.place.old){ const k = o.ink || {l:0,t:0,r:1,b:1}; // an old MathType object: the writing's right edge on its right edge, the writing's middle on its middle
      sh.left = o.place.left + o.place.width - W*k.r; sh.top = o.place.top + o.place.height/2 - H*(k.t + k.b)/2; }
    else if (o.place && o.place.text && o.ink){ const k = o.ink; // a text box: the writing's right edge where its text ended, the writing's middle on the box's middle
      sh.left = o.place.left + o.place.width - (o.place.rIn || 0) - W*k.r; sh.top = o.place.top + o.place.height/2 - H*(k.t + k.b)/2; }
    else if (o.place){ sh.left = o.place.left + o.place.width - W; sh.top = o.place.top; } // same right edge and top as the old one
    else if (o.at){ sh.left = o.at.right - W; sh.top = o.at.top; } // beside (or under) the selected picture
    else { sh.left = (slideW - W)/2; sh.top = (slideH - H)/2; }
    await ctx.sync();
    if (o.meta && sh.tags){ try { // long codes are split over several tags (a tag holds a limited length)
      const parts = []; for (let i = 0; i < o.meta.length; i += 800) parts.push(o.meta.slice(i, i + 800));
      sh.tags.add(TAG, parts[0]); parts.slice(1).forEach((x,i) => sh.tags.add(TAG + '_' + (i + 2), x)); sh.tags.add(TAG + '_N', String(parts.length));
      sh.name = 'UULA Math'; await ctx.sync(); } catch(e){ try { sh.tags.add(TAG, o.meta); await ctx.sync(); } catch(e2){} } }
    return side ? { side } : true;
  }); } catch(e){ return false; }
}
// Remember the picture selected on the slide: clicking into this pane can clear PowerPoint's selection before «إدراج» is pressed
const hasPPT = () => window.PowerPoint && Office.context.requirements.isSetSupported('PowerPointApi','1.5');
let lastPic=null, emptyAt=0, paneAt=0, outStack={ slide:null, y:0 };
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
// OMML (PowerPoint/Word native equation, typed left-to-right) → UULA Arabic Math code (Arabic right-to-left order)
const OMML = (() => {
  const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  const isD = c => /[0-9٠-٩]/.test(c);
  const isAr = c => /[\u0621-\u065F\u0670-\u06D3\u0640]/.test(c||''); // letters, harakat, tatweel
  const MW = new Set(['نق','جا','جتا','ظا','ظتا','قا','قتا','لو','لط','هـ','نها','مج','سس','شش','صص','حح','عع']); // math words, and the tailed letters سس شش …
  const MIR = {'<':'>','>':'<','≤':'≥','≥':'≤','(':')',')':'(','[':']',']':'[','{':'}','}':'{','∈':'∋','∋':'∈','∉':'∌','∌':'∉','⊂':'⊃','⊃':'⊂','⊆':'⊇','⊇':'⊆','⊄':'⊅','⊅':'⊄','⊈':'⊉','⊉':'⊈'}; // turn round with the order (∋ typed to look right in a left-to-right equation = ∈)
  const kids = (el, name) => [...el.childNodes].filter(n => n.nodeType === 1 && n.localName === name);
  const kid = (el, name) => kids(el, name)[0];
  // items of one container, in visual left-to-right order: {s, sup, sub, num}
  function items(el){
    const out = [];
    for (const n of el.childNodes){
      if (n.nodeType !== 1) continue;
      const ln = n.localName;
      if (ln === 'r'){
        const rp = n.getElementsByTagNameNS('http://schemas.openxmlformats.org/drawingml/2006/main','rPr')[0];
        const t = mazText(rp, [...n.getElementsByTagNameNS(M,'t')].map(x=>x.textContent).join(''));
        const bl = rp ? +(rp.getAttribute('baseline')||0) : 0;
        const pos = bl > 0 ? 'sup' : bl < 0 ? 'sub' : '';
        for (let i = 0; i < t.length; ){
          const c = t[i];
          if (/\s/.test(c) || c === '&'){ i++; continue; } // & only marks an alignment point
          if (isD(c)){ let k = i; while (k < t.length && (isD(t[k]) || (/[.,٫]/.test(t[k]) && isD(t[k+1])))) k++; out.push({s:t.slice(i,k), pos, num:true}); i = k; continue; }
          if (c === 'ـ'){ out.push({s:'−', pos}); i++; continue; } // a tatweel standing alone is used as a minus
          if (isAr(c) && isAr(t[i+1])){ let k = i; while (k < t.length && isAr(t[k])) k++; const w = t.slice(i,k), bare = w.replace(/[\u064B-\u065F\u0670\u0640]/g,'');
            if (w.length === 2 && w[1] === 'ـ' && !/[لبكفو]/.test(w[0])){ out.push({s:w, pos}); i = k; continue; } // جـ هـ حـ: a symbol, not a word
            if (MW.has(bare)){ out.push({s:w, pos}); i = k; continue; } // نق ، جا … stay math words
            if (bare.length >= 3 || n.getElementsByTagNameNS(M,'nor').length){ // a word (and the words right after it: one phrase) stays as written
              let e = k; for (;;){ let q = e; while (t[q] === ' ') q++; if (q === e || !isAr(t[q]) || !isAr(t[q+1])) break; let r = q; while (r < t.length && isAr(t[r])) r++; e = r; }
              out.push({s:'نص{'+t.slice(i,e)+'}', pos, word:true}); i = e; continue; }
          }
          if (isAr(c)){ let k = i+1; while (k < t.length && /[\u064B-\u065F\u0670\u0640]/.test(t[k])) k++; out.push({s:t.slice(i,k), pos, letter:true}); i = k; continue; } // one letter (with its tatweel/harakat)
          out.push({s: c === '-' ? '−' : c, pos}); i++;
        }
      }
      else if (ln === 'f') out.push({s:'كسر{'+conv(kid(n,'num'))+'}{'+conv(kid(n,'den'))+'}'});
      else if (ln === 'rad'){ const dg = kid(n,'deg'), d = dg ? conv(dg) : ''; out.push({s:'جذر'+(d?'['+d+']':'')+'{'+conv(kid(n,'e'))+'}'}); }
      else if (ln === 'd'){ const pr = kid(n,'dPr'); const g = (nm,dflt)=>{ const e = pr && kid(pr,nm); return e ? (e.getAttributeNS(M,'val') ?? e.getAttribute('m:val') ?? dflt) : dflt; };
        const b = g('begChr','('), e = g('endChr',')'); const parts = kids(n,'e').map(conv).reverse();
        // visual left bracket becomes the right one in Arabic order
        out.push({s:(MIR[e]||e)+parts.join(' ، ')+(MIR[b]||b)}); }
      else if (ln === 'sSup') out.push({s:wrap(conv(kid(n,'e')))+'^{'+conv(kid(n,'sup'))+'}'});
      else if (ln === 'sSub') out.push({s:wrap(conv(kid(n,'e')))+'_{'+conv(kid(n,'sub'))+'}'});
      else if (ln === 'sSubSup') out.push({s:wrap(conv(kid(n,'e')))+'_{'+conv(kid(n,'sub'))+'}^{'+conv(kid(n,'sup'))+'}'});
      else if (ln === 'acc' || ln === 'groupChr' || ln === 'bar'){ // marks over letters: line, segment, ray, arc, angle
        const pr = kid(n, ln + 'Pr'), g = nm => { const e = pr && kid(pr,nm); return e ? (e.getAttributeNS(M,'val') || e.getAttribute('m:val')) : null; };
        const ch = ln === 'bar' ? (g('pos') === 'top' ? '‾' : '_') : (g('chr') || (ln === 'acc' ? '\u0302' : '\u23DF'));
        const pos = ln === 'groupChr' ? (g('pos') || 'bot') : 'top';
        const c = conv(kid(n,'e')), cl = c.replace(/\s+/g,' ');
        if (pos === 'top' && /^[↔⟷\u20E1\u21FF]$/.test(ch)) out.push({s:'مستقيم{'+cl+'}'});
        else if (pos === 'top' && /^[→⟶\u20D7\u20EF]$/.test(ch)) out.push({s:'متجه{'+cl+'}'});
        else if (pos === 'top' && /^[‾¯\u0305\u0304\u203E─]$/.test(ch)) out.push({s:'خط{'+cl+'}'});
        else if (pos === 'top' && /^[⌒⏜\u0311\u2322]$/.test(ch)) out.push({s:'قوس{'+cl+'}'});
        else if (pos === 'top' && /^[\u0302^ˆ∧\u02C6]$/.test(ch)) out.push(cl.split(' ').length >= 3 ? {s:'زاوية{'+cl+'}'} : {s:cl, angle:true}); // hat on the middle letter
        else out.push({s:c}); }
      else if (ln === 'box' || ln === 'borderBox' || ln === 'e' || ln === 'oMath') out.push({s:conv(kid(n,'e')||n)});
      else if (ln === 'func') out.push({s:conv(kid(n,'fName'))+' '+conv(kid(n,'e'))});
      else if (ln === 'nary'){ const pr = kid(n,'naryPr'); const ch = pr && kid(pr,'chr'); const c = ch ? (ch.getAttributeNS(M,'val')||ch.getAttribute('m:val')) : '∫'; out.push({s:c+' '+conv(kid(n,'e'))}); }
      else if (ln === 'm' && kids(n,'mr').length===2 && kids(n,'mr').every(r=>kids(r,'e').length===1) && kids(n,'mr').some(r=>!r.textContent.trim())){ // a 2-row column used to raise/lower a small number
        const [top,bot]=kids(n,'mr').map(r=>conv(kids(r,'e')[0])); out.push({s: top||bot, pos: top?'sup':'sub'}); }
      else if (ln === 'm' && kids(n,'mr').length === 1){ out.push({s: kids(kids(n,'mr')[0],'e').map(conv).reverse().filter(Boolean).join(' '), aligned:true}); } // a one-row matrix only lines things up: keep its content
      else if (ln === 'm' && kids(n,'mr').some(r => kids(r,'e').some(e => /^\s*=/.test(conv(e)) || /=\s*$/.test(conv(e))))){ // rows lined up on = : one line per row
        out.push({s: kids(n,'mr').map(r => kids(r,'e').map(conv).reverse().filter(Boolean).join(' ')).join('\n'), aligned:true}); }
      else if (ln === 'eqArr'){ out.push({s: kids(n,'e').map(conv).join('\n'), aligned:true}); }
      else if (ln === 'm'){ out.push({s:'مصفوفة{'+kids(n,'mr').map(r=>kids(r,'e').map(conv).reverse().join(' & ')).join(' ; ')+'}'}); }
    }
    return out;
  }
  const wrap = s => /^[^\s]+$/.test(s) ? s : '('+s+')';
  // reverse to Arabic order; a raised/lowered item that came before its base now follows it
  function conv(el){
    if (!el) return '';
    const it = items(el).reverse(), res = [];
    for (let i = 0; i < it.length; i++){
      const x = it[i];
      const OPS = /^[=+−\-×÷±<>≤≥≠≈،,:;]$/;
      if (x.pos && (!res.length || OPS.test(res[res.length-1].s)) && it[i+1] && !it[i+1].pos){ // no base before it: it belongs to what follows (a number written left to right)
        let s = MIR[x.s] || x.s; while (it[i+1] && it[i+1].pos === x.pos){ const y = it[++i].s; s += MIR[y] || y; }
        if (it[i+1] && !it[i+1].pos && !OPS.test(it[i+1].s)){ const nx = it[++i]; res.push({s: nx.s + (x.pos==='sup'?'^':'_') + (s.length>1?'{'+s+'}':s), pos:''}); continue; }
        res.push({s, pos:''}); continue; }
      if (x.pos && res.length && !res[res.length-1].pos){ // gather the whole raised group
        let s = MIR[x.s] || x.s; while (it[i+1] && it[i+1].pos === x.pos){ const y = it[++i].s; s += MIR[y] || y; } // brackets turn round with the order
        const base = res[res.length-1]; base.s += (x.pos==='sup'?'^':'_') + (s.length>1?'{'+s+'}':s); continue; }
      if (x.angle){ // ∠: the letter before (in Arabic order), the marked one, the letter after
        const prev = res.length && res[res.length-1].letter ? res.pop().s : '', nx = it[i+1] && it[i+1].letter && !it[i+1].pos ? it[++i].s : '';
        res.push({s:'زاوية{'+[prev, x.s, nx].filter(Boolean).join(' ')+'}', pos:''}); continue; }
      res.push({s: MIR[x.s] || x.s, pos:'', letter:x.letter});
    }
    // join: numbers right before letters stay glued visually by a space only
    return res.map(r=>r.s).join(' ').replace(/\s+/g,' ').trim();
  }
  // plain text runs (already in Arabic order) next to the equation: raised runs become powers
  // the spaces typed between two pieces stay (Zaher 2026-12-14): one or two spaces = one space as before (a double space is usually a slip), three or more stay as they are
  // (each extra space widens the gap), and a tab becomes مسافة{١٫٢٥} (1.25 cm) for each tab
  function gapCode(w){ const tabs = (w.match(/\t/g) || []).length, sp = w.length - tabs, s = sp > 2 ? ' '.repeat(sp) : ' ';
    return tabs ? ' مسافة{' + String(+(tabs * 1.25).toFixed(2)).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]).replace('.', '٫') + '}' + s : s; }
  function textLine(parts){ // parts: [{t, pos}]
    const toks = []; let ws = '';
    for (const {t,pos} of parts){
      for (let i = 0; i < t.length; ){
        const c = t[i];
        if (/\s/.test(c)){ ws += c === '\t' ? c : ' '; i++; continue; }
        let tok;
        if (isD(c)){ let k=i; while (k<t.length && (isD(t[k]) || (/[.,٫]/.test(t[k]) && isD(t[k+1])))) k++; tok=t.slice(i,k); i=k; }
        else if (c === 'ـ'){ tok = '−'; i++; }
        else if (isAr(c) && isAr(t[i+1])){ let k=i; while (k<t.length && isAr(t[k])) k++; const w=t.slice(i,k); tok = (w.length===2 && w[1]==='ـ' && !/[لبكفو]/.test(w[0])) || /^(سس|شش|صص|حح|عع)$/.test(w) ? w : 'نص{'+w+'}'; i=k; } // جـ: a symbol
        else { tok = c==='-'?'−':c; i++; }
        toks.push({tok, pos, ws, gap: i - tok.length > 0 && /\s/.test(t[i - (tok==='−'&&c==='ـ'?1:tok.length) - 1] || '') }); ws = '';
      }
    }
    const res = [], wsOf = []; const OPS = /^[=+−×÷±<>≤≥≠≈،,:;]$/;
    for (let k = 0; k < toks.length; k++){
      const x = toks[k]; wsOf[res.length] = x.ws; // the spaces typed before this piece
      if (!x.pos){ res.push(x.tok); continue; }
      let g = x.tok; while (toks[k+1] && toks[k+1].pos === x.pos){ g += toks[++k].tok; }
      const mk = x.pos==='sup'?'^':'_', nx = toks[k+1], prev = res[res.length-1];
      if (nx && !nx.pos && /^[٠-٩0-9]/.test(nx.tok) && /[٠-٩0-9]$/.test(g) && !nx.gap){ res.push(nx.tok + mk + '{' + g + '}'); k++; continue; } // ٥ then ٢ → ٢^٥
      if (prev && !OPS.test(prev)) res[res.length-1] = prev + mk + '{' + g + '}';
      else if (nx && !nx.pos){ res.push(nx.tok + mk + '{' + g + '}'); k++; }
      else res.push(g);
    }
    // neighbouring words become one text: نص{أوجد ناتج}
    const out = []; res.forEach((tk, j) => { const w = wsOf[j] || '', m = /^نص\{(.*)\}$/.exec(tk), last = out[out.length-1], lm = last && /^نص\{(.*)\}$/.exec(last);
      if (m && lm && !/\t/.test(w)) out[out.length-1] = 'نص{'+lm[1]+(w.length > 2 ? w : ' ')+m[1]+'}'; else if (lm && /^[،؟:.!]$/.test(tk)) out[out.length-1] = 'نص{'+lm[1]+tk+'}'; else { if (out.length) out.push(gapCode(w)); out.push(tk); } });
    return out.join('');
  }
  const A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  // text typed in the Mazeri math font: Latin keys drawn as Arabic letters (Arabic keyboard: s → س, U → ع …)
  // Mazeri fonts of the old booklets. Two kinds: "Mazeri Arabic Math symbol" puts the letters on Latin keys in alphabet order
  // (A أ, B ب, C ت … P ش … t tailed ش), as its glyph table shows; other Mazeri fonts follow the Arabic keyboard (a or A → ش, s → س, u → ع).
  const MAZKB = {q:'ض',w:'ص',e:'ث',r:'ق',t:'ف',y:'غ',u:'ع',i:'ه',o:'خ',p:'ح','[':'ج',']':'د',a:'ش',s:'س',d:'ي',f:'ب',g:'ل',h:'أ',j:'ت',k:'ن',l:'م',';':'ك',"'":'ط',z:'ئ',x:'ء',c:'ؤ',v:'ر',n:'ى',m:'ة','`':'ذ',H:'أ',Y:'إ',N:'آ',b:'لا'};
  const MAZSYM = {A:'أ',B:'ب',C:'ت',D:'ث',E:'ج',F:'ج',G:'خ',H:'ح',I:'د',J:'ء',K:'ر',L:'ر',M:'ز',N:'ذ',O:'س',P:'ش',Q:'ص',R:'ض',S:'ط',T:'ظ',U:'ع',V:'غ',W:'ف',X:'ق',Y:'ك',Z:'ل','[':'ل','\\':'م',']':'ن','^':'ه','_':'ه','`':'ه',a:'و',b:'ي',p:'ح',q:'ك',r:'حح',s:'سس',t:'شش',u:'صص'};
  function mazText(rp, t){ if (!rp || !t) return t; const f = [...rp.childNodes].filter(x => x.nodeType === 1).map(x => x.getAttribute('typeface') || '').join(' ');
    if (!/mazeri/i.test(f) || /symbol2/i.test(f)) return t; const sym = /symbol/i.test(f);
    return [...t].map(c => { const k = c.charCodeAt(0) >= 0xF020 && c.charCodeAt(0) <= 0xF0FF ? String.fromCharCode(c.charCodeAt(0) - 0xF000) : c;
      return sym ? (MAZSYM[k] || (/[A-Za-z]/.test(k) ? MAZSYM[k.toUpperCase()] || k : k)) : (MAZKB[k] || MAZKB[k.toLowerCase()] || c); })
      .map((x, i, a) => { if (sym || !/^[سشصحع]$/.test(x)) return x; const lt = y => y && /[\u0621-\u064A]/.test(y); return lt(a[i-1]) || lt(a[i+1]) ? x : x + x; }).join(''); } // a lone math letter of these fonts is the tailed one: سس شش صص حح عع
  // ق with ن above and ر below = combinations, ل = permutations: written ق{ن}{ر} / ل{ن}{ر} as in the tool
  const G = '(?:\\{([^{}]*)\\}|([^\\s{}^_]))';
  const CP_RE = new RegExp('(^|[^\\u0621-\\u064A])([قل])(?:\\^' + G + '_' + G + '|_' + G + '\\^' + G + ')(?![\\u0621-\\u064A])', 'g');
  function combPerm(code){ return String(code).replace(CP_RE, (m0, pre, L, a1, a2, b1, b2, c1, c2, d1, d2) => {
    const up = a1 != null || a2 != null ? (a1 != null ? a1 : a2) : (d1 != null ? d1 : d2), dn = a1 != null || a2 != null ? (b1 != null ? b1 : b2) : (c1 != null ? c1 : c2);
    return pre + L + '{' + up.trim() + '}{' + dn.trim() + '}'; }); }
  // brackets typed in right-to-left text come out mirrored or doubled (fonts that do not mirror, mixed runs): the lone { } ( ) of a line
  // are set right again by type: the nesting that needs the fewest changes (turn one round, or drop a doubled one)
  function fixBrackets(code){
    const tk = code.split(' ');
    // every bracket of the line in order: a lone one (a token by itself) may be turned round or dropped; ( ) inside other
    // tokens (an equation's own brackets, a power on a bracket) are counted as they are
    const PAIR = {'(':')','[':']','{':'}'}, TURN = {'(':')',')':'(','[':']',']':'[','{':'}','}':'{'};
    const seq = []; tk.forEach((x, i) => { if (TURN[x]) seq.push({ch:x, i}); else for (const c of x) if (c === '(' || c === ')') seq.push({ch:c, i:-1}); });
    const nests = a => { const st = []; for (const x of a){ if (PAIR[x]) st.push(PAIR[x]); else if (st.pop() !== x) return false; } return !st.length; };
    if (nests(seq.map(b => b.ch))) return code; // all right as they are
    if (nests(seq.map(b => b.i >= 0 ? TURN[b.ch] : b.ch))){ seq.forEach(b => { if (b.i >= 0) tk[b.i] = TURN[b.ch]; }); return tk.join(' '); } // typed in a font that does not mirror: turn them all
    for (const [o, c] of [['{','}'], ['(',')'], ['[',']']]){ // else per type, the fewest changes (turn one round, or drop a doubled one)
      const all = seq.filter(b => b.ch === o || b.ch === c), adj = all.filter(b => b.i >= 0), n = adj.length; if (!n || n > 12) continue;
      let best = null;
      for (let m = 0; m < (1 << n); m++){ // m: which lone ones open; a dropped one costs more than a turned one
        for (let drop = (all.length % 2 ? 0 : -1); drop < (all.length % 2 ? n : 0); drop++){
          let d = 0, ok = true, cost = drop >= 0 ? 2 : 0, k = 0;
          for (const b of all){ if (!ok) break; let op;
            if (b.i >= 0){ const kk = k++; if (kk === drop) continue; op = (m >> kk) & 1; if (op !== (b.ch === o ? 1 : 0)) cost++; }
            else op = b.ch === o ? 1 : 0;
            d += op ? 1 : -1; if (d < 0) ok = false; }
          if (ok && d === 0 && (!best || cost < best.cost)) best = { m, drop, cost };
        } }
      if (!best || !best.cost) continue;
      adj.forEach((b, k) => { tk[b.i] = k === best.drop ? '' : ((best.m >> k) & 1) ? o : c; });
    }
    return tk.filter(x => x !== '').join(' ');
  }
  // the booklet's red Q: a bullet of the paragraph, set on it or inherited from the box's list style: the letter Q (also in a symbol font),
  // a picture bullet, or a red bullet; buNone on the paragraph means no bullet
  function isQ(p){
    const pPr = kid(p,'pPr'); if (pPr && kid(pPr,'buNone')) return false;
    const lvl = +(pPr && pPr.getAttribute('lvl') || 0), body = p.parentNode, ls = body && kid(body,'lstStyle'), lp = ls && kid(ls,'lvl'+(lvl+1)+'pPr');
    const pick = n => (pPr && kid(pPr,n)) || (!(pPr && (kid(pPr,'buChar') || kid(pPr,'buBlip') || kid(pPr,'buAutoNum'))) && lp && kid(lp,n)) || null;
    if (lp && kid(lp,'buNone') && !(pPr && (kid(pPr,'buChar') || kid(pPr,'buBlip')))) return false;
    if (pick('buBlip')) return true;
    const ch = pick('buChar'); if (!ch) return false;
    let c = ch.getAttribute('char') || ''; if (c.charCodeAt(0) >= 0xF020 && c.charCodeAt(0) <= 0xF0FF) c = String.fromCharCode(c.charCodeAt(0) - 0xF000);
    if (c.toUpperCase() === 'Q') return true;
    const cl = pick('buClr'), rgb = cl && kid(cl,'srgbClr'), v = rgb && rgb.getAttribute('val');
    if (v && /^[0-9a-f]{6}$/i.test(v)){ const r = parseInt(v.slice(0,2),16), g = parseInt(v.slice(2,4),16), b = parseInt(v.slice(4,6),16); if (r > 150 && g < 90 && b < 90) return true; }
    return false;
  }
  function paraLine(p){ // one paragraph: text runs and equations in their (Arabic) order
    const segs = []; let txt = [], gap = ''; // gap: the spaces typed before the next piece (between text and equations too)
    const add = (s, lead) => { if (segs.length) segs.push(gapCode(gap + lead)); segs.push(s); gap = ''; };
    const flush = () => { if (txt.length){ const full = txt.map(x => x.t).join('').replace(/[^\S\t]/g, ' '), s = textLine(txt);
      if (s){ add(s, /^\s*/.exec(full)[0]); gap = /\s*$/.exec(full)[0]; } else gap += full; txt = []; } };
    for (const n of p.childNodes){
      if (n.nodeType !== 1) continue;
      if (n.localName === 'r' && n.namespaceURI === A){ const rp = kid(n,'rPr'); const bl = rp ? +(rp.getAttribute('baseline')||0) : 0; txt.push({t: mazText(rp, (kid(n,'t')||{}).textContent||''), pos: bl>0?'sup':bl<0?'sub':''}); }
      else { const ms = n.localName==='oMath' ? [n] : [...n.getElementsByTagNameNS(M,'oMath')]; if (ms.length){ flush(); for (const m of ms) add(conv(m), ''); } }
    }
    flush();
    if (isQ(p) && segs.length) segs.unshift('Q', ' '); // the booklet's red Q is a bullet of the paragraph
    return fixBrackets(segs.join(''));
  }
  // every shape that holds an equation → its code (one line per paragraph with math)
  function fromSlideXml(xml){
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const out = [];
    for (const sp of doc.getElementsByTagName('*')){
      if (sp.localName !== 'sp' && sp.localName !== 'txBody') continue;
      if (sp.localName === 'txBody' && sp.parentNode && sp.parentNode.localName === 'sp') continue;
      if (!sp.getElementsByTagNameNS(M,'oMath').length && ![...sp.getElementsByTagNameNS(A,'t')].some(t=>t.textContent.trim())) continue; // equations, or plain text
      const nv = sp.getElementsByTagNameNS('*','cNvPr')[0];
      const lines = [...sp.getElementsByTagNameNS(A,'p')].map(paraLine).filter(Boolean); // every line of the box: sentences too
      const off = sp.getElementsByTagNameNS(A,'off')[0], ext = sp.getElementsByTagNameNS(A,'ext')[0], E = 12700;
      // colour of the writing itself (not of the bullet): the first run with visible text that has its own colour
      const runs = [...sp.getElementsByTagName('*')].filter(e => e.localName==='r' && [...e.childNodes].some(c => c.localName==='t' && c.textContent.trim()));
      const clr = runs.map(r => { const rp = kid(r,'rPr'); const f = rp && kid(rp,'solidFill'); return f && kid(f,'srgbClr'); }).find(Boolean);
      const szs = runs.map(r => kid(r,'rPr')).filter(Boolean).filter(r => !r.getAttribute('baseline')).map(r=>+r.getAttribute('sz')).filter(Boolean);
      let code = combPerm(lines.join('\n'));
      const lined = [...sp.getElementsByTagNameNS(M,'m'), ...sp.getElementsByTagNameNS(M,'eqArr')].length && code.split('\n').filter(l => /=/.test(l)).length > 1;
      if (lined) code = 'محاذاة{يساوي} ' + code; // the lines were lined up on = in PowerPoint
      out.push({id: nv ? nv.getAttribute('id') : '', name: nv ? nv.getAttribute('name') : '', code,
        left: off ? +off.getAttribute('x')/E : 0, top: off ? +off.getAttribute('y')/E : 0, width: ext ? +ext.getAttribute('cx')/E : 0, height: ext ? +ext.getAttribute('cy')/E : 0,
        color: clr ? '#'+clr.getAttribute('val').toLowerCase() : null, pt: szs.length ? Math.max(...szs)/100 : null});
    }
    return out;
  }
  function fromXml(xml){ return fromSlideXml(xml).map(x=>x.code); }
  return { conv, fromXml, fromSlideXml, paraLine, combPerm };
})();


// the slide holding the selected shape, as XML (one-slide export when PowerPoint allows it, else the whole file)
const zipOf = (() => {
  async function inflateRaw(u8){ const ds = new DecompressionStream('deflate-raw'); return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer()); }
  return u8 => { const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = u8.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('zip');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const files = {}, td = new TextDecoder();
    for (let i = 0; i < n; i++){ const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      files[td.decode(u8.subarray(p + 46, p + 46 + nl))] = { method, csize, off }; p += 46 + nl + xl + cl; }
    return { files, async bytes(name){ const f = files[name]; if (!f) return null; const lnl = dv.getUint16(f.off + 26, true), lxl = dv.getUint16(f.off + 28, true); const raw = u8.subarray(f.off + 30 + lnl + lxl, f.off + 30 + lnl + lxl + f.csize); return f.method === 0 ? raw : await inflateRaw(raw); }, async text(name){ const f = files[name]; if (!f) return null; const lnl = dv.getUint16(f.off + 26, true), lxl = dv.getUint16(f.off + 28, true);
      const raw = u8.subarray(f.off + 30 + lnl + lxl, f.off + 30 + lnl + lxl + f.csize); return td.decode(f.method === 0 ? raw : await inflateRaw(raw)); } }; };
})();
function wholeFile(){ return new Promise((res, rej) => { Office.context.document.getFileAsync(Office.FileType.Compressed, { sliceSize: 4194304 }, r => {
  if (r.status !== Office.AsyncResultStatus.Succeeded) return rej(new Error('getFile'));
  const f = r.value, n = f.sliceCount, parts = []; let got = 0;
  for (let i = 0; i < n; i++) f.getSliceAsync(i, s => { if (s.status !== Office.AsyncResultStatus.Succeeded){ f.closeAsync(); return rej(new Error('slice')); }
    parts[i] = new Uint8Array(s.value.data); if (++got === n){ f.closeAsync(); const out = new Uint8Array(parts.reduce((a,p)=>a+p.length,0)); let o = 0; parts.forEach(p=>{ out.set(p,o); o+=p.length; }); res(out); } }); }); }); }
async function readTags(ids){ // the saved code of each shape (joined back from its parts), or null
  try { return await PowerPoint.run(async ctx => { const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
    const sh = ids.map(id => sl.items[0].shapes.getItem(id)); const t1 = sh.map(x => x.tags.getItemOrNullObject(TAG)), tn = sh.map(x => x.tags.getItemOrNullObject(TAG + '_N'));
    t1.forEach(t => t.load('value')); tn.forEach(t => t.load('value')); await ctx.sync();
    const more = sh.map((x,i) => { const n = tn[i].isNullObject ? 1 : +tn[i].value || 1; const a = []; for (let k = 2; k <= n; k++){ const t = x.tags.getItemOrNullObject(TAG + '_' + k); t.load('value'); a.push(t); } return a; });
    await ctx.sync();
    return t1.map((t,i) => t.isNullObject ? null : t.value + more[i].map(x => x.isNullObject ? '' : x.value).join('')); });
  } catch(e){ return ids.map(() => null); }
}


// the selected slide's XML: from a one-slide export (b64), else from the whole file (slide number idx)
async function slideXmlOf(info){
  let xml = null, zipRef = null, slideName = '';
  if (info.b64){ const z = zipOf(Uint8Array.from(atob(info.b64), c => c.charCodeAt(0))); const nm = Object.keys(z.files).find(n => /^ppt\/slides\/slide\d+\.xml$/.test(n)); xml = nm && await z.text(nm); if (xml){ zipRef = z; slideName = nm; } }
  if (!xml){ const z = zipOf(await wholeFile()); zipRef = z;
    const pres = await z.text('ppt/presentation.xml'), rels = await z.text('ppt/_rels/presentation.xml.rels');
    const rid = [...pres.matchAll(/<p:sldId\b[^>]*r:id="([^"]+)"/g)].map(m => m[1])[info.idx];
    const tgt = rid && (rels.match(new RegExp('Id="'+rid+'"[^>]*Target="([^"]+)"')) || rels.match(new RegExp('Target="([^"]+)"[^>]*Id="'+rid+'"')) || [])[1];
    if (tgt){ slideName = 'ppt/' + tgt.replace(/^\/?ppt\//,'').replace(/^\.\.\//,''); xml = await z.text(slideName); } }
  return { xml, zipRef, slideName };
}
// the image file of a picture on the selected slide (its PNG/JPEG bytes), found by id/name/place in the slide's XML
async function picFileOf(pic){
  const info = await PowerPoint.run(async ctx => { const P = ctx.presentation, all = P.slides; all.load('items/id'); const sl = P.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
    const slide = sl.items[0], sh = slide.shapes.getItem(pic.id); sh.load('id,name,left,top,width,height'); let b64 = null;
    if (Office.context.requirements.isSetSupported('PowerPointApi','1.8')){ try { const ex = slide.exportAsBase64(); await ctx.sync(); b64 = ex.value; } catch(e){} }
    await ctx.sync(); return { b64, idx: all.items.findIndex(x => x.id === slide.id), s: { id: sh.id, name: sh.name, left: sh.left, top: sh.top, width: sh.width, height: sh.height } }; });
  const { xml, zipRef, slideName } = await slideXmlOf(info); if (!xml) return null;
  const doc = new DOMParser().parseFromString(xml, 'application/xml'), E = 12700, s = info.s;
  const rels = await zipRef.text(slideName.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels')) || '';
  const near = el => { const o = el.getElementsByTagNameNS('*','off')[0], x = el.getElementsByTagNameNS('*','ext')[0]; return o && x ? Math.abs(o.getAttribute('x')/E - s.left) + Math.abs(o.getAttribute('y')/E - s.top) + Math.abs(x.getAttribute('cx')/E - s.width) : 1e9; };
  const pics = [...doc.getElementsByTagNameNS('*','pic')], nvId = el => { const nv = el.getElementsByTagNameNS('*','cNvPr')[0]; return nv && [nv.getAttribute('id'), nv.getAttribute('name')]; };
  const el = pics.find(e => { const n = nvId(e); return n && n[0] === String(s.id) && n[1] === s.name; }) || pics.sort((a,b) => near(a) - near(b))[0]; if (!el) return null;
  for (const b of el.getElementsByTagNameNS('*','blip')){ const id = b.getAttribute('r:embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed');
    const m = id && (rels.match(new RegExp('Id="'+id+'"[^>]*Target="([^"]+)"')) || rels.match(new RegExp('Target="([^"]+)"[^>]*Id="'+id+'"'))); if (!m) continue;
    const by = await zipRef.bytes('ppt/' + m[1].replace(/^\.\.\//,'').replace(/^\/?ppt\//,'')); if (by) return by; }
  return null; }
// a table picture of this tool: its whole data (pictures too) is inside its PNG
async function tblOfPic(pic){ try { const by = await picFileOf(pic); return by ? await window.__tbl.readText(new Blob([by])) : null; } catch(e){ return null; } }
// a picture of this tool: its code is kept inside the image file itself (SVG metadata or PNG text)
async function picCodeOf(ids, target, zipRef){ let code = null;
  for (const rid of ids){ const t = target(rid); if (!t) continue; const by = await zipRef.bytes(t); if (!by) continue;
    if (/\.svg$/i.test(t)){ const m = new TextDecoder().decode(by).match(/ArabicEq:([A-Za-z0-9+\/=]+)/); if (m){ try { code = decodeURIComponent(escape(atob(m[1]))); } catch(e){} } }
    else { try { code = await readMeta(new Blob([by])); } catch(e){} }
    if (code) break; }
  return code; }
// the current slide as pptx bytes (a one-slide export when PowerPoint allows it, else the whole file) and its index in those bytes
async function nativeEq(pic){ const r = await nativeEqs([pic]); return r === null ? null : r[0]; }
async function nativeEqs(pics){ // per shape: its equation, or false; null = could not read the slide
  try {
    const info = await PowerPoint.run(async ctx => {
      const P = ctx.presentation, all = P.slides; all.load('items/id'); const sl = P.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
      const slide = sl.items[0]; const shs = pics.map(pc => { const sh = slide.shapes.getItem(pc.id); sh.load('id,name,left,top,width,height'); return sh; }); await ctx.sync();
      let b64 = null;
      if (Office.context.requirements.isSetSupported('PowerPointApi','1.8')){ try { const ex = slide.exportAsBase64(); await ctx.sync(); b64 = ex.value; } catch(e){} }
      const clr = []; for (const sh of shs) clr.push(await (async () => { try { // the first visible letter's color, as PowerPoint shows it (theme colors resolved)
        const tr = sh.textFrame.textRange; tr.load('text'); tr.font.load('color'); await ctx.sync();
        if (tr.font.color) return tr.font.color;
        const i = String(tr.text || '').search(/\S/); if (i < 0) return null;
        const f = tr.getSubstring(i, 1).font; f.load('color'); await ctx.sync(); return f.color || null; } catch(e){ return null; } })());
      return { b64, idx: all.items.findIndex(x => x.id === slide.id), shs: shs.map((sh,i) => ({ id: sh.id, name: sh.name, left: sh.left, top: sh.top, width: sh.width, height: sh.height, color: clr[i] })) };
    });
    const { xml, zipRef, slideName } = await slideXmlOf(info);
    if (!xml) return null;
    const list = OMML.fromSlideXml(xml);
    try { // pictures of this tool: the code is kept inside the image file itself
      const doc = new DOMParser().parseFromString(xml, 'application/xml');
      const relName = slideName.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'), rels = await zipRef.text(relName) || '';
      const target = id => { const m = rels.match(new RegExp('Id="'+id+'"[^>]*Target="([^"]+)"')) || rels.match(new RegExp('Target="([^"]+)"[^>]*Id="'+id+'"')); return m && ('ppt/' + m[1].replace(/^\.\.\//,'').replace(/^\/?ppt\//,'')); };
      for (const pc of doc.getElementsByTagNameNS('*','pic')){
        const nv = pc.getElementsByTagNameNS('*','cNvPr')[0]; if (!nv) continue;
        const ids = [...pc.getElementsByTagNameNS('*','svgBlip'), ...pc.getElementsByTagNameNS('*','blip')].map(b => b.getAttribute('r:embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')).filter(Boolean);
        const code = await picCodeOf(ids, target, zipRef);
        if (code){ const off = pc.getElementsByTagNameNS('*','off')[0], ext = pc.getElementsByTagNameNS('*','ext')[0], E = 12700;
          list.push({ id: nv.getAttribute('id'), name: nv.getAttribute('name'), code, left: off ? +off.getAttribute('x')/E : 0, top: off ? +off.getAttribute('y')/E : 0, width: ext ? +ext.getAttribute('cx')/E : 0, height: ext ? +ext.getAttribute('cy')/E : 0 }); }
      }
    } catch(e){}
    return info.shs.map(s => { if (!list.length) return false; const near = f => Math.abs(f.left - s.left) + Math.abs(f.top - s.top) + Math.abs(f.width - s.width) + Math.abs(f.height - s.height);
    const byId = list.find(f => String(f.id) === String(s.id) && f.name === s.name);
    const hit = byId || list.filter(f => f.name === s.name).sort((a,b)=>near(a)-near(b))[0] || list.slice().sort((a,b)=>near(a)-near(b))[0];
    const hx = c => /^#?[0-9a-f]{6}$/i.test(String(c||'')) ? ('#' + String(c).replace('#','')).toLowerCase() : null;
    return hit && (byId || hit.name === s.name || near(hit) < 40) ? { ...hit, color: hx(s.color) || hit.color || ('pt' in hit ? '#000000' : null), m: true } : false; }); // m: the size is in slide points already
  } catch(e){ return null; }
}
window.__aeq.nativeEq = nativeEq; window.__aeq.omml = OMML;

async function readSelection(){
  if (!hasPPT()) return { unsupported:true };
  return PowerPoint.run(async ctx => {
    const sel = ctx.presentation.getSelectedShapes(); sel.load('items/id,items/type,items/name,items/left,items/top,items/width,items/height');
    const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id');
    await ctx.sync();
    const sh = sel.items[0]; if (!sh) return { none:true, slide: sl.items[0] && sl.items[0].id };
    return { id: sh.id, type: String(sh.type), name: sh.name, left: sh.left, top: sh.top, width: sh.width, height: sh.height, slide: sl.items[0] && sl.items[0].id };
  }).catch(e => ({ error: String(e && e.message || e) }));
}
// selecting a text box on the slide sets the equation size to its font size
function setSize(pt, matched){
  pt = Math.round(pt*2)/2; if (!(pt >= 6 && pt <= 120)) return;
  const sel = $('size');
  if (![...sel.options].some(o => +o.value === pt)){ const o = document.createElement('option'); o.value = String(pt); o.textContent = String(pt);
    const after = [...sel.options].find(x => +x.value > pt); sel.insertBefore(o, after || null); }
  st.pt = pt; sel.value = String(pt); matchedPt = matched; matchedVal = pt;
  sel.classList.toggle('matched', matched); sel.dataset.tip = matched ? 'مطابق للنص المحدد' : 'حجم الخط (pt)';
  schedule();
}
async function matchTextSize(){
  if (!hasPPT()) return;
  try {
    const pt = await PowerPoint.run(async ctx => {
      const sel = ctx.presentation.getSelectedShapes(); sel.load('items/id'); await ctx.sync();
      const sh = sel.items[0]; if (!sh) return null;
      const tr = sh.textFrame.textRange; tr.load('text'); tr.font.load('size'); await ctx.sync();
      if (!tr.text || !tr.text.trim()) return null;
      if (tr.font.size) return tr.font.size;
      const f = tr.getSubstring(0, 1).font; f.load('size'); await ctx.sync(); return f.size; // mixed sizes: take the first letter
    });
    if (pt) setSize(pt, true);
  } catch(e){} // pictures and other objects have no text
}
async function onSelChange(){
  // the size stays 12 by default (Zaher 2026-12-15): selecting a text box no longer changes it (matchTextSize kept, not called)
  const r = await readSelection();
  if (r.id){ lastPic = { ...r, t: Date.now() }; emptyAt=0; paneAt=0; } // any kind of object: picture, MathType equation, text box…
  if (r.id && /table/i.test(r.type) && window.__tblAuto) window.__tblAuto(r.id); // the table panel reads a selected table at once
  else if (r.none && lastPic && !emptyAt){ emptyAt = Date.now(); } // first deselection after picking the picture
}
// the first touch of this pane after picking a picture; a deselection at about that moment came from moving focus here
const touchPane = () => { if (lastPic && !paneAt) paneAt = Date.now(); };
['mousedown','focusin','keydown'].forEach(ev => document.addEventListener(ev, touchPane, true));
window.addEventListener('focus', touchPane);
const picStillMeant = () => lastPic && (!emptyAt || (paneAt && Math.abs(emptyAt - paneAt) < 2500));
async function takeSelectedPlace(){
  if (!hasPPT()) return { info: 'أُدرجت في الوسط.' };
  const now = await readSelection();
  if (now.error) return { info: 'تعذّر الوصول إلى العنصر المحدد.' };
  let pic = null;
  if (now.id) pic = now;
  else if (picStillMeant() && (!now.slide || lastPic.slide === now.slide)) pic = lastPic; // selection was lost when the pane got focus
  if (!pic) return null;
  return placeOf(pic.id);
}
async function shapeBox(id){
  try { return await PowerPoint.run(async ctx => {
    const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
    const sh = sl.items[0].shapes.getItem(id); sh.load('left,top,width,height'); await ctx.sync();
    if (ctx.presentation.setSelectedShapes) ctx.presentation.setSelectedShapes([]);
    await ctx.sync();
    return { left: sh.left, top: sh.top, width: sh.width, height: sh.height };
  }); } catch(e){ return null; }
}
async function placeOf(id){
  try {
    return await PowerPoint.run(async ctx => {
      const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
      const sh = sl.items[0].shapes.getItem(id); sh.load('id,name,type,left,top,width,height'); await ctx.sync();
      const place = { id: sh.id, left: sh.left, top: sh.top, width: sh.width, height: sh.height, name: sh.name, old: isOldEq(sh) };
      if (!place.old && !/image|picture/i.test(String(sh.type||''))){ try { // a text box: where its text really sits (inside the box's margins)
        const tf = sh.textFrame; tf.load('rightMargin,hasText'); await ctx.sync(); if (tf.hasText){ place.text = true; place.rIn = +tf.rightMargin || 0; } } catch(e){ place.text = true; place.rIn = 7.2; } }
      if (ctx.presentation.setSelectedShapes) ctx.presentation.setSelectedShapes([]); // the old one is deleted after the new one is in
      await ctx.sync(); lastPic = null;
      return place;
    });
  } catch(e){ lastPic = null; return { info: 'تعذّر نقل العنصر.' }; }
}
if (window.Office) Office.onReady(info => {
  if (!info || !info.host) return;
  $('insertDoc').hidden=false;
  if (info.host === Office.HostType.PowerPoint && Office.context.document.addHandlerAsync)
    Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, () => { onSelChange(); });
  const isPPT = info.host === Office.HostType.PowerPoint;
  const showMode = () => { $('insertDoc').classList.remove('replacing');
    $('insertDoc').dataset.tip = 'إدراج (⌘ + Enter)'; $('insertDoc').removeAttribute('title'); };
  showMode();
  // SVG keeps its text live, so it needs the booklet fonts on this device; without them we insert PNG
  let svgOn = false;
  const FONTS = ['UULA Sans','Mazeri Arabic Math symbol','Mazeri Arabic Math symbol2'];
  if (window.FontFace) Promise.all(FONTS.map((f,i) => new FontFace('aeq-probe-'+i, 'local("'+f+'")').load().then(()=>true, ()=>false)))
    .then(r => { svgOn = r.every(Boolean); }).catch(()=>{});
  $('size').addEventListener('change', () => { if (matchedPt && st.pt !== matchedVal){ matchedPt = false; $('size').classList.remove('matched'); $('size').dataset.tip = 'حجم الخط (pt)'; } });
  // ⌘ + Enter (Ctrl + Enter on Windows) = «إدراج»
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.altKey && !$('insertDoc').hidden){ e.preventDefault(); e.stopPropagation(); $('insertDoc').click(); } }, true);

  // «تعديل»: read the hidden code of the selected equation back into the writing box; the next «إدراج» replaces it
  let editTarget = null;
  if (isPPT && hasPPT()){ $('editEq').hidden=false;
    $('editEq').addEventListener('click', async () => {
      const now = await readSelection();
      const pic = now.id ? now : (picStillMeant() && (!now.slide || lastPic.slide === now.slide) ? lastPic : null);
      if (!pic) return flash('حدد المعادلة أولًا.', false);
      const many = now.id ? await selectedAll() : [];
      if (many.length > 1) return editMany(many, now.slide);
      if (many.length === 1 && many[0].id !== pic.id) Object.assign(pic, { id: many[0].id }); // a group holding one box
      const raw = (await readTags([pic.id]))[0];
      let m;
      if (!raw){ // a native PowerPoint equation: read it from the slide file and write it in Arabic order
        flash('جارٍ قراءة المعادلة…');
        const nat = await nativeEq(pic);
        if (!nat) return flash(nat===false ? 'لا يوجد كود محفوظ لهذه الصورة.' : 'تعذّرت قراءة المعادلة.', false);
        m = { c: nat.code, color: nat.color, pt: nat.pt, m: true };
        setTimeout(()=>flash('حُوّلت المعادلة. راجعها ثم اضغط «تعديل».'), 50);
      }
      else { try { m = JSON.parse(decodeURIComponent(raw)); } catch(e){ return flash('تعذّرت قراءة الكود.', false); } }
      if (m.tbl){ if (Object.values(m.tbl.img || {}).some(x => !x.src)){ const full = await tblOfPic(pic); if (full) m.tbl = full; else flash('تعذّرت قراءة صور الجدول.', false); }
        window.__tbl.open(m.tbl); editTarget = { id: pic.id, slide: pic.slide }; // جدول اختيارات: opens in its panel
        $('insertDoc').classList.add('replacing'); $('insertDoc').dataset.tip = 'تعديل'; return; }
      if (m.color) setColor(m.color);
      if (m.align) setAlign(m.align); if (m.lf) setLf(m.lf); if (m.ls) setLsp(m.ls);
      if (m.pt) setSize(+m.pt, !!m.m);
      let mc = String(m.c || '');
      if (m.sp !== 'cm') mc = oldSpaces(mc, +m.pt || st.pt);
      if (m.weight && String(m.weight) !== '400'){ // an older picture drawn all bold: the bold goes into its code, the setting stays normal
        mc = wrapLines('سماكة', String(m.weight), mc); }
      src.focus(); src.setRangeText(mc, 0, src.value.length, 'end'); snap(true);
      ensureFont().then(update);
      editTarget = { id: pic.id, slide: pic.slide };
      $('insertDoc').classList.add('replacing'); $('insertDoc').dataset.tip = 'تعديل';
    });
  }
  // several boxes selected: each one read (saved code, or a PowerPoint equation), top to bottom, into one writing; «تعديل» puts the result in their place
  // every selected box; a group is opened up into its boxes (and taken apart, so each box can be replaced in its place)
  async function selectedAll(){ try { return await PowerPoint.run(async ctx => {
    const F = 'items/id,items/name,items/type,items/left,items/top,items/width,items/height';
    const sel = ctx.presentation.getSelectedShapes(); sel.load(F); await ctx.sync();
    const out = [], groups = [];
    const walk = async (items, grp) => { for (const x of items){
      if (x.type === 'Group'){ let kids = null; try { kids = x.group.shapes; kids.load(F); await ctx.sync(); } catch(e){ kids = null; }
        if (kids){ groups.push(x); await walk(kids.items, grp || x.id); continue; } }
      out.push({ id: x.id, name: x.name, left: x.left, top: x.top, width: x.width, height: x.height, grp: grp || null }); } };
    await walk(sel.items, null);
    if (groups.length){ try { for (const g of groups){ g.group.ungroup(); await ctx.sync(); }
        // the boxes now sit on the slide itself; find each again (by id, else by name and place)
        const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
        const all = sl.items[0].shapes; all.load('items/id,items/name,items/left,items/top'); await ctx.sync();
        for (const o of out){ const same = all.items.find(z => z.id === o.id) || all.items.find(z => z.name === o.name && Math.abs(z.left - o.left) < 1 && Math.abs(z.top - o.top) < 1);
          if (same){ o.id = same.id; o.grp = null; } }
        if (ctx.presentation.setSelectedShapes){ ctx.presentation.setSelectedShapes(out.map(o => o.id)); await ctx.sync(); }
      } catch(e){} }
    return out; }); } catch(e){ return []; } }
  // two choices for several boxes: one picture for all, or one picture for each box in its own place
  function chooseHow(n, pics){ return new Promise(res => {
    const bg = document.createElement('div'); bg.className = 'howbg';
    bg.innerHTML = pics ? '<div class="howbox" dir="rtl"><b>حدّدت ' + n + ' صور</b><button type="button" class="btn primary" data-v="merge">معادلة واحدة لها كلها</button><button type="button" class="btn" data-v="each">معادلة لكل صورة في مكانها</button><button type="button" class="howx" data-v="" aria-label="إلغاء">✕</button></div>'
      : '<div class="howbox" dir="rtl"><b>حدّدت ' + n + ' مربعات</b><button type="button" class="btn primary" data-v="merge">صورة واحدة لها كلها</button><button type="button" class="btn" data-v="each">صورة لكل مربع في مكانه</button><button type="button" class="howx" data-v="" aria-label="إلغاء">✕</button></div>';
    const sw = '<span style="display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid #8a93a1;vertical-align:-2px;margin-inline-start:6px;background:' + st.color + '"></span>';
    bg.querySelector('[data-v=each]').insertAdjacentHTML('afterend', '<button type="button" class="btn" data-v="eachc">' + (pics ? 'لكل صورة في مكانها باللون المختار' : 'لكل مربع في مكانه باللون المختار') + sw + '</button>');
    bg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b && e.target !== bg) return; bg.remove(); res(b ? b.dataset.v : ''); });
    document.body.appendChild(bg); bg.querySelector('[data-v=merge]').focus(); }); }
  // several selected pictures (AI reading): one equation for all of them, or each picture read alone and replaced by its equation in its place
  window.__aeqMultiPics = async list => {
    const how = await chooseHow(list.length, true); if (!how){ flash('أُلغي.', false); return 'cancel'; }
    if (how === 'merge') return 'merge';
    const slide = (await readSelection()).slide;
    list = list.slice().sort((a,b) => (Math.abs(a.top-b.top) > 6 ? a.top-b.top : (b.left+b.width)-(a.left+a.width))); // top first; same row: the right one first
    let ok = 0, n = 0; const keepClr = st.color;
    for (const x of list){ n++;
      flash('⏳ صورة ' + n + ' من ' + list.length + '…');
      let code = ''; try { code = await window.__aeqReadCode(x.blob); } catch(e){ flash(e.message || 'تعذّرت قراءة الصورة.', false); continue; }
      if (!code) continue;
      const ink = how === 'eachc' ? null : window.__aeqInk && await window.__aeqInk(x.blob); setColor(ink || keepClr); // the color of this picture's own writing
      src.setRangeText(String(code), 0, src.value.length, 'end'); snap(true); update();
      editTarget = { id: x.id, slide };
      if (await doInsert()) ok++;
      await new Promise(r => setTimeout(r, 150)); }
    setColor(keepClr); showMode(); flash('وُضعت ' + ok + ' من ' + list.length + '، كل معادلة مكان صورتها.', ok === list.length);
    return 'done'; };
  async function eachOwn(list, tags, need, nat, slide, force){
    const keep = { color: st.color, pt: st.pt, m: matchedPt }; let ok = 0, n = 0;
    for (let i = 0; i < list.length; i++){
      const x = list[i]; let code = null, meta = null;
      if (tags[i]){ try { meta = JSON.parse(decodeURIComponent(tags[i])); code = meta.sp === 'cm' ? meta.c : oldSpaces(meta.c || '', +meta.pt || st.pt); } catch(e){} }
      else { const r = nat[need.indexOf(x)]; if (r){ code = r.code; meta = r; } }
      if (!code) continue; n++;
      flash('صورة ' + n + '…');
      setColor(force || meta.color || keep.color); if (meta.pt) setSize(+meta.pt, !!meta.m);
      if (meta.align) setAlign(meta.align); if (meta.lf) setLf(meta.lf); if (meta.ls) setLsp(meta.ls);
      src.setRangeText(String(code), 0, src.value.length, 'end'); snap(true); update();
      editTarget = { id: x.id, slide };
      if (await doInsert()) ok++;
      await new Promise(r => setTimeout(r, 150));
    }
    setColor(keep.color); setSize(keep.pt, keep.m); showMode();
    flash('وُضعت ' + ok + ' صور، كل واحدة مكان مربعها.', ok === n);
  }
  async function editMany(list, slide){
    flash('جارٍ قراءة ' + list.length + ' مربعات…');
    list.sort((a,b) => (Math.abs(a.top-b.top) > 6 ? a.top-b.top : (b.left+b.width)-(a.left+a.width))); // top first; same row: the right one first
    const tags = await readTags(list.map(x => x.id));
    const need = list.filter((x,i) => !tags[i]); const nat = need.length ? (await nativeEqs(need)) || need.map(()=>null) : [];
    const got = [], used = []; let first = null;
    list.forEach((x,i) => { let code = null, meta = null;
      if (tags[i]){ try { meta = JSON.parse(decodeURIComponent(tags[i])); code = meta.sp === 'cm' ? meta.c : oldSpaces(meta.c || '', +meta.pt || st.pt); } catch(e){} }
      else { const r = nat[need.indexOf(x)]; if (r){ code = r.code; meta = r; } }
      if (code){ got.push({ x, code: String(code).trim(), color: meta && meta.color ? String(meta.color).toLowerCase() : null }); used.push(x); if (!first) first = meta; } });
    { const cnt = {}; got.forEach(g => { if (g.color) cnt[g.color] = (cnt[g.color] || 0) + 1; }); // the most common color is the picture's color; a box in another color keeps it inside
      const base = Object.keys(cnt).sort((a,b) => cnt[b] - cnt[a])[0];
      if (base){ first = Object.assign({}, first, { color: base });
        got.forEach(g => { if (g.color && g.color !== base && !/^\s*لون\{/.test(g.code)) g.code = wrapLines('لون', g.color, g.code); }); } }
    // boxes side by side (they overlap vertically) go on one line, right to left as on the slide; rows top to bottom
    const rows = [];
    for (const g of got.slice().sort((a,b) => (a.x.top + a.x.height/2) - (b.x.top + b.x.height/2))){
      const t = g.x.top, b = g.x.top + g.x.height, row = rows.find(r => Math.min(b, r.b) - Math.max(t, r.t) >= .5*Math.min(g.x.height, r.b - r.t));
      if (row){ row.items.push(g); row.t = Math.min(row.t, t); row.b = Math.max(row.b, b); } else rows.push({ t, b, items: [g] }); }
    rows.sort((a,b) => a.t - b.t);
    const lines = rows.map(r => r.items.sort((a,b) => (b.x.left + b.x.width) - (a.x.left + a.x.width)).map(g => g.code).join(' '));
    if (!lines.length) return flash('لم أجد معادلات في المربعات المحددة.', false);
    if (used.length > 1){ const how = await chooseHow(used.length); if (!how) return flash('أُلغي.', false);
      if (how === 'each' || how === 'eachc') return eachOwn(list, tags, need, nat, slide, how === 'eachc' ? st.color : null); }
    if (first && first.color) setColor(first.color);
    if (first && first.ls) setLsp(first.ls);
    if (first && first.pt) setSize(+first.pt, !!first.m);
    src.focus(); src.setRangeText(lines.join('\n'), 0, src.value.length, 'end'); snap(true);
    ensureFont().then(update);
    const R = Math.max(...used.map(x => x.left + x.width)), T = Math.min(...used.map(x => x.top)), L = Math.min(...used.map(x => x.left));
    const tids = [...new Set(used.map(x => x.grp || x.id))];
    editTarget = { id: tids[0], extra: tids.slice(1), slide, box: { left: L, top: T, width: R - L } };
    $('insertDoc').classList.add('replacing'); $('insertDoc').dataset.tip = 'تعديل';
    flash('قُرئت ' + used.length + ' من ' + list.length + '. راجعها ثم اضغط «تعديل».', used.length === list.length);
  }
  // ===== جدول اختيارات ⤓: the selected table, text boxes and pictures of this tool → the table panel; «تعديل» then puts the picture in their place =====
  const tnote = m => { status.style.color = 'var(--muted)'; status.textContent = m; setTimeout(() => { if (status.textContent === m) status.textContent = ''; }, 5000); };
  const replaceAll = (ids, box, slide) => { if (!ids.length) return; editTarget = { id: ids[0], extra: ids.slice(1), slide, box, tbl: true };
    $('insertDoc').classList.add('replacing'); $('insertDoc').dataset.tip = 'تعديل'; };
  const kidsOf = (el, n) => [...el.children].filter(c => c.localName === n);
  const AN = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  // a choice's own letter typed at its start: أ) (ب) a- ⓐ … → removed; tells the letters too
  const MARK = /^\s*(?:نص\{)?\s*[(\[]?\s*([أابجدوa-fA-F]|هـ|ه)\s*[)\].\-–:]\s*/;
  const CIRC = /^\s*([ⓐ-ⓕ])\s*/;
  function stripMark(code){ let m = CIRC.exec(code); if (m) return { code: code.slice(m[0].length), en: true };
    m = MARK.exec(code); if (!m) return { code };
    let rest = code.slice(m[0].length); if (/^نص\{/.test(code.trim()) && !/^\s*نص\{/.test(rest)) rest = /\}/.test(rest) && !/\{/.test(rest.split('}')[0]) ? 'نص{' + rest : rest; // the mark was inside a نص{…}
    rest = rest.replace(/^نص\{\s*\}\s*/, '');
    return { code: rest.trim(), en: /[a-f]/i.test(m[1]), ar: !/[a-f]/i.test(m[1]) }; }
  // a typed number at the start: «12.» «١٢)» → removed, kept as the question number
  function stripNum(code){ const m = /^\s*(?:نص\{)?\s*([0-9٠-٩]{1,3})\s*[.)\-–]\s*/.exec(code); if (!m) return { code };
    let rest = code.slice(m[0].length); if (/^\s*نص\{/.test(code) && !/^\s*نص\{/.test(code.slice(m[0].length - 0)) && /^\s*نص\{\s*[0-9٠-٩]/.test(code)) rest = 'نص{' + rest;
    return { code: rest.replace(/^نص\{\s*\}\s*/, '').trim(), num: m[1].replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)) }; }
  const paraNum = p => { const pPr = p && kidsOf(p, 'pPr')[0], a = pPr && kidsOf(pPr, 'buAutoNum')[0]; if (!a) return null;
    const t = a.getAttribute('type') || ''; if (/^arabic|^roman/i.test(t) || !/alpha|hebrew|thai|abjad/i.test(t)) return { num: String(+(a.getAttribute('startAt') || 1)) };
    return { alpha: true, en: /alpha/i.test(t) && !/arabic/i.test(t) }; };
  function geoOf(el){ const E = 12700; let xf = kidsOf(el, 'xfrm')[0];
    if (!xf){ const pr = kidsOf(el, 'spPr')[0] || kidsOf(el, 'grpSpPr')[0]; xf = pr && kidsOf(pr, 'xfrm')[0]; }
    const off = xf && kidsOf(xf, 'off')[0], ext = xf && kidsOf(xf, 'ext')[0];
    return off && ext ? { left: +off.getAttribute('x')/E, top: +off.getAttribute('y')/E, width: +ext.getAttribute('cx')/E, height: +ext.getAttribute('cy')/E, xf } : null; }
  // shapes holding equations sit inside mc:AlternateContent (mc:Choice): take the shape itself
  const shapesIn = par => [...par.children].flatMap(c => c.localName === 'AlternateContent' ? [...((kidsOf(c, 'Choice')[0] || kidsOf(c, 'Fallback')[0] || c).children)] : [c]).filter(c => /^(sp|pic|graphicFrame|grpSp|cxnSp)$/.test(c.localName));
  const nvOf = el => { const nv = [...el.children].find(c => /^nv/.test(c.localName)); return nv && kidsOf(nv, 'cNvPr')[0]; };
  // the shapes inside a group, with their place on the slide
  function flatten(el, g){ if (el.localName !== 'grpSp') return [{ el, g }];
    const xf = g && g.xf, co = xf && kidsOf(xf, 'chOff')[0], ce = xf && kidsOf(xf, 'chExt')[0], E = 12700;
    const cx = co ? +co.getAttribute('x')/E : g.left, cy = co ? +co.getAttribute('y')/E : g.top, kx = ce && +ce.getAttribute('cx') ? g.width / (+ce.getAttribute('cx')/E) : 1, ky = ce && +ce.getAttribute('cy') ? g.height / (+ce.getAttribute('cy')/E) : 1;
    const out = []; for (const c of shapesIn(el)){ const cg = geoOf(c); if (!cg) continue;
      const pg = Object.assign({}, cg, { left: g.left + (cg.left - cx)*kx, top: g.top + (cg.top - cy)*ky, width: cg.width*kx, height: cg.height*ky });
      out.push(...flatten(c, pg)); } return out; }
  const isAr = s => /[ء-ي]/.test(String(s).replace(/نص\{|\}/g, ''));
  const LETTERS = /^(?:نص\{)?\s*(أ|ب|a|b|صح|خطأ|ص|خ)?\s*\}?$/;
  // a PowerPoint table → its rows of cells (merged cells once, with their place on the slide)
  function tableRows(gf, g){ const E = 12700, tbl = gf.getElementsByTagNameNS(AN, 'tbl')[0]; if (!tbl) return null;
    const grid = tbl.getElementsByTagNameNS(AN, 'gridCol'), cols = [...grid].map(c => +c.getAttribute('w')/E), rows = []; let y = g.top;
    for (const tr of kidsOf(tbl, 'tr')){ const h = +tr.getAttribute('h')/E, cells = []; let ci = 0;
      for (const tc of kidsOf(tr, 'tc')){ const span = +(tc.getAttribute('gridSpan') || 1), x = g.left + cols.slice(0, ci).reduce((a,b) => a+b, 0), w = cols.slice(ci, ci + span).reduce((a,b) => a+b, 0); ci++;
        if (tc.getAttribute('hMerge') === '1' || tc.getAttribute('vMerge') === '1') continue;
        const ps = [...tc.getElementsByTagNameNS(AN, 'p')]; cells.push({ x, w, y, h, span, code: ps.map(OMML.paraLine).filter(Boolean).join('\n'), bu: paraNum(ps[0]) }); }
      rows.push({ y, h, cells }); y += h; }
    return { rows, ncol: cols.length }; }
  // the rows of things on the slide, top to bottom; in each row the right one first (rtl)
  function inRows(items, rtl){ const rows = [];
    for (const it of items.slice().sort((a,b) => (a.top + a.height/2) - (b.top + b.height/2))){ const c = it.top + it.height/2;
      const r = rows.find(r => c >= r.t && c <= r.b); if (r){ r.items.push(it); r.t = Math.min(r.t, it.top); r.b = Math.max(r.b, it.top + it.height); } else rows.push({ t: it.top, b: it.top + it.height, items: [it] }); }
    rows.sort((a,b) => a.t - b.t); rows.forEach((r, i) => r.items.sort((a,b) => a.el === b.el ? a.sub - b.sub : rtl ? (b.left + b.width) - (a.left + a.width) : a.left - b.left));
    rows.forEach((r, i) => r.items.forEach(x => x.row = i)); return rows.flatMap(r => r.items); }
  async function readSelTable(){
    const info = await PowerPoint.run(async ctx => {
      const P = ctx.presentation, all = P.slides; all.load('items/id'); const sl = P.getSelectedSlides(); sl.load('items/id');
      const sel = P.getSelectedShapes(); sel.load('items/id,items/name,items/type,items/left,items/top,items/width,items/height'); await ctx.sync();
      if (!sel.items.length || !sl.items.length) return null;
      const slide = sl.items[0], shs = slide.shapes; shs.load('items/id,items/name,items/type,items/left,items/top,items/width,items/height'); let b64 = null;
      if (Office.context.requirements.isSetSupported('PowerPointApi','1.8')){ try { const ex = slide.exportAsBase64(); await ctx.sync(); b64 = ex.value; } catch(e){} }
      await ctx.sync();
      const o = x => ({ id: x.id, name: x.name, type: String(x.type), left: x.left, top: x.top, width: x.width, height: x.height });
      return { b64, idx: all.items.findIndex(x => x.id === slide.id), slide: slide.id, shs: sel.items.map(o), all: shs.items.map(o) }; });
    if (!info) return null;
    const { xml, zipRef, slideName } = await slideXmlOf(info); if (!xml) return null;
    const doc = new DOMParser().parseFromString(xml, 'application/xml'), tree = doc.getElementsByTagNameNS('*', 'spTree')[0]; if (!tree) return null;
    const tops = shapesIn(tree).map(el => ({ el, nv: nvOf(el), g: geoOf(el) })).filter(x => x.g);
    const near = (a, s) => Math.abs(a.left - s.left) + Math.abs(a.top - s.top) + Math.abs(a.width - s.width) + Math.abs(a.height - s.height);
    const relName = slideName.replace(/slides\/(slide\d+\.xml)$/, 'slides/_rels/$1.rels'), rels = await zipRef.text(relName) || '';
    const target = id => { const m = rels.match(new RegExp('Id="'+id+'"[^>]*Target="([^"]+)"')) || rels.match(new RegExp('Target="([^"]+)"[^>]*Id="'+id+'"')); return m && ('ppt/' + m[1].replace(/^\.\.\//,'').replace(/^\/?ppt\//,'')); };
    const items = [], tables = [], plainPics = [], loosePics = [];
    for (const s of info.shs){
      const hit = tops.find(x => x.nv && String(x.nv.getAttribute('id')) === String(s.id) && x.nv.getAttribute('name') === s.name)
        || tops.filter(x => x.nv && x.nv.getAttribute('name') === s.name).sort((a,b) => near(a.g, s) - near(b.g, s))[0] || tops.slice().sort((a,b) => near(a.g, s) - near(b.g, s))[0];
      if (!hit || near(hit.g, s) > 40) continue;
      // a group that mixes writing with a drawing (a number line of arrows, a figure…) and has no letter circles: one picture in its cell, as it looks
      if (hit.el.localName === 'grpSp'){ const parts = flatten(hit.el, hit.g).map(x => x.el), txtOf = e => [...e.getElementsByTagNameNS(AN, 't')].map(t => t.textContent).join('').trim();
        const prst = e => { const g = e.getElementsByTagNameNS(AN, 'prstGeom')[0]; return g ? g.getAttribute('prst') : ''; };
        const drawn = parts.some(e => e.localName === 'cxnSp' || (e.localName === 'sp' && !txtOf(e) && !/^(rect)?$/.test(prst(e)))); // lines, arrows, dots
        const circles = parts.some(e => e.localName === 'sp' && /ellipse/.test(prst(e)) && txtOf(e).length && txtOf(e).length <= 2);
        if (drawn && !circles && !parts.some(e => e.localName === 'graphicFrame' && tableRows(e, hit.g))){ const src = await shapePng(s.id, hit.g.width); if (src){ loosePics.push({ el: hit.el, g: hit.g, s, src, group: true }); continue; } } } // no picture of it: its parts one by one
      for (const { el, g } of flatten(hit.el, hit.g)){
        if (el.localName === 'graphicFrame'){ const t = tableRows(el, g); if (t) tables.push(Object.assign(t, { g })); else loosePics.push({ el, g, s, top: hit.el === el }); continue; }
        if (el.localName === 'pic'){ const ids = [...el.getElementsByTagNameNS('*','svgBlip'), ...el.getElementsByTagNameNS('*','blip')].map(b => b.getAttribute('r:embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')).filter(Boolean);
          const code = await picCodeOf(ids, target, zipRef); if (code) items.push(Object.assign({ el, sub: 0, code: code.trim(), pic: true }, g)); else { plainPics.push(Object.assign({ el }, s)); loosePics.push({ el, g, s, top: hit.el === el, ids }); } continue; }
        if (el.localName !== 'sp') continue;
        const geom = el.getElementsByTagNameNS(AN, 'prstGeom')[0], ps = [...el.getElementsByTagNameNS(AN, 'p')];
        const txt = [...el.getElementsByTagNameNS(AN, 't')].map(t => t.textContent).join('').trim();
        if (geom && /ellipse/.test(geom.getAttribute('prst')) && txt.length <= 2){ if (txt) items.push(Object.assign({ el, sub: 0, mark: txt }, g)); continue; } // a drawn letter circle
        ps.forEach((p, i) => { const code = OMML.paraLine(p); if (code) items.push(Object.assign({ el, sub: i, code, bu: paraNum(p) }, g)); }); } }
    const ids = info.shs.map(s => s.id), L = Math.min(...info.shs.map(s => s.left)), T = Math.min(...info.shs.map(s => s.top)), R = Math.max(...info.shs.map(s => s.left + s.width));
    const out = { slide: info.slide, ids, box: { left: L, top: T, width: R - L }, pics: plainPics.length && !tables.length && !items.length && !loosePics.some(lp => lp.group) };
    const tblPicEls = new Set(plainPics.map(x => x.el)); // selected plain pictures on a table: taken by the scan of the table below
    let d = null;
    if (tables.length){ const t = tables[0], rtl = isAr(t.rows.map(r => r.cells.map(c => c.code).join(' ')).join(' ')) || !t.rows.length;
      // pictures of this tool lying on the table go into their cell; letter circles tell the letters
      const tb0 = t.g, inside = g => { const cx = g.left + g.width/2, cy = g.top + g.height/2; return cx > tb0.left && cx < tb0.left + tb0.width && cy > tb0.top && cy < tb0.top + tb0.height; };
      const used = new Set(items.map(it => it.el)); // equations of this tool lying on the table (selected or not) go into their cells, and away with the table
      for (const x of tops) for (const { el, g } of flatten(x.el, x.g)){ if (el.localName !== 'pic' || used.has(el) || !inside(g)) continue;
        const rid = [...el.getElementsByTagNameNS('*','svgBlip'), ...el.getElementsByTagNameNS('*','blip')].map(b => b.getAttribute('r:embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')).filter(Boolean);
        const code = await picCodeOf(rid, target, zipRef), nv = nvOf(el), o = info.all.find(s => nv && s.name === nv.getAttribute('name') && near(s, g) < 6);
        if (code) items.push(Object.assign({ el, sub: 0, code: code.trim(), pic: true }, g));
        else { // a plain picture (a graph, a box plot…): it becomes the picture of its cell
          let src = o ? await shapePng(o.id, g.width) : null;
          if (!src) for (const r of rid){ const tg = target(r); if (!tg || !/\.(png|jpe?g|gif)$/i.test(tg)) continue; const by = await zipRef.bytes(tg); if (!by) continue;
            let bin = ''; for (let k = 0; k < by.length; k += 32768) bin += String.fromCharCode.apply(null, by.subarray(k, k + 32768));
            src = 'data:image/' + (/png$/i.test(tg) ? 'png' : /gif$/i.test(tg) ? 'gif' : 'jpeg') + ';base64,' + btoa(bin); break; }
          if (!src) continue; items.push(Object.assign({ el, sub: 0, img: { src, w: g.width*4/3, h: g.height*4/3 } }, g)); }
        if (o && !out.ids.includes(o.id)) out.ids.push(o.id); }
      const cellAt = (x, y) => { for (const r of t.rows) for (const c of r.cells) if (x >= c.x && x <= c.x + c.w && y >= r.y && y <= r.y + r.h) return c; return null; };
      let ar = null;
      for (const it of items){ const c = cellAt(it.left + it.width/2, it.top + it.height/2); if (it.mark){ ar = ar == null ? isAr(it.mark) : ar; continue; } if (it.img){ if (c) c.img = it.img; continue; } if (c) c.code = c.code ? (rtl ? c.code + ' ' + it.code : it.code + ' ' + c.code) : it.code; }
      const order = cs => cs.slice().sort((a,b) => rtl ? b.x - a.x : a.x - b.x);
      const lt2 = r => { const k = r.cells.filter(c => LETTERS.test(c.code.trim())).length; return k >= 2 && k < r.cells.length; }; // a statement and its letter cells
      const susRow = r => { const f = r.cells.filter(c => c.code.trim() || c.img); return f.length === 1 && window.__tbl.isSus(stripNum(f[0].code).code); }; // «معلق»: a suspended question or statement
      const tf = t.ncol >= 3 && t.rows.some(lt2) && t.rows.every(r => lt2(r) || susRow(r) || !r.cells.some(c => c.code.trim() || c.img));
      const img = {};
      if (tf){ const stm = [], num = [];
        for (const r of t.rows){ const main = r.cells.slice().sort((a,b) => b.w - a.w)[0]; if (!main || !(main.code.trim() || main.img || r.cells.some(c => c !== main && LETTERS.test(c.code.trim())))) continue;
          const s = stripNum(main.code); if (main.img) img['t' + stm.length] = main.img; stm.push(s.code); num.push(main.bu && main.bu.num || s.num || null);
          const lt = r.cells.find(c => c !== main && /^(?:نص\{)?\s*[ab]/i.test(c.code.trim())); if (lt) ar = false; }
        if (stm.length) d = { kind: 'tf', img, tf: stm.slice(0, 20), tn: Math.min(20, stm.length), rtl, ar: ar == null ? rtl : ar, num: num[0] || undefined }; }
      else { const full = c => c.code.trim() || c.img, blank = !t.rows.some(r => r.cells.some(full)); // an empty table: its size comes from its cells
        const rows = blank ? t.rows : t.rows.filter(r => r.cells.some(full)); let q = '', num = null, first = 0;
        if (rows.length === 1 && !blank && susRow(rows[0]) || rows.length > 1 && (blank ? rows[0].cells.length === 1 || rows[0].cells[0].span === t.ncol : rows[0].cells.filter(full).length === 1 && (rows[0].cells.length === 1 || rows[1].cells.length > 1 || rows[0].cells[0].span === t.ncol))){
          const c = rows[0].cells.find(full) || rows[0].cells[0], s = stripNum(c.code); q = s.code; if (c.img) img.q = c.img; num = c.bu && c.bu.num || s.num || null; first = 1; }
        const ch = [], per = [];
        for (const r of rows.slice(first)){ const cs = order(r.cells); per.push(cs.length); // empty cells count too: the table's size stays
          for (const c of cs){ const s = stripMark(c.code); if (c.img) img['c' + ch.length] = c.img; ch.push(s.code); if (s.en) ar = false; else if (s.ar && ar == null) ar = true; if (c.bu && c.bu.alpha && ar == null) ar = !c.bu.en; } }
        if (ch.length || q){ const mx = Math.max(0, ...per); d = { kind: 'mcq', img, q, ch: ch.slice(0, 6), n: Math.max(2, Math.min(6, ch.length)), lay: mx >= 3 ? 'row' : mx === 2 ? 'grid' : 'col', rtl, ar: ar == null ? rtl : ar, num: num || undefined }; } }
      if (d){ const f = t.g.width / 468; d.wf = [4, 6, 8, 10, 12, 14, 14.75, 16.5].map(c => c / 16.5).reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a); } // its width
      // the letter circles drawn over the table go with it
      const tb = t.g, inT = s => { const cx = s.left + s.width/2, cy = s.top + s.height/2; return cx > tb.left && cx < tb.left + tb.width && cy > tb.top && cy < tb.top + tb.height; };
      for (const s of info.all) if (!ids.includes(s.id) && s.width < 24 && s.height < 24 && /choice circle|oval|ellipse|بيضاوي/i.test(s.name || '') && inT(s)) out.ids.push(s.id);
    } else if (items.length || loosePics.some(lp => lp.group)){
      for (const lp of loosePics){ const g = lp.g, small = g.width <= 24 && g.height <= 24 && Math.abs(g.width - g.height) < 6;
        if (small && !lp.group){ items.push(Object.assign({ el: lp.el, sub: 0, mark: '?', tiny: true }, g)); continue; } // Q or a drawn letter: told apart below
        let src = lp.src || (lp.top ? await shapePng(lp.s.id, g.width) : null);
        if (!src && lp.ids) for (const r of lp.ids){ const tg = target(r); if (!tg || !/\.(png|jpe?g|gif)$/i.test(tg)) continue; const by = await zipRef.bytes(tg); if (!by) continue;
          let bin = ''; for (let k = 0; k < by.length; k += 32768) bin += String.fromCharCode.apply(null, by.subarray(k, k + 32768));
          src = 'data:image/' + (/png$/i.test(tg) ? 'png' : /gif$/i.test(tg) ? 'gif' : 'jpeg') + ';base64,' + btoa(bin); break; }
        if (!src){ const f = [...lp.el.getElementsByTagNameNS('*','blip')].map(b => b.getAttribute('r:embed') || b.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')).filter(Boolean);
          for (const r of f){ const tg = target(r); if (!tg || !/\.(png|jpe?g|gif|emf|wmf)$/i.test(tg)) continue; if (/\.(emf|wmf)$/i.test(tg)) continue; const by = await zipRef.bytes(tg); if (!by) continue;
            let bin = ''; for (let k = 0; k < by.length; k += 32768) bin += String.fromCharCode.apply(null, by.subarray(k, k + 32768));
            src = 'data:image/' + (/png$/i.test(tg) ? 'png' : /gif$/i.test(tg) ? 'gif' : 'jpeg') + ';base64,' + btoa(bin); break; } }
        if (src) items.push(Object.assign({ el: lp.el, sub: 0, img: { src, w: g.width*4/3, h: g.height*4/3 } }, g)); }
      // «صح وخطأ» from loose boxes (Zaher 2026-12-15): two or more statements, each starting with the red Q (written, a bullet or a small
      // picture before it), and no choice letters anywhere → one statement per Q, not a choice table
      { const r0 = isAr(items.map(x => x.code || '').join(' ')), s0 = inRows(items, r0), isQc = x => x.code && /^\s*Q(\s|$)/.test(x.code);
        const qAt = (x, i) => isQc(x) || (x.tiny && s0[i+1] && s0[i+1].row === x.row && s0[i+1].code && !isQc(s0[i+1]));
        const letters = s0.some(x => x.mark && x.mark !== '?') || s0.some(x => x.code && (MARK.test(x.code) || CIRC.test(x.code) || (x.bu && x.bu.alpha)));
        if (!letters && s0.filter(qAt).length >= 2){ const tf = [], img = {}; let cur = -1, curEl = null, sawQ = false;
          s0.forEach((x, i) => { if (x.tiny){ if (qAt(x, i)){ tf.push(''); cur = tf.length - 1; curEl = null; sawQ = true; } return; }
            if (x.img){ if (cur < 0){ tf.push(''); cur = 0; } if (!img['t' + cur]) img['t' + cur] = x.img; return; }
            let c = x.code || ''; if (isQc(x)){ c = c.replace(/^\s*Q\s*/, ''); if (!(sawQ && curEl == null && cur >= 0 && !tf[cur])){ tf.push(''); cur = tf.length - 1; } sawQ = false; }
            else if (cur < 0){ tf.push(''); cur = 0; }
            else if (sawQ){ sawQ = false; }
            tf[cur] = tf[cur] ? tf[cur] + (x.el === curEl ? '\n' : ' ') + c : c; curEl = x.el; });
          const st = tf.map(t => t.trim()).slice(0, 20);
          if (st.length >= 2){ out.data = { kind: 'tf', img, mark: 'q', tf: st, tn: st.length, rtl: r0, ar: true }; return out; } } }
      // a Q written or drawn before the question is the red Q, not a choice letter
      const rtl = isAr(items.map(x => x.code || (x.mark !== '?' ? x.mark : '') || '').join(' ')); let seq = inRows(items, rtl), qMark = false;
      seq = seq.filter((x, i) => { if (x.code && /^\s*Q\s*$/.test(x.code) && i < 2){ qMark = true; return false; }
        if (x.tiny && x.row === seq[0].row && !seq.slice(0, i).some(y => y.mark) && seq.slice(i + 1).some(y => y.row === x.row && y.code)){ qMark = true; return false; } return true; });
      seq.forEach(x => { if (x.code && /^\s*Q\s+/.test(x.code) && x.row === seq[0].row){ x.code = x.code.replace(/^\s*Q\s+/, ''); qMark = true; } });
      const ch = []; let q = [], num = null, ar = null, open = null, qImg = null, marks = seq.some(x => x.mark) || seq.some(x => x.code && (MARK.test(x.code) || CIRC.test(x.code) || (x.bu && x.bu.alpha)));
      for (const x of seq){
        if (x.mark){ open = { code: '', row: x.row, el: null }; ch.push(open); if (ar == null && x.mark !== '?') ar = isAr(x.mark); continue; }
        if (x.img){ if (open && !open.code && !open.img){ open.img = x.img; open.el = x.el; continue; }
          if (!ch.length && !qImg){ qImg = x.img; continue; } // before the first choice: the question's picture
          open = { code: '', img: x.img, row: x.row, el: x.el }; ch.push(open); continue; }
        let c = x.code, start = false; const sm = stripMark(c);
        if (sm.code !== c || (x.bu && x.bu.alpha)){ start = true; c = sm.code; if (sm.en || (x.bu && x.bu.alpha && x.bu.en)) ar = false; else if (ar == null) ar = true; }
        if (start){ open = { code: c, row: x.row, el: x.el }; ch.push(open); continue; }
        if (open && !open.code){ open.code = c; open.el = x.el; continue; }
        if (!ch.length && (!q.length || marks || x.el === seq[0].el)){ if (!q.length){ const s = stripNum(c); c = s.code; num = x.bu && x.bu.num || s.num || null; } q.push(c); continue; }
        if (!marks && (!open || x.el !== open.el || x.pic)){ open = { code: c, row: x.row, el: x.el }; ch.push(open); continue; }
        if (open) open.code += (x.el === open.el ? '\n' : ' ') + c; else q.push(c); }
      // one text box: the question, then one choice per line with no letters (Zaher 2026-12-15) → the lines after the question
      // (after its last line ending with : or ؟) are the choices, one per row
      if (!marks && !ch.length && q.length >= 3){ const endQ = c => /[:：؟?]\s*\}*\s*$/.test(c); let k = -1;
        for (let i = 0; i < q.length - 2; i++) if (endQ(q[i])) k = i;
        const rest = q.slice(k + 1); if (k >= 0 && rest.length >= 2 && rest.length <= 6 && rest.every(c => c.trim())){ q = q.slice(0, k + 1); rest.forEach(c => ch.push({ code: c, row: 0, el: seq[0].el })); } }
      if (ch.length || q.length){ const per = {}; ch.forEach(c => per[c.row] = (per[c.row] || 0) + 1); const mx = Math.max(0, ...Object.values(per));
        const sameBox = ch.length > 1 && ch.every(c => c.el && c.el === ch[0].el);
        const img = {}; if (qImg) img.q = qImg; ch.slice(0, 6).forEach((c, i) => { if (c.img) img['c' + i] = c.img; });
        d = { kind: 'mcq', img, ...(qMark ? { mark: 'q' } : {}), q: q.join('\n'), ch: ch.map(c => c.code).slice(0, 6), n: Math.max(2, Math.min(6, ch.length)), lay: sameBox ? 'col' : mx >= 3 ? 'row' : mx === 2 ? 'grid' : 'col', rtl, ar: ar == null ? rtl : ar, num: num || undefined }; } }
    out.data = d; return out; }
  window.__tblFromSel = async () => {
    if (!isPPT || !hasPPT()) return $('ocrFile').click();
    tnote('⏳ …'); let r = null; try { r = await readSelTable(); } catch(e){ r = null; }
    if (r && r.data){ const cur = window.__tbl.data(), d = r.data; if (d.num === undefined) delete d.num;
      window.__tbl.open(Object.assign(cur, d)); replaceAll(r.ids, r.box, r.slide);
      return tnote(d.kind === 'tf' ? '✓ قُرئت ' + d.tn + ' عبارات. راجعها ثم اضغط «تعديل».' : '✓ قُرئ السؤال و' + d.ch.length + ' خيارات. راجعها ثم اضغط «تعديل».'); }
    if (r && r.pics) return window.__aeqPickImage(); // a picture of a table: the AI reads it
    flash('📌 حدّد الجدول، أو السؤال وخياراته، أو صورة الجدول، ثم اضغط ⤓.', false); };
  // after the AI read a selected picture of a table: «تعديل» puts the new table in its place
  window.__tblReadFrom = async () => { const r = window.__tblPick; window.__tblPick = null; if (!r || !r.items || !r.items.length || !isPPT) return;
    const now = await readSelection(); replaceAll(r.items.map(x => x.id), { left: r.L, top: r.T, width: r.R - r.L }, now.slide); };
  // a PowerPoint table selected while the panel is open is read at once (as ⤓), unless the panel holds work of its own
  let autoSnap = null, autoId = null;
  const tblClean = () => { const d = JSON.stringify(window.__tbl.data()); if (d === autoSnap) return true; const x = window.__tbl.data();
    return !(x.q || '').trim() && !x.ch.some(c => c.trim()) && !x.tf.some(c => c.trim()) && !Object.keys(x.img || {}).length; };
  window.__tblAuto = async id => { if (!window.__tbl || !window.__tbl.on || id === autoId || !tblClean()) return; autoId = id;
    await window.__tblFromSel(); autoSnap = JSON.stringify(window.__tbl.data()); };
  window.__tblLink = () => editTarget && editTarget.tbl ? editTarget : null;
  window.__tblRelink = t => { editTarget = t; $('insertDoc').classList.add('replacing'); $('insertDoc').dataset.tip = 'تعديل'; };
  // 🖼 the picture selected on the slide, as it looks there (crop included), at its size on the slide
  window.__tblSlidePic = async () => { if (!isPPT || !Office.context.requirements.isSetSupported('PowerPointApi','1.10')) return null;
    return PowerPoint.run(async ctx => { const sel = ctx.presentation.getSelectedShapes(); sel.load('items/id,items/type,items/width,items/height'); await ctx.sync();
      const x = sel.items[0]; if (!x) return null; const r = x.getImageAsBase64({ format: 'Png', width: Math.round(x.width*4) }); await ctx.sync();
      return r.value ? { src: 'data:image/png;base64,' + r.value, w: x.width*4/3, h: x.height*4/3 } : null; }); };
  async function shapePng(id, w){ if (!Office.context.requirements.isSetSupported('PowerPointApi','1.10')) return null;
    try { return await PowerPoint.run(async ctx => { const sl = ctx.presentation.getSelectedSlides(); sl.load('items/id'); await ctx.sync();
      const r = sl.items[0].shapes.getItem(id).getImageAsBase64({ format: 'Png', width: Math.round(w*4) }); await ctx.sync(); return r.value ? 'data:image/png;base64,' + r.value : null; }); } catch(e){ return null; } }
  window.__tblClosed = () => { if (editTarget && editTarget.tbl){ editTarget = null; showMode(); } };
  // a new table with a picture (or a group: one picture) selected on the slide goes beside it (SG 4.4 p. 73–76): it fills the wider side
  // between the booklet's margins and the picture, 127089 EMU away and level with its top; under 30% of the content width → under the picture.
  // The picture itself never moves. Only on the 540 pt booklet slide, and never when the table already holds a picture (🖼 took the selected one).
  async function besidePic(){
    const t = window.__tbl.data(), M = 36, CW = 468, GAP = 127089/12700, G2 = 85040/12700; if (Object.keys(t.img || {}).length) return null;
    const p = await readSelection(); if (!p.id || !/^(image|group|picture)$/i.test(p.type) || isOldEq(p) || p.width < 30 || p.height < 30) return null;
    if ((await readTags([p.id]))[0]) return null; // an equation or a table of this tool
    if (Office.context.requirements.isSetSupported('PowerPointApi','1.10')){ try { const w = await PowerPoint.run(async ctx => { const ps = ctx.presentation.pageSetup; ps.load('slideWidth'); await ctx.sync(); return ps.slideWidth; }); if (Math.abs(w - SLIDE_W) > 2) return null; } catch(e){} }
    const R = M + CW, l = Math.min(CW, p.left - GAP - M), r = Math.min(CW, R - (p.left + p.width) - GAP), free = Math.max(l, r), own = +t.wf > .2 && +t.wf <= 1 ? +t.wf : 1;
    if (free < CW * .3) return { wf: own, back: t.wf, right: R, top: p.top + p.height + G2 };
    return { wf: Math.min(own, free / CW), back: t.wf, right: r >= l ? R : p.left - GAP, top: p.top }; }
  $('insertDoc').addEventListener('click', () => { doInsert(); });
  async function doInsert(){
    const at = window.__tbl && window.__tbl.on && isPPT && hasPPT() && !editTarget ? await besidePic().catch(() => null) : null;
    if (at) window.__tbl.width(at.wf);
    const tbl = window.__tbl && window.__tbl.on ? await window.__tbl.build() : null; // جدول اختيارات: the whole table as one picture
    const blob = tbl ? tbl.blob : await (curBlobPromise || Promise.resolve(st.lastPng));
    const b64 = await new Promise(res => { const fr=new FileReader(); fr.onload=()=>res(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
    let place = null, wasEdit = false;
    if (isPPT && editTarget){ const t = editTarget; editTarget = null; showMode(); wasEdit = true;
      const now = await readSelection();
      place = (!now.slide || !t.slide || now.slide === t.slide) ? await placeOf(t.id) : null;
      if (place && t.box && typeof place.left === 'number'){ Object.assign(place, t.box); place.extra = t.extra; } // the new one takes the place of all of them
      if (!place) place = { info: 'لم أجد المعادلة الأصلية.' }; }
    else if (isPPT && hasPPT()){ // in the middle of the slide; whatever is selected stays untouched — except an old MathType object, which is replaced in its place
      const now = await readSelection();
      if (now.id && isOldEq(now) && !(await readTags([now.id]))[0]){
        place = { id: now.id, left: now.left, top: now.top, width: now.width, height: now.height, name: now.name, old: true };
        try { await PowerPoint.run(async ctx => { if (ctx.presentation.setSelectedShapes) ctx.presentation.setSelectedShapes([]); await ctx.sync(); }); } catch(e){} lastPic = null; }
      else {
      place = { center: true, refId: now.id || null };
      if (now.id){ try { await PowerPoint.run(async ctx => { if (ctx.presentation.setSelectedShapes) ctx.presentation.setSelectedShapes([]); await ctx.sync(); }); } catch(e){} } } }
    if (tbl && place){ place.text = false; place.old = false; } // the old table / boxes: the new picture takes their right edge and top
    if (tbl){ const meta = encodeURIComponent(JSON.stringify({ v:1, tbl: window.__tbl.tagData() })), keepM = matchedPt; matchedPt = false; // drawn for the 540 pt booklet slide
      const ins = (d, t, fb) => { insSize = { w: tbl.W, h: tbl.H }; insAt = at; return officeInsert(d, t, place, fb, meta); };
      const png = () => ins(b64, Office.CoercionType.Image, null);
      const ok = svgOn && tbl.svg && Office.CoercionType.XmlSvg ? await ins(tbl.svg, Office.CoercionType.XmlSvg, png) : await png();
      matchedPt = keepM; if (at) window.__tbl.width(at.back); if (ok) window.__tbl.next(); return ok; }
    pushHistory(src.value);
    const meta = eqMeta(src.value);
    const png = () => officeInsert(b64, Office.CoercionType.Image, place, null, meta);
    const ok = svgOn && Office.CoercionType.XmlSvg ? await officeInsert(makeSVG(src.value), Office.CoercionType.XmlSvg, place, png, meta) : await png();
    if (wasEdit && st.pt !== 12) setSize(12, false); // after an edit the size goes back to the default 12 (Zaher 2026-12-15)
    return ok;
  }
});
"""
rep("window.__aeq = { render, parse, st, makeSVG, canvas };", "window.__aeq = { render, parse, st, makeSVG, canvas };\n"+glue)
title=re.search(r'<title>.*?</title>',page).group(0)
body=page.replace(title,'',1)
doc=f'''<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
{title}
<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>
<style>:root{{color-scheme:light}}body{{margin:0;font-size:14px}}img{{max-width:100%}}[hidden]{{display:none!important}}.grid>section:last-child{{order:-1}}.sheetbox{{min-height:70px}}#sheet #out{{max-height:96px}}#insertDoc{{margin-inline-start:auto}}.repbtn[aria-pressed=\"true\"]{{background:#e8590c!important;border-color:#ff7a2f!important;color:#fff!important}}.gearbtn{{border:0;background:none;color:#9aa3af;cursor:pointer;padding:2px;display:inline-grid;place-items:center}}.gearbtn:hover{{color:#5d6878}}.gearpop{{position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:#191c24;border:1px solid #2e3442;border-radius:10px;box-shadow:0 8px 24px rgb(0 0 0 / .16);padding:8px;z-index:20;white-space:nowrap}}.swlabel{{font:600 12px -apple-system,'Segoe UI',sans-serif}}#insertDoc.replacing{{box-shadow:0 0 0 3px #e8590c}}.grid>section{{order:0!important}}.topfix{{order:-2;position:sticky;top:0;z-index:6;display:grid;gap:8px;background:var(--bg);padding-top:6px;margin-top:-6px;padding-bottom:8px;box-shadow:0 6px 8px -8px rgb(0 0 0 / .25)}}.topfix textarea{{min-height:76px;max-height:30vh}}.topfix .panel{{padding:7px 8px;gap:5px}}.topfix .wtop label.label{{display:none}}.topfix .wtop .symhead{{justify-content:flex-start}}.topfix .iconbar{{display:flex;flex-wrap:wrap;gap:4px}}.topfix #err:empty{{display:none}}.ib.updbtn{{position:relative;color:#e8590c;border-color:#e8590c;margin-inline-start:auto;margin-inline-end:-12px}}.updbtn .dot{{position:absolute;top:-3px;inset-inline-end:-3px;width:8px;height:8px;border-radius:50%;background:#e8590c;animation:updp 1.6s ease-in-out infinite}}@keyframes updp{{50%{{transform:scale(1.5);opacity:.5}}}}#size.matched{{border-color:#2072e0!important;box-shadow:0 0 0 2px rgb(32 114 224 / .25)}}.fmtbtn{{height:32px;min-width:46px;padding:0 8px;border:1.5px solid #c3cad4;border-radius:8px;background:#f1f3f6;color:#4a5566;font:700 12px -apple-system,'Segoe UI',sans-serif;letter-spacing:.04em;cursor:pointer}}.fmtbtn[aria-pressed=\"true\"]{{border-color:#7c3aed;background:#f3edff;color:#6d28d9}}.swbtn{{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 8px;border:1.5px solid #3a4152;border-radius:999px;background:#20242e;color:#9aa2b1;cursor:pointer}}.swbtn .sw-track{{position:relative;width:30px;height:17px;border-radius:999px;background:#3a4152;transition:background .15s}}.swbtn .sw-knob{{position:absolute;top:2px;right:2px;width:13px;height:13px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgb(0 0 0 / .3);transition:right .15s}}.swbtn[aria-pressed=\"true\"]{{border-color:#ff7a2f;background:#3a2014;color:#ffb27a}}.swbtn[aria-pressed=\"true\"] .sw-track{{background:#e8590c}}.swbtn[aria-pressed=\"true\"] .sw-knob{{right:15px}}#insertDoc{{order:99}}#insertDoc:first-child{{margin-inline-start:auto}}.howbg{{position:fixed;inset:0;background:rgb(0 0 0 / .25);display:grid;place-items:center;z-index:50}}.howbox{{position:relative;display:grid;gap:8px;background:var(--panel,#fff);border:1px solid var(--line,#d5dae1);border-radius:12px;padding:16px 16px 14px;box-shadow:0 10px 30px rgb(0 0 0 / .2);min-width:220px;font:12px -apple-system,'Segoe UI',sans-serif}}.howbox b{{font-size:12px;padding-inline-end:22px}}.howx{{position:absolute;top:8px;left:8px;border:0;background:none;color:#8a93a1;cursor:pointer;font-size:13px}}.mkbox{{width:min(560px,94vw);max-height:86vh;overflow:auto}}.mklist{{display:grid;gap:6px}}.mkrow{{display:grid;grid-template-columns:auto auto 1fr 74px 58px;gap:5px;align-items:start}}.mkrow.done{{opacity:.45}}.mkname{{height:30px;padding:0 8px;border:1px solid var(--line,#d5dae1);border-radius:7px;background:var(--code,#f3f5f8);font:12px -apple-system,'Segoe UI',sans-serif;cursor:pointer;white-space:nowrap}}.mkrow textarea,.mkrow input,.mkpaste textarea{{border:1px solid var(--line,#d5dae1);border-radius:7px;padding:5px 7px;font:12px var(--f-body,inherit);min-height:30px;box-sizing:border-box;width:100%;resize:vertical}}.mkpaste textarea{{min-height:70px;margin:6px 0}}.mkpaste summary{{cursor:pointer;font-size:12px;color:#5d6878}}.mkno{{display:inline-grid;place-items:center;min-width:22px;height:22px;margin-top:4px;border-radius:50%;background:#e00000;color:#fff;font:700 11px -apple-system,'Segoe UI',sans-serif}}.mknote{{grid-column:3/-1;font-size:12px;color:#b45309;margin-top:-2px}}.mkrow.held .mkcode{{border-color:#e8590c}}.mkforce{{margin-inline-start:6px;border:1px solid #e8590c;border-radius:6px;background:none;color:#b45309;font:600 12px -apple-system,'Segoe UI',sans-serif;padding:1px 6px;cursor:pointer}}.mkskip{{margin:0;font-size:12px;color:#b45309}}.mkfoot{{display:flex;align-items:center;gap:8px}}.mkfoot .mkmsg{{flex:1;font-size:12px;color:#5d6878}}</style>
</head><body>
{body}
</body></html>'''
open(f'{OUT}/app.html','w').write(doc)
loader = """<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Cache-Control" content="no-cache"><title>UULA Arabic Math</title>
<script src="https://appsforoffice.microsoft.com/lib/1/hosted/office.js"></script>
<style>body{margin:0;font:14px -apple-system,'Segoe UI',sans-serif;color:#5d6878;display:grid;place-items:center;height:100vh}</style>
</head><body>…
<script>
// always open the newest version of the tool (no waiting for cached copies after an update)
(function(){ var go=function(){ location.replace('app.html?v='+Date.now()); };
  try { if (window.Office && Office.onReady) Office.onReady(go); else go(); } catch(e){ go(); }
  setTimeout(go, 3000); })();
</script></body></html>"""
open(f'{OUT}/taskpane.html','w').write(loader)
# icons: Arabic radical with س (drawn by mkicon.js at each size)
for n in (16,32,64,80): shutil.copy(f'{S}/new-{n}.png', f'{OUT}/icon-{n}.png')
manifest='''<?xml version="1.0" encoding="UTF-8"?>
<OfficeApp xmlns="http://schemas.microsoft.com/office/appforoffice/1.1" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:type="TaskPaneApp">
  <Id>18afd6c8-b377-4c67-99d6-d9ba0b2f6493</Id>
  <Version>1.1.0.0</Version>
  <ProviderName>UULA</ProviderName>
  <DefaultLocale>ar-SA</DefaultLocale>
  <DisplayName DefaultValue="UULA Arabic Math"/>
  <Description DefaultValue="كتابة المعادلات العربية من اليمين لليسار وإدراجها في الشريحة أو المستند."/>
  <IconUrl DefaultValue="https://YOUR-SITE/arabic-equation-editor/icon-32.png"/>
  <HighResolutionIconUrl DefaultValue="https://YOUR-SITE/arabic-equation-editor/icon-64.png"/>
  <SupportUrl DefaultValue="https://YOUR-SITE/arabic-equation-editor/taskpane.html"/>
  <AppDomains>
    <AppDomain>https://YOUR-SITE</AppDomain>
  </AppDomains>
  <Hosts>
    <Host Name="Presentation"/>
    <Host Name="Document"/>
  </Hosts>
  <DefaultSettings>
    <SourceLocation DefaultValue="https://YOUR-SITE/arabic-equation-editor/taskpane.html"/>
  </DefaultSettings>
  <Permissions>ReadWriteDocument</Permissions>
</OfficeApp>
'''
open(f'{OUT}/manifest.xml','w').write(manifest)
readme=open(f'{S}/addin_readme.md').read(); open(f'{OUT}/README.md','w').write(readme)
print('built', os.listdir(OUT), os.path.getsize(f'{OUT}/app.html'))
