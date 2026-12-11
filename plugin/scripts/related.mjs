#!/usr/bin/env node
// Find Journey knowledge-base questions that match keywords (for topics[].related).
// CLI: node related.mjs --data <plugin data dir> <keyword> [keyword…]
// Prints "slug<TAB>topic<TAB>question" lines, best first, or a NO_INDEX note.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { expandHome } from './lib/config.mjs'

/**
 * @param {string} tsv lines: topic \t slug \t question \t questionUz
 * @param {string[]} keywords
 * @param {number} [limit]
 */
export function findRelated(tsv, keywords, limit = 12) {
  const kws = keywords.map((k) => k.toLowerCase().trim()).filter((k) => k.length >= 2)
  if (!kws.length) return []
  const rows = tsv.split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'))
  const scored = []
  for (const [topic = '', slug = '', question = '', questionUz = ''] of rows) {
    if (!slug || slug === 'slug') continue
    const s = slug.toLowerCase()
    const q = question.toLowerCase()
    const u = questionUz.toLowerCase()
    let score = 0
    for (const k of kws) {
      if (s.split('-').includes(k)) score += 4
      else if (s.includes(k)) score += 3
      if (q.includes(k)) score += 2
      if (u.includes(k)) score += 1
      if (topic.toLowerCase().includes(k)) score += 1
    }
    if (score > 0) scored.push({ slug, topic, question, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug)).slice(0, limit)
}

function main(argv) {
  let dataDir = process.env.CLAUDE_PLUGIN_DATA || '~/.journey-lessons'
  const words = []
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--data') dataDir = argv[++i]
    else words.push(...argv[i].split(/[\s,]+/))
  }
  const file = path.join(path.resolve(expandHome(dataDir)), 'journey-knowledge.tsv')
  if (!fs.existsSync(file)) {
    console.log('NO_INDEX: the Journey knowledge index is not available (Journey upload is not configured). Leave topics[].related empty.')
    return 0
  }
  const hits = findRelated(fs.readFileSync(file, 'utf8'), words)
  if (!hits.length) console.log('NO_MATCH: no Journey question matches these keywords. Leave related empty or try other keywords.')
  for (const h of hits) console.log(`${h.slug}\t${h.topic}\t${h.question}`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2))
}
