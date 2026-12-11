import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { LIMITS, packStats, parsePack, scanSecrets, splitPack, validatePack } from './lib/lesson-pack.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const EXAMPLE = path.join(HERE, '..', 'skills', 'lesson', 'examples', 'example.journey.json')
const example = () => JSON.parse(fs.readFileSync(EXAMPLE, 'utf8'))

const errorsOf = (p) => validatePack(p).errors
const hasError = (p, re) => errorsOf(p).some((e) => re.test(e))

test('the bundled example is valid and warning-free', () => {
  const r = parsePack(fs.readFileSync(EXAMPLE, 'utf8'))
  assert.deepEqual(r.errors, [])
  assert.deepEqual(r.warnings, [])
  assert.equal(r.ok, true)
  const st = packStats(r.pack)
  assert.ok(st.byKind.QUIZ >= 2 && st.byKind.ORDER === 1 && st.byKind.SCENARIO === 1 && st.byKind.BUG === 1)
})

test('parsePack reports bad JSON and strips a BOM', () => {
  assert.match(parsePack('{nope').errors[0], /not valid JSON/)
  assert.equal(parsePack('﻿' + fs.readFileSync(EXAMPLE, 'utf8')).ok, true)
})

test('top-level fields are checked', () => {
  const p = example()
  p.format = 'x'; p.version = 2; p.language = 'de'; p.id = 'Bad Id'; p.revision = 0; p.createdAt = 'yesterday'
  const errs = errorsOf(p).join('\n')
  for (const f of ['format', 'version', 'language', 'id', 'revision', 'createdAt']) assert.match(errs, new RegExp(`^${f}:`, 'm'))
})

test('QUIZ: four distinct options and the answer is one of them', () => {
  const p = example()
  p.items[0].options = p.items[0].options.slice(0, 3)
  assert.ok(hasError(p, /options: exactly 4/))
  const q = example()
  q.items[0].answer = 'something else'
  assert.ok(hasError(q, /answer: must be exactly one of options/))
  const d = example()
  d.items[0].options[1] = d.items[0].options[0].toUpperCase()
  assert.ok(hasError(d, /duplicate options/))
})

test('slugs are unique, topics exist, kinds and categories are known', () => {
  const p = example()
  p.items[1].slug = p.items[0].slug
  p.items[2].topic = 'missing'
  p.items[3].kind = 'ESSAY'
  p.items[4].category = 'OTHER'
  const errs = errorsOf(p).join('\n')
  assert.match(errs, /duplicate/)
  assert.match(errs, /topic: must be one of topics/)
  assert.match(errs, /kind: one of/)
  assert.match(errs, /category: one of/)
})

test('ORDER needs 4–8 distinct steps; SCENARIO needs 2–6 steps', () => {
  const p = example()
  const order = p.items.find((i) => i.kind === 'ORDER')
  order.sequence = order.sequence.slice(0, 3)
  assert.ok(hasError(p, /sequence: 4–8/))
  const s = example()
  const sc = s.items.find((i) => i.kind === 'SCENARIO')
  sc.steps = sc.steps.slice(0, 1)
  assert.ok(hasError(s, /steps: 2–6/))
  const x = example()
  x.items.find((i) => i.kind === 'SCENARIO').options = ['a', 'b', 'c', 'd']
  assert.ok(hasError(x, /options: not allowed for SCENARIO/))
})

test('questionLocal is required unless the language is English', () => {
  const p = example()
  delete p.items[0].questionLocal
  assert.ok(hasError(p, /questionLocal: non-empty string/))
  const en = example()
  en.language = 'en'
  for (const it of en.items) delete it.questionLocal
  const r = validatePack(en)
  assert.equal(r.ok, true, r.errors.join('\n'))
})

test('secrets are rejected, placeholders and code are allowed', () => {
  const leaks = [
    'key AKIAIOSFODNN7EXAMPLE here',
    'token ghp_' + 'a'.repeat(36),
    'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U',
    'spring.datasource.password=Sup3rSecret9',
    'postgres://admin:hunter22@db.internal:5432/app',
    '-----BEGIN RSA PRIVATE KEY-----',
    'jl_' + 'x'.repeat(40),
  ]
  for (const text of leaks) assert.ok(scanSecrets(text).length > 0, `not detected: ${text}`)
  const fine = [
    'spring.datasource.password=${DB_PASSWORD}',
    'String password = encoder.encode(rawPassword);',
    'password: <your-password>',
    'password = request.password',
    'api_key = API_KEY_FROM_ENV',
    'jdbc:postgresql://localhost:5432/app',
    'password: hashed',
  ]
  for (const text of fine) assert.deepEqual(scanSecrets(text), [], `false positive: ${text}`)
  const p = example()
  p.items[0].explanation += '\n\n`spring.datasource.password=Sup3rSecret9`'
  assert.ok(hasError(p, /possible secret/))
})

test('warnings: ASCII apostrophes in Uzbek and a fixed answer position', () => {
  const p = example()
  p.items[0].explanation = "Bu DTO'ga tegishli va bo'lmaydi."
  const quiz = p.items.filter((i) => i.kind === 'QUIZ')
  for (const q of quiz) {
    const rest = q.options.filter((o) => o !== q.answer)
    q.options = [q.answer, ...rest]
  }
  const r = validatePack(p)
  assert.equal(r.ok, true)
  assert.ok(r.warnings.some((w) => /U\+02BB/.test(w)))
  assert.ok(r.warnings.some((w) => /same position|every QUIZ answer/.test(w)))
})

