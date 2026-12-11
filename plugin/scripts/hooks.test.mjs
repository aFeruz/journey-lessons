import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadConfig, loadProjectConfig } from './lib/config.mjs'
import { loadSession, queued, saveSession } from './lib/state.mjs'
import { findPack, quizView } from './latest.mjs'
import { findRelated } from './related.mjs'
import { runSessionStart } from './session-start.mjs'
import { decideStop, runStop } from './stop.mjs'
import { handleToolUse, isInside } from './track.mjs'
import { flushOutbox, refreshKnowledgeIndex, uploadPack } from './upload.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const EXAMPLE_TEXT = fs.readFileSync(path.join(HERE, '..', 'skills', 'lesson', 'examples', 'example.journey.json'), 'utf8')

function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jl-test-'))
  const project = path.join(root, 'project')
  fs.mkdirSync(path.join(project, '.git'), { recursive: true })
  const cfg = {
    language: /** @type {'uz'} */ ('uz'),
    outputDir: path.join(root, 'lessons'),
    autoTrigger: true,
    minFiles: 3,
    journeyUrl: /** @type {string|null} */ (null),
    token: /** @type {string|null} */ (null),
    dataDir: path.join(root, 'data'),
  }
  return { root, project, cfg }
}

/** A fake fetch that records calls and answers with `status`, or throws when status is 'down'. */
function fakeFetch(status, body = '') {
  const calls = []
  const fn = async (url, init) => {
    calls.push({ url, init })
    if (status === 'down') throw new TypeError('fetch failed')
    return new Response(body, { status })
  }
  fn.calls = calls
  return fn
}

const edit = (project, file, session = 's1') => ({
  session_id: session, cwd: project, tool_name: 'Edit', tool_input: { file_path: path.join(project, file) },
})

test('config: defaults, env values and ~ expansion', () => {
  const d = loadConfig({})
  assert.equal(d.language, 'uz')
  assert.equal(d.autoTrigger, true)
  assert.equal(d.minFiles, 3)
  assert.equal(d.journeyUrl, null)
  assert.equal(d.outputDir, path.join(os.homedir(), 'journey-lessons'))
  const c = loadConfig({
    CLAUDE_PLUGIN_OPTION_LANGUAGE: 'RU', CLAUDE_PLUGIN_OPTION_AUTO_TRIGGER: 'false', CLAUDE_PLUGIN_OPTION_MIN_FILES: '5',
    CLAUDE_PLUGIN_OPTION_JOURNEY_URL: 'https://voxy.uz/', CLAUDE_PLUGIN_OPTION_JOURNEY_TOKEN: ' jl_abc ',
    CLAUDE_PLUGIN_OPTION_OUTPUT_DIR: '~/x', CLAUDE_PLUGIN_DATA: '/tmp/d',
  })
  assert.equal(c.language, 'ru')
  assert.equal(c.autoTrigger, false)
  assert.equal(c.minFiles, 5)
  assert.equal(c.journeyUrl, 'https://voxy.uz')
  assert.equal(c.token, 'jl_abc')
  assert.equal(c.outputDir, path.join(os.homedir(), 'x'))
  assert.equal(loadConfig({ JOURNEY_URL: 'ftp://x' }).journeyUrl, null)
})

test('project config is found up to the git root', () => {
  const { project } = sandbox()
  const sub = path.join(project, 'a', 'b')
  fs.mkdirSync(sub, { recursive: true })
  assert.deepEqual(loadProjectConfig(sub), { enabled: true, upload: true, language: null, file: null })
  fs.writeFileSync(path.join(project, '.journey-lessons.json'), '{"enabled": false, "upload": false, "language": "en"}')
  const c = loadProjectConfig(sub)
  assert.equal(c.enabled, false)
  assert.equal(c.upload, false)
  assert.equal(c.language, 'en')
  fs.writeFileSync(path.join(project, '.journey-lessons.json'), '{broken')
  assert.equal(loadProjectConfig(sub).upload, false, 'a broken file never uploads')
})

test('isInside is case-insensitive on Windows and rejects siblings', () => {
  assert.equal(isInside('/a/b/c.txt', '/a/b'), true)
  assert.equal(isInside('/a/bc/c.txt', '/a/b'), false)
  if (process.platform === 'win32') assert.equal(isInside('C:\\A\\b\\x', 'c:\\a\\B'), true)
})

test('track: counts project files once, ignores plans, outside files and lesson output', async () => {
  const { project, cfg, root } = sandbox()
  await handleToolUse(edit(project, 'src/A.java'), cfg)
  await handleToolUse(edit(project, 'src/A.java'), cfg)
  await handleToolUse(edit(project, 'src/B.java'), cfg)
  await handleToolUse(edit(project, '.claude/plans/x.md'), cfg)
  await handleToolUse({ ...edit(project, 'x'), tool_input: { file_path: path.join(root, 'elsewhere.txt') } }, cfg)
  await handleToolUse({ ...edit(project, 'x'), tool_name: 'Read' }, cfg)
  assert.deepEqual(loadSession(cfg.dataDir, 's1', project).files, ['src/A.java', 'src/B.java'])
})

