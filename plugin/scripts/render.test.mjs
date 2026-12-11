import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { escapeHtml, renderMarkdown } from './lib/md.mjs'
import { STRINGS } from './lib/i18n.mjs'
import { jsonForScript, renderHtml } from './render-html.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const example = () => JSON.parse(fs.readFileSync(path.join(HERE, '..', 'skills', 'lesson', 'examples', 'example.journey.json'), 'utf8'))

test('markdown escapes HTML everywhere', () => {
  const html = renderMarkdown('<script>alert(1)</script>\n\n**<b>x</b>** `<i>` [a](javascript:alert(1))\n\n| <h1> | b |\n|---|---|\n| <img src=x> | 2 |')
  assert.ok(!/<script>|<b>|<i>|<h1>|<img/.test(html), html)
  assert.ok(!html.includes('href="javascript'), html)
})

test('markdown renders tables, code, lists, headings and links', () => {
  const html = renderMarkdown('## Title\n\n- one\n- two\n\n1. a\n2. b\n\n| A | B |\n|---|---|\n| `x|y` | 2 |\n\n```java\nint a = 1 < 2;\n```\n\nSee [docs](https://example.com/a?b=1&c=2).')
  assert.match(html, /<h4>Title<\/h4>/)
  assert.match(html, /<ul><li>one<\/li><li>two<\/li><\/ul>/)
  assert.match(html, /<ol><li>a<\/li><li>b<\/li><\/ol>/)
  assert.match(html, /<td><code>x\|y<\/code><\/td>/)
  assert.match(html, /<pre class="lang-java">.*int a = 1 &lt; 2;/s)
  assert.match(html, /<a href="https:\/\/example.com\/a\?b=1&amp;c=2" target="_blank" rel="noopener noreferrer">docs<\/a>/)
  assert.equal(escapeHtml(`<a href="x">'`), '&lt;a href=&quot;x&quot;&gt;&#39;')
})

test('pack JSON cannot break out of its script tag', () => {
  const s = jsonForScript({ a: '</script><script>alert(1)</script>', b: '<!--', c: 'a b' })
  assert.ok(!s.includes('</script') && !s.includes('<!--'))
  assert.deepEqual(JSON.parse(s), { a: '</script><script>alert(1)</script>', b: '<!--', c: 'a b' })
})

test('the HTML page is self-contained and carries the pack', () => {
  const p = example()
  p.task.title = 'Evil </script><script>alert(1)</script>'
  const html = renderHtml(p)
  assert.equal((html.match(/<\/script>/g) || []).length, 2) // the two real script tags only
  assert.ok(html.includes(`content="default-src 'none'`))
  assert.ok(!/\bsrc=["']https?:/.test(html), 'no external resources')
  assert.ok(html.includes('orders-api-20261211-pagination'))
  assert.ok(html.includes('<title>Evil &lt;/script&gt;'))
  assert.ok(!/^export /m.test(html.split('<script>')[1]), 'module exports are stripped')
})

test('every language has the same UI keys', () => {
  const keys = (o, prefix = '') => Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`]).sort()
  assert.deepEqual(keys(STRINGS.ru), keys(STRINGS.uz))
  assert.deepEqual(keys(STRINGS.en), keys(STRINGS.uz))
})

test('the HTML page gets an interview tab only when the pack has a story', () => {
  const html = renderHtml(example())
  assert.ok(html.includes('interviewTab'), 'viewer code')
  assert.ok(html.includes('3 queries instead of 21'), 'the story travels in the pack JSON')
  for (const lang of ['uz', 'ru', 'en']) {
    assert.ok(STRINGS[lang].tabs.interview && STRINGS[lang].star.result && STRINGS[lang].followUps, lang)
  }
})

test('the HTML page can show a BUG item in every language', () => {
  const html = renderHtml(example())
  assert.ok(html.includes('bugBody') && html.includes('pre.lines'))
  for (const lang of ['uz', 'ru', 'en']) {
    const T = STRINGS[lang]
    assert.ok(T.kind.BUG && T.bugAsk && T.bugIs && T.fixed && T.found && T.notFound && T.hint, lang)
  }
})
