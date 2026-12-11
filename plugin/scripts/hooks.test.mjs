import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { loadConfig, loadProjectConfig } from './lib/config.mjs'
import { webcrypto } from 'node:crypto'
import { generateLessonKey, openSealed, parseSealed } from './lib/sealed.mjs'
import { loadSession, saveSession } from './lib/state.mjs'
import { findPack, hasSealed, quizView } from './latest.mjs'
import { decideStop, runStop } from './stop.mjs'
import { handleToolUse, isInside } from './track.mjs'

const crypto = /** @type {Crypto} */ (/** @type {unknown} */ (webcrypto))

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
    journeyKey: /** @type {string|null} */ (null),
    dataDir: path.join(root, 'data'),
  }
  return { root, project, cfg }
}

const edit = (project, file, session = 's1') => ({
  session_id: session, cwd: project, tool_name: 'Edit', tool_input: { file_path: path.join(project, file) },
})

test('config: defaults, env values and ~ expansion', () => {
  const d = loadConfig({})
  assert.equal(d.language, 'uz')
  assert.equal(d.autoTrigger, true)
  assert.equal(d.minFiles, 3)
  assert.equal(d.journeyKey, null)
  assert.equal(d.outputDir, path.join(os.homedir(), 'journey-lessons'))
  const c = loadConfig({
    CLAUDE_PLUGIN_OPTION_LANGUAGE: 'RU', CLAUDE_PLUGIN_OPTION_AUTO_TRIGGER: 'false', CLAUDE_PLUGIN_OPTION_MIN_FILES: '5',
    CLAUDE_PLUGIN_OPTION_JOURNEY_KEY: ' jlk1_abc ',
    CLAUDE_PLUGIN_OPTION_OUTPUT_DIR: '~/x', CLAUDE_PLUGIN_DATA: '/tmp/d',
  })
  assert.equal(c.language, 'ru')
  assert.equal(c.autoTrigger, false)
  assert.equal(c.minFiles, 5)
  assert.equal(c.journeyKey, 'jlk1_abc')
  assert.equal(c.outputDir, path.join(os.homedir(), 'x'))
  assert.equal(loadConfig({ JOURNEY_KEY: 'jlk1_env' }).journeyKey, 'jlk1_env')
})

test('project config is found up to the git root', () => {
  const { project } = sandbox()
  const sub = path.join(project, 'a', 'b')
  fs.mkdirSync(sub, { recursive: true })
  assert.deepEqual(loadProjectConfig(sub), { enabled: true, language: null, file: null })
  fs.writeFileSync(path.join(project, '.journey-lessons.json'), '{"enabled": false, "language": "en"}')
  const c = loadProjectConfig(sub)
  assert.equal(c.enabled, false)
  assert.equal(c.language, 'en')
  fs.writeFileSync(path.join(project, '.journey-lessons.json'), '{broken')
  assert.equal(loadProjectConfig(sub).enabled, true, 'a broken file keeps the defaults')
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
  const project = { enabled: true, language: null, file: null }
  const session = { sessionId: 's', cwd: '.', files: ['a', 'b', 'c'], promptedAt: 0, packId: null, packPath: null, revision: 0, sealed: false, updatedAt: '' }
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
  const sealed = decideStop({ input, cfg, project, session: { ...session, files: ['a', 'b', 'c', 'd', 'e', 'f'], promptedAt: 3, packId: 'p', packPath: '/x/p.journey', revision: 2, sealed: true } })
  assert.match(sealed.reason, /id "p", revision 2, saved encrypted/)
  assert.match(sealed.reason, /"revision": 3/)
  assert.doesNotMatch(sealed.reason, /read it/)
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

test('track: without a Journey key a valid pack is saved as JSON with an HTML page', async () => {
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
  assert.match(out.hookSpecificOutput.additionalContext, /HTML page: /)
  const s = loadSession(cfg.dataDir, 's1', project)
  assert.equal(s.packId, id)
  assert.equal(s.promptedAt, 4, 'writing a pack resets the nag counter')
})

test('track: with a Journey key only the sealed file stays, and only the app key opens it', async () => {
  const { project, cfg, root } = sandbox()
  const key = await generateLessonKey(crypto)
  const on = { ...cfg, journeyKey: key.publicKey }
  const id = 'orders-api-20261211-pagination'
  fs.mkdirSync(on.outputDir, { recursive: true })
  fs.writeFileSync(path.join(on.outputDir, `${id}.html`), 'old plain page')
  const file = path.join(root, 'scratch', `${id}.journey.json`)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, EXAMPLE_TEXT)

  const out = await handleToolUse({ session_id: 's1', cwd: project, tool_name: 'Write', tool_input: { file_path: file } }, on)
  assert.match(out.systemMessage, /dars shifrlab saqlandi \(11 ta savol\)/)
  assert.deepEqual(fs.readdirSync(on.outputDir), [`${id}.journey`], 'no plain JSON or HTML in the lesson folder')
  assert.equal(fs.existsSync(file), false, 'the plain file Claude wrote is removed')
  const sealed = fs.readFileSync(path.join(on.outputDir, `${id}.journey`), 'utf8')
  for (const plain of ['journey-lesson-pack', 'orders-api', 'pagination', 'OFFSET']) assert.ok(!sealed.includes(plain), `"${plain}" is not readable`)
  const p = parseSealed(sealed)
  assert.ok(p.ok)
  assert.deepEqual(JSON.parse(await openSealed(crypto, key.privateJwk, p.envelope)), JSON.parse(EXAMPLE_TEXT))
  const other = await generateLessonKey(crypto)
  await assert.rejects(openSealed(crypto, other.privateJwk, p.envelope))

  const s = loadSession(on.dataDir, 's1', project)
  assert.deepEqual([s.packId, s.sealed, s.revision], [id, true, 1])
  assert.ok(hasSealed(on.outputDir))
  assert.equal(findPack(on.outputDir), null, 'the quiz cannot read sealed lessons')
})

test('track: a wrong Journey key saves nothing and says so', async () => {
  const { project, cfg, root } = sandbox()
  const on = { ...cfg, journeyKey: 'jl_not_a_key' }
  const file = path.join(root, 'p.journey.json')
  fs.writeFileSync(file, EXAMPLE_TEXT)
  const out = await handleToolUse({ session_id: 's1', cwd: project, tool_name: 'Write', tool_input: { file_path: file } }, on)
  assert.match(out.systemMessage, /journey_key notoʻgʻri/)
  assert.match(out.hookSpecificOutput.additionalContext, /NOT saved/)
  assert.equal(fs.existsSync(on.outputDir), true)
  assert.deepEqual(fs.readdirSync(on.outputDir), [])
  assert.ok(fs.existsSync(file), 'the plain file stays so the lesson is not lost')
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