test('stop: decision matrix', () => {
  const { cfg } = sandbox()
  const project = { enabled: true, upload: true, language: null, file: null }
  const session = { sessionId: 's', cwd: '.', files: ['a', 'b', 'c'], promptedAt: 0, packId: null, packPath: null, updatedAt: '' }
  const input = { permission_mode: 'auto' }
  assert.equal(decideStop({ input, cfg, project, session }).block, true)
  assert.equal(decideStop({ input: { stop_hook_active: true }, cfg, project, session }).block, false)
  assert.equal(decideStop({ input: { permission_mode: 'plan' }, cfg, project, session }).block, false)
  assert.equal(decideStop({ input, cfg: { ...cfg, autoTrigger: false }, project, session }).block, false)
  assert.equal(decideStop({ input, cfg, project: { ...project, enabled: false }, session }).block, false)
  assert.equal(decideStop({ input, cfg, project, session: { ...session, files: ['a', 'b'] } }).block, false)
  assert.equal(decideStop({ input, cfg, project, session: { ...session, promptedAt: 1 } }).block, false, 'only 2 new files')
  const again = decideStop({ input, cfg, project: { ...project, language: 'ru' }, session: { ...session, files: ['a', 'b', 'c', 'd', 'e', 'f'], promptedAt: 3, packId: 'p', packPath: '/x/p.journey.json' } })
  assert.equal(again.block, true)
  assert.match(again.reason, /language: ru/)
  assert.match(again.reason, /already exists for this session: \/x\/p\.journey\.json/)
})

test('stop: asks once per step of changed files', async () => {
  const { project, cfg } = sandbox()
  for (const f of ['a.ts', 'b.ts', 'c.ts']) await handleToolUse(edit(project, f), cfg)
  const input = { session_id: 's1', cwd: project, permission_mode: 'default', stop_hook_active: false }
  const first = runStop(input, cfg)
  assert.equal(first?.decision, 'block')
  assert.match(first.reason, /journey-lessons:lesson/)
  assert.equal(runStop(input, cfg), null, 'no second nag without new work')
})

test('track: an invalid pack goes back to Claude with the problems', async () => {
  const { project, cfg, root } = sandbox()
  const file = path.join(root, 'scratch', 'bad.journey.json')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const bad = JSON.parse(EXAMPLE_TEXT)
  bad.items[0].answer = 'nope'
  fs.writeFileSync(file, JSON.stringify(bad))
  const out = await handleToolUse({ session_id: 's1', cwd: project, tool_name: 'Write', tool_input: { file_path: file } }, cfg)
  assert.equal(out.decision, 'block')
  assert.match(out.reason, /answer: must be exactly one of options/)
  assert.equal(fs.existsSync(cfg.outputDir), false)
})

test('track: a valid pack is saved with an HTML page; upload off → local only', async () => {
  const { project, cfg, root } = sandbox()
  const file = path.join(root, 'scratch', 'orders.journey.json')
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, EXAMPLE_TEXT)
  for (const f of ['a', 'b', 'c', 'd']) await handleToolUse(edit(project, f), cfg)
  const out = await handleToolUse({ session_id: 's1', cwd: project, tool_name: 'Write', tool_input: { file_path: file } }, cfg)
  const id = 'orders-api-20261211-pagination'
  assert.ok(fs.existsSync(path.join(cfg.outputDir, `${id}.journey.json`)))
  assert.match(fs.readFileSync(path.join(cfg.outputDir, `${id}.html`), 'utf8'), /<!doctype html>/)
  assert.match(out.systemMessage, /dars saqlandi \(11 ta savol\)/)
  assert.match(out.hookSpecificOutput.additionalContext, /upload is not configured/)
  const s = loadSession(cfg.dataDir, 's1', project)
  assert.equal(s.packId, id)
  assert.equal(s.promptedAt, 4, 'writing a pack resets the nag counter')
})

test('track: uploads when configured and the project allows it', async () => {
  const { project, cfg, root } = sandbox()
  const on = { ...cfg, journeyUrl: 'https://journey.test', token: 'jl_test' }
  const file = path.join(root, 'p.journey.json')
  fs.writeFileSync(file, EXAMPLE_TEXT)
  const ok = fakeFetch(200)
  const out = await handleToolUse({ session_id: 's1', cwd: project, tool_name: 'Write', tool_input: { file_path: file } }, on, { fetchImpl: ok })
  assert.equal(ok.calls.length, 1)
  assert.equal(ok.calls[0].url, 'https://journey.test/api/lessons/upload')
  assert.equal(ok.calls[0].init.headers.Authorization, 'Bearer jl_test')
  assert.match(out.systemMessage, /journey\.test ga yuborildi/)

  fs.writeFileSync(path.join(project, '.journey-lessons.json'), '{"upload": false}')
  const never = fakeFetch(200)
  const out2 = await handleToolUse({ session_id: 's1', cwd: project, tool_name: 'Write', tool_input: { file_path: file } }, on, { fetchImpl: never })
  assert.equal(never.calls.length, 0)
  assert.match(out2.hookSpecificOutput.additionalContext, /upload is off for this project/)
})

