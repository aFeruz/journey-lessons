// Small, safe Markdown → HTML renderer for lesson pages (no dependencies).
// Supports: headings, paragraphs, **bold**, *italic*, `code`, fenced code, lists, tables,
// blockquotes and http(s) links. All text is HTML-escaped first, so pack content can never inject markup.
// This file is also inlined into the generated HTML page: keep it plain, self-contained JavaScript.

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function inline(text) {
  // Split out inline code first so its content is not formatted.
  const parts = String(text).split(/(`[^`\n]+`)/)
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return '<code>' + escapeHtml(part.slice(1, -1)) + '</code>'
      let s = escapeHtml(part)
      s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) =>
        '<a href="' + url.replace(/"/g, '%22') + '" target="_blank" rel="noopener noreferrer">' + label + '</a>')
      s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
      return s
    })
    .join('')
}

function splitRow(line) {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|')) s = s.slice(0, -1)
  const cells = []
  let cur = ''
  let inCode = false
  for (const ch of s) {
    if (ch === '`') inCode = !inCode
    if (ch === '|' && !inCode) {
      cells.push(cur.trim())
      cur = ''
    } else cur += ch
  }
  cells.push(cur.trim())
  return cells
}

const isTableSep = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line)

export function renderMarkdown(md) {
  const lines = String(md ?? '').replace(/\r\n?/g, '\n').split('\n')
  const out = []
  let i = 0
  let para = []
  const flush = () => {
    if (para.length) out.push('<p>' + para.map(inline).join('<br>') + '</p>')
    para = []
  }
  while (i < lines.length) {
    const line = lines[i]
    const fence = line.match(/^\s*```\s*([\w+#.-]*)\s*$/)
    if (fence) {
      flush()
      const lang = fence[1] || ''
      const body = []
      i++
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) body.push(lines[i++])
      i++
      const cls = lang ? ' class="lang-' + escapeHtml(lang) + '"' : ''
      const label = lang ? '<span class="code-lang">' + escapeHtml(lang) + '</span>' : ''
      out.push('<pre' + cls + '>' + label + '<code>' + escapeHtml(body.join('\n')) + '</code></pre>')
      continue
    }
    if (/^\s*$/.test(line)) {
      flush()
      i++
      continue
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/)
    if (h) {
      flush()
      const level = Math.min(h[1].length + 2, 6)
      out.push('<h' + level + '>' + inline(h[2]) + '</h' + level + '>')
      i++
      continue
    }
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      flush()
      const head = splitRow(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].includes('|') && !/^\s*$/.test(lines[i])) rows.push(splitRow(lines[i++]))
      out.push(
        '<div class="table"><table><thead><tr>' + head.map((c) => '<th>' + inline(c) + '</th>').join('') + '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + head.map((_c, k) => '<td>' + inline(r[k] ?? '') + '</td>').join('') + '</tr>').join('') +
          '</tbody></table></div>',
      )
      continue
    }
    if (/^\s*>\s?/.test(line)) {
      flush()
      const body = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) body.push(lines[i++].replace(/^\s*>\s?/, ''))
      out.push('<blockquote>' + renderMarkdown(body.join('\n')) + '</blockquote>')
      continue
    }
    const ul = /^\s*[-*]\s+/
    const ol = /^\s*\d+[.)]\s+/
    if (ul.test(line) || ol.test(line)) {
      flush()
      const ordered = ol.test(line)
      const re = ordered ? ol : ul
      const items = []
      while (i < lines.length && (re.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (re.test(lines[i])) items.push(lines[i].replace(re, ''))
        else items[items.length - 1] += ' ' + lines[i].trim()
        i++
      }
      const tag = ordered ? 'ol' : 'ul'
      out.push('<' + tag + '>' + items.map((it) => '<li>' + inline(it) + '</li>').join('') + '</' + tag + '>')
      continue
    }
    para.push(line.trim())
    i++
  }
  flush()
  return out.join('\n')
}
