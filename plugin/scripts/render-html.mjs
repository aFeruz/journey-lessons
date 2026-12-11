#!/usr/bin/env node
// Turns a lesson pack into ONE self-contained HTML page (inline CSS/JS, no network).
// CLI: node render-html.mjs <pack.journey.json> [out.html]
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parsePack } from './lib/lesson-pack.mjs'

const LIB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lib')

/** Read a lib file as a plain script (drop ES module `export` keywords). */
function inlineSource(name) {
  return fs.readFileSync(path.join(LIB, name), 'utf8').replace(/^export\s+/gm, '')
}

const LS_RE = new RegExp(String.fromCharCode(0x2028), "g")
const PS_RE = new RegExp(String.fromCharCode(0x2029), "g")

/** JSON that is safe inside <script>: no "</script>", no HTML comments. */
export function jsonForScript(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(LS_RE, "\\u" + "2028")
    .replace(PS_RE, "\\u" + "2029")
}

const escAttr = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/**
 * @param {import('./lib/lesson-pack.d.mts').LessonPack} pack a VALID pack
 * @returns {string}
 */
export function renderHtml(pack) {
  const title = `${pack.task.title} — ${pack.project.name}`
  return `<!doctype html>
<html lang="${escAttr(pack.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:">
<meta name="generator" content="journey-lessons">
<title>${escAttr(title)}</title>
<style>${CSS}</style>
</head>
<body>
<div id="app"><noscript>JavaScript is needed to show this lesson.</noscript></div>
<script id="pack" type="application/json">${jsonForScript(pack)}</script>
<script>
${inlineSource('md.mjs')}
${inlineSource('i18n.mjs')}
${fs.readFileSync(path.join(LIB, 'viewer.js'), 'utf8')}
</script>
</body>
</html>
`
}