test('upload: 401 is reported, network errors and 5xx are queued, 4xx are rejected', async () => {
  const { cfg } = sandbox()
  const on = { ...cfg, journeyUrl: 'https://journey.test', token: 'jl_test' }
  const pack = JSON.parse(EXAMPLE_TEXT)
  assert.equal((await uploadPack(cfg, pack)).status, 'disabled')
  assert.equal((await uploadPack(on, pack, { fetchImpl: fakeFetch(401) })).status, 'unauthorized')
  const rej = await uploadPack(on, pack, { fetchImpl: fakeFetch(413, '{"detail":"too big"}') })
  assert.deepEqual([rej.status, rej.detail], ['rejected', 'too big'])
  assert.equal(queued(on.dataDir).length, 0)
  assert.equal((await uploadPack(on, pack, { fetchImpl: fakeFetch('down') })).status, 'queued')
  assert.equal((await uploadPack(on, pack, { fetchImpl: fakeFetch(503) })).status, 'queued')
  assert.equal(queued(on.dataDir).length, 1, 'the same pack is queued once')

  assert.deepEqual(await flushOutbox(on, { fetchImpl: fakeFetch('down') }), { sent: 0, left: 1, rejected: 0 })
  assert.deepEqual(await flushOutbox(on, { fetchImpl: fakeFetch(201) }), { sent: 1, left: 0, rejected: 0 })
  assert.equal(queued(on.dataDir).length, 0)
})

test('session start: flushes the outbox and refreshes the knowledge index weekly', async () => {
  const { cfg } = sandbox()
  assert.equal(await runSessionStart(cfg), null, 'nothing to do without Journey')
  const on = { ...cfg, journeyUrl: 'https://journey.test', token: 'jl_test' }
  await uploadPack(on, JSON.parse(EXAMPLE_TEXT), { fetchImpl: fakeFetch('down') })
  const f = fakeFetch(200, 'topic\tslug\tquestion\tquestionUz\njpa\tn-plus-one-problem\tWhat is N+1?\tN+1 nima?\n')
  const out = await runSessionStart(on, { fetchImpl: f })
  assert.match(out.systemMessage, /navbatdagi 1 ta dars yuborildi/)
  assert.ok(fs.readFileSync(path.join(on.dataDir, 'journey-knowledge.tsv'), 'utf8').includes('n-plus-one-problem'))
  assert.equal(await refreshKnowledgeIndex(on, { fetchImpl: fakeFetch(500) }), 'fresh')
  assert.equal(await refreshKnowledgeIndex(on, { fetchImpl: fakeFetch(500), now: Date.now() + 8 * 86_400_000 }), 'failed')
})

test('related: best Journey slugs first', () => {
  const tsv = 'jpa\tn-plus-one-problem\tWhat is the N+1 problem?\tN+1 nima?\njpa\tlazy-vs-eager\tLazy vs eager fetching?\t\nsql\tpagination-offset-vs-keyset\tOFFSET vs keyset pagination?\t\n'
  assert.deepEqual(findRelated(tsv, ['pagination']).map((h) => h.slug), ['pagination-offset-vs-keyset'])
  assert.equal(findRelated(tsv, ['n+1'])[0].slug, 'n-plus-one-problem')
  assert.equal(findRelated(tsv, ['lazy', 'fetching'])[0].slug, 'lazy-vs-eager')
  assert.deepEqual(findRelated(tsv, ['zzz']), [])
})

test('latest: newest pack, quiz questions with what-if first', () => {
  const { cfg } = sandbox()
  fs.mkdirSync(cfg.outputDir, { recursive: true })
  const file = path.join(cfg.outputDir, 'orders-api-20261211-pagination.journey.json')
  fs.writeFileSync(file, EXAMPLE_TEXT)
  assert.equal(findPack(cfg.outputDir), file)
  assert.equal(findPack(cfg.outputDir, 'orders-api-20261211-pagination'), file)
  assert.equal(findPack(cfg.outputDir, 'missing'), null)
  const v = quizView(JSON.parse(EXAMPLE_TEXT))
  assert.equal(v.quiz[0].category, 'WHAT_IF')
  assert.ok(v.quiz.every((q) => q.options.length === 4 && q.options.includes(q.answer)))
})

test('session state survives a round trip', () => {
  const { cfg } = sandbox()
  const s = loadSession(cfg.dataDir, 'abc/../x', '/p')
  s.files.push('a')
  saveSession(cfg.dataDir, s)
  assert.deepEqual(loadSession(cfg.dataDir, 'abc/../x', '/p').files, ['a'])
  assert.ok(fs.readdirSync(path.join(cfg.dataDir, 'sessions'))[0].startsWith('abc_'), 'session id is sanitised')
})