test('size limits: one item and the pack without items', () => {
  const p = example()
  p.items[0].explanation = 'x'.repeat(7999) + ' '
  p.items[0].code = 'y'.repeat(2999)
  p.items[0].lang = 'java'
  p.items[0].questionLocal = 'z'.repeat(799)
  p.items[0].question = 'q'.repeat(799)
  p.items[0].options = p.items[0].options.map((o, i) => (o === p.items[0].answer ? o : `${'o'.repeat(290)}${i}`))
  for (let k = 0; k < 6; k++) p.items[0][`unused${k}`] = 'u'.repeat(4000)
  assert.ok(hasError(p, new RegExp(`larger than ${LIMITS.itemBytes}`)))

  const m = example()
  m.topics.forEach((t) => { t.explanation = 'ʻ'.repeat(11_999) })
  m.timeline = Array.from({ length: 20 }, (_, i) => ({ type: 'STEP', title: `t${i}`, body: 'ʼ'.repeat(3999) }))
  assert.ok(hasError(m, /pack without items is \d+ bytes/))
})

test('splitPack keeps item order in itemSlugs', () => {
  const p = validatePack(example()).pack
  const { meta, items } = splitPack(p)
  assert.equal(meta.items, undefined)
  assert.deepEqual(meta.itemSlugs, items.map((i) => i.slug))
})

test('interview: STAR parts, translation and 2–6 follow-ups', () => {
  assert.ok(example().interview, 'the example carries an interview story')
  const p = example()
  delete p.interview.star.result
  p.interview.questions = p.interview.questions.slice(0, 1)
  delete p.interview.storyLocal
  const errs = errorsOf(p).join('\n')
  assert.match(errs, /interview\.star\.result: non-empty string/)
  assert.match(errs, /interview\.questions: 2–6 entries \(has 1\)/)
  assert.match(errs, /interview\.storyLocal: non-empty string/)

  const q = example()
  q.interview.questions[0].answer = ''
  q.interview.questions[1].note = 'x'.repeat(601)
  assert.ok(hasError(q, /interview\.questions\[0\]\.answer/))
  assert.ok(hasError(q, /interview\.questions\[1\]\.note: at most 600/))

  const en = example()
  en.language = 'en'
  for (const it of en.items) delete it.questionLocal
  assert.ok(validatePack(en).warnings.some((w) => /interview\.storyLocal: not used/.test(w)))
  delete en.interview.storyLocal
  assert.equal(validatePack(en).ok, true)

  const none = example()
  delete none.interview
  assert.equal(validatePack(none).ok, true, 'packs written before 1.2 stay valid')
  const bad = example()
  bad.interview = []
  assert.ok(hasError(bad, /interview: object required/))

  const uz = example()
  uz.interview.questions[0].note = "Bu yerda o'lchov kerak"
  assert.ok(validatePack(uz).warnings.some((w) => /^uz:/.test(w)), 'ASCII apostrophe in an Uzbek note is flagged')
  const secret = example()
  secret.interview.star.action += ' password=Sup3rSecret99'
  assert.ok(hasError(secret, /possible secret/))
})

test('BUG: code, bug lines inside it, an answer and an explanation', () => {
  const bugOf = (p) => p.items.find((i) => i.kind === 'BUG')
  const lines = bugOf(example()).code.split('\n').length

  const p = example()
  bugOf(p).bugLines = [0, lines + 1]
  assert.ok(hasError(p, new RegExp(`bugLines: line numbers of code, 1–${lines}`)))
  const d = example()
  bugOf(d).bugLines = [2, 2]
  assert.ok(hasError(d, /bugLines: duplicate line/))
  const e = example()
  bugOf(e).bugLines = []
  assert.ok(hasError(e, /bugLines: 1–5 entries/))
  const f = example()
  bugOf(f).bugLines = [1.5]
  assert.ok(hasError(f, /bugLines: line numbers/))

  const q = example()
  delete bugOf(q).code
  delete bugOf(q).answer
  delete bugOf(q).explanation
  const errs = errorsOf(q).join('\n')
  for (const field of ['code', 'answer', 'explanation']) assert.match(errs, new RegExp(`\\.${field}: non-empty string`))

  const same = example()
  bugOf(same).fixedCode = bugOf(same).code + '\n'
  assert.ok(hasError(same, /fixedCode: same as code/))
  const mixed = example()
  bugOf(mixed).options = ['a', 'b', 'c', 'd']
  bugOf(mixed).question = 'Where?'
  assert.ok(hasError(mixed, /options: not allowed for BUG/))
  assert.ok(hasError(mixed, /question: not allowed for BUG/))

  const min = example()
  for (const k of ['context', 'hint', 'fixedCode']) delete bugOf(min)[k]
  assert.equal(validatePack(min).ok, true, 'context, hint and fixedCode are optional')
  const noLang = example()
  delete bugOf(noLang).lang
  assert.ok(validatePack(noLang).warnings.some((w) => /lang: set the code language/.test(w)))
  const secret = example()
  bugOf(secret).fixedCode += '\n// api_key = "Zx81kQp7Lm42Vt90"'
  assert.ok(hasError(secret, /possible secret/))
})

test('secret scan sees quoted values inside code', () => {
  const quoted = example()
  quoted.items[0].explanation += '\n```yaml\npassword: "Qw7zLk29PmX4"\n```'
  assert.ok(hasError(quoted, /possible secret \(password\/secret value\)/))
  const single = example()
  single.topics[0].explanation += "\nconst cfg = { apiKey: 'unused', api_key: 'Hs83KdL0q2ZzP1' }"
  assert.ok(hasError(single, /possible secret/))
  const placeholder = example()
  placeholder.items[0].explanation += '\n```yaml\npassword: "${DB_PASSWORD}"\nsecret: "<your-secret>"\n```'
  assert.equal(validatePack(placeholder).ok, true, 'placeholders stay allowed')
})
