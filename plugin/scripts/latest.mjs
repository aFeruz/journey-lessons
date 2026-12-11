#!/usr/bin/env node
// For the quiz and interview skills: find a lesson pack and print what the skill needs as compact JSON.
// CLI: node latest.mjs --out <output_dir> [--interview] [pack id | path to .journey.json]
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { expandHome } from './lib/config.mjs'
import { parsePack } from './lib/lesson-pack.mjs'
import { SEALED_EXT } from './lib/sealed.mjs'

/** @param {string} outDir @param {string} [ref] @returns {string | null} */
export function findPack(outDir, ref) {
  if (ref) {
    if (/\.json$/i.test(ref) && fs.existsSync(ref)) return path.resolve(ref)
    const byId = path.join(outDir, `${ref}.journey.json`)
    return fs.existsSync(byId) ? byId : null
  }
  let best = null
  let bestTime = -1
  let names = []
  try {
    names = fs.readdirSync(outDir)
  } catch {
    return null
  }
  for (const f of names) {
    if (!f.endsWith('.journey.json')) continue
    const p = path.join(outDir, f)
    const m = fs.statSync(p).mtimeMs
    if (m > bestTime) {
      best = p
      bestTime = m
    }
  }
  return best
}

/** Are there sealed lessons (for `ref`, or any)? @param {string} outDir @param {string} [ref] */
export function hasSealed(outDir, ref) {
  if (ref && (fs.existsSync(path.join(outDir, `${ref}${SEALED_EXT}`)) || ref.endsWith(SEALED_EXT))) return true
  // with neutral file names a pack id cannot be matched to its file, so any sealed lesson counts
  try {
    return fs.readdirSync(outDir).some((f) => f.endsWith(SEALED_EXT))
  } catch {
    return false
  }
}

/** @param {import('./lib/lesson-pack.d.mts').LessonPack} pack */
export function quizView(pack) {
  const rank = { WHAT_IF: 0, PROBLEM: 1, WHY: 2, VERIFY: 3, CONCEPT: 4 }
  const quiz = pack.items
    .filter((i) => i.kind === 'QUIZ')
    .sort((a, b) => rank[a.category] - rank[b.category])
    .map((i) => ({
      slug: i.slug,
      category: i.category,
      title: i.title,
      question: i.question,
      questionLocal: i.questionLocal ?? null,
      code: i.code ?? null,
      options: i.options,
      answer: i.answer,
      explanation: i.explanation,
    }))
  return { id: pack.id, language: pack.language, project: pack.project.name, title: pack.task.title, quiz }
}

/** What a mock interview needs: the story of the work, its decisions and problems, and the prepared follow-ups. @param {import('./lib/lesson-pack.d.mts').LessonPack} pack */
export function interviewView(pack) {
  return {
    id: pack.id,
    language: pack.language,
    project: pack.project.name,
    stack: pack.project.stack ?? [],
    title: pack.task.title,
    summary: pack.task.summary,
    timeline: (pack.timeline ?? []).map((e) => ({ type: e.type, title: e.title, body: e.body, symptom: e.symptom ?? null, cause: e.cause ?? null, fix: e.fix ?? null })),
    topics: pack.topics.map((t) => ({ title: t.title, summary: t.summary })),
    interview: pack.interview ?? null,
  }
}

function main(argv) {
  let out = '~/journey-lessons'
  let ref
  let interview = false
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') out = argv[++i]
    else if (argv[i] === '--interview') interview = true
    else ref = argv[i]
  }
  const dir = path.resolve(expandHome(out))
  const file = findPack(dir, ref)
  if (!file && hasSealed(dir, ref)) {
    console.log(JSON.stringify({ error: 'sealed', message: `the lessons in ${dir} are encrypted for the Journey app; only the app can open them` }))
    return 1
  }
  if (!file) {
    console.log(JSON.stringify({ error: `no lesson pack found in ${dir}${ref ? ` for "${ref}"` : ''}` }))
    return 1
  }
  const r = parsePack(fs.readFileSync(file, 'utf8'))
  if (!r.ok) {
    console.log(JSON.stringify({ error: `invalid pack ${file}`, problems: r.errors.slice(0, 10) }))
    return 1
  }
  console.log(JSON.stringify({ path: file, ...(interview ? interviewView(r.pack) : quizView(r.pack)) }, null, 1))
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2))
}