const CSS = `
:root{--bg:#0d1117;--panel:#161b22;--panel2:#1c2129;--line:#30363d;--fg:#e6edf3;--muted:#8b949e;--accent:#2f81f7;
--ok:#3fb950;--red:#f85149;--yellow:#d29922;--purple:#a371f7;--orange:#db6d28;--cyan:#39c5cf}
@media (prefers-color-scheme: light){:root{--bg:#ffffff;--panel:#f6f8fa;--panel2:#eef1f4;--line:#d0d7de;--fg:#1f2328;--muted:#59636e;
--accent:#0969da;--ok:#1a7f37;--red:#cf222e;--yellow:#9a6700;--purple:#8250df;--orange:#bc4c00;--cyan:#1b7c83}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.6 "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
#app{max-width:880px;margin:0 auto;padding:16px 16px 48px}
header .path{color:var(--muted);font-size:12px}
h1{font-size:20px;margin:4px 0 8px}
h2{font-size:17px;margin:20px 0 8px}
h3{font-size:15px;margin:6px 0}
h4,h5,h6{font-size:14px;margin:12px 0 4px}
a{color:var(--accent)}
.muted{color:var(--muted)}
.label{color:var(--muted);font-size:11px;letter-spacing:.08em;text-transform:uppercase;margin-right:6px}
.stack{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.chip{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:0 8px;font-size:11px;color:var(--muted);white-space:nowrap}
.chip.kind{color:var(--cyan);border-color:var(--cyan)}
.chip.cat-WHY{color:var(--accent);border-color:var(--accent)}
.chip.cat-PROBLEM{color:var(--red);border-color:var(--red)}
.chip.cat-VERIFY{color:var(--ok);border-color:var(--ok)}
.chip.cat-WHAT_IF{color:var(--orange);border-color:var(--orange)}
.chip.cat-CONCEPT{color:var(--purple);border-color:var(--purple)}
.progress{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:12px;margin:8px 0 4px}
.bar{flex:1;max-width:260px;height:6px;background:var(--panel2);border-radius:3px;overflow:hidden}
.bar span{display:block;height:100%;background:var(--ok)}
.tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);margin:14px 0 12px;overflow-x:auto}
.tabs button{background:none;border:0;border-bottom:2px solid transparent;color:var(--muted);padding:8px 12px;font:inherit;cursor:pointer;min-height:40px}
.tabs button[aria-selected=true]{color:var(--fg);border-bottom-color:var(--orange)}
button{font:inherit;color:var(--fg);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 12px;cursor:pointer;min-height:36px}
button:hover:not(:disabled){border-color:var(--accent)}
button:disabled{cursor:default}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff}
button.ghost{background:none;color:var(--muted)}
button[aria-pressed=true]{border-color:var(--orange);color:var(--orange)}
.filter{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
.topic-head{border-bottom:1px solid var(--line);padding-bottom:4px}
.item,.topic{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px;margin:12px 0}
.item-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.item-head h3{flex-basis:100%;margin:4px 0 0}
.mark{font-weight:700}.mark.ok{color:var(--ok)}.mark.bad{color:var(--red)}
.question{margin-top:10px;font-weight:600}
.question-local{color:var(--muted);margin-top:4px}
.options{display:grid;gap:8px;margin:12px 0}
.option{display:flex;gap:10px;align-items:flex-start;text-align:left;width:100%;padding:10px 12px}
.option .letter{color:var(--muted);font-weight:700}
.option.ok{border-color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,transparent)}
.option.bad{border-color:var(--red);background:color-mix(in srgb,var(--red) 12%,transparent)}
.result{margin:10px 0;font-weight:600}.result.ok{color:var(--ok)}.result.bad{color:var(--red)}
.explanation,.step-answer{border-left:2px solid var(--yellow);padding-left:12px;margin:8px 0}
.hint{color:var(--muted);font-size:12px}
ol.order{list-style:decimal;padding-left:28px}
ol.order li{border:1px solid var(--line);border-radius:6px;padding:6px 8px;margin:6px 0;display:flex;justify-content:space-between;gap:8px;align-items:center}
ol.order li.ok{border-color:var(--ok)}ol.order li.bad{border-color:var(--red)}
.moves{display:flex;gap:4px}.moves button{min-height:32px;padding:2px 10px}
.context{background:var(--panel2);border-radius:6px;padding:4px 12px;margin-top:10px}
.step{border-top:1px dashed var(--line);margin-top:12px;padding-top:8px}
.step-title{font-weight:600}
textarea{width:100%;min-height:64px;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:6px;padding:8px;font:inherit;margin:6px 0}
.rate{display:flex;gap:8px;margin-top:12px}
.takeaways{margin-top:12px}
.timeline{list-style:none;padding:0}
.tl{border-left:3px solid var(--line);padding:4px 0 4px 14px;margin:14px 0}
.tl-DECISION{border-color:var(--accent)}.tl-PROBLEM{border-color:var(--red)}.tl-VERIFY{border-color:var(--ok)}.tl-STEP{border-color:var(--muted)}
.fact{margin:4px 0}.fact p{display:inline;margin:0}
.evidence{font-size:12px;color:var(--muted);margin-top:6px}
.related{margin-top:8px}
.sources{margin-top:8px;font-size:13px}.sources ul{margin:4px 0;padding-left:20px}
blockquote{border-left:3px solid var(--line);margin:8px 0;padding:2px 12px;color:var(--muted)}
code{background:var(--panel2);border-radius:4px;padding:1px 4px;font-size:13px}
pre{position:relative;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:12px;overflow-x:auto}
pre code{background:none;padding:0}
.code-lang{position:absolute;top:4px;right:8px;font-size:10px;color:var(--muted)}
.table{overflow-x:auto}
table{border-collapse:collapse;margin:8px 0;font-size:13px}
th,td{border:1px solid var(--line);padding:4px 8px;text-align:left;vertical-align:top}
th{background:var(--panel2)}
footer{color:var(--muted);font-size:11px;margin-top:32px;border-top:1px solid var(--line);padding-top:8px}
pre.lines .ln{display:block}pre.lines .ln i{display:inline-block;width:2.2em;margin-right:10px;text-align:right;color:var(--muted);font-style:normal;user-select:none}
pre.lines .ln.hit{background:color-mix(in srgb,var(--red) 18%,transparent)}
.star{margin:8px 0}.star p{margin:2px 0 0}
details{margin:8px 0}summary{cursor:pointer;color:var(--accent)}
@media print{.tabs,.filter,.moves,textarea,.rate{display:none}}
`

function main(argv) {
  const [input, out] = argv
  if (!input) {
    console.error('usage: node render-html.mjs <pack.journey.json> [out.html]')
    return 2
  }
  const r = parsePack(fs.readFileSync(input, 'utf8'))
  if (!r.ok) {
    console.error('invalid lesson pack:\n- ' + r.errors.join('\n- '))
    return 1
  }
  const target = out ?? input.replace(/(\.journey)?\.json$/i, '') + '.html'
  fs.writeFileSync(target, renderHtml(r.pack))
  console.log(target)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2))
}
