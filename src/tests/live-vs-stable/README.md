# The tool with raqeem-core against the stable tool

Playwright scripts that run two builds side by side and compare them: `stable.html` (the published tool before
the link, e.g. `git show stable-pre-core:app.html > stable.html`) and `exp.html` (`build/next/app.html` of this
branch). Run them from a folder that holds both files; `CHROME=/path/to/chrome` if Playwright has no browser of its own.

| script | compares |
|---|---|
| `cmp.py <sources.json>` | the drawing (canvas) and the tree (with o0/o1) of every source; time |
| `hits.py <sources.json>` | the click map of the visual editor (`st.hits`: boxes and offsets) |
| `vis.py stable exp` | 18 visual-editor scenarios (typing, `/`, tools and their menus, arrows, Backspace, matrices, systems, tables, Venn, graph, number line, digit grid, error, clicks) |
| `pp.py <sources.json>` | the Office layer with a mock `office.js` (`mockoffice.js`): insert (size and bytes), `makeSVG`, PowerPoint equations (OMML) → code → insert |
| `perf.py <sources.json>` | parse time of all sources and of long or deep inputs |

`<sources.json>` is a JSON array of Raqeem sources. The 108 reference examples:
`node -e "process.stdout.write(require('zlib').gunzipSync(require('fs').readFileSync('raqeem-core/test/fixtures/reference-sources.json.gz')))"`
(a plain array of strings). The private book corpus is never committed here.
