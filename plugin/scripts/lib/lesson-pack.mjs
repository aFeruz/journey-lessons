// Journey lesson pack — format v1: validator, secret scan and helpers.
//
// This file is the single source of truth for the format. It has no dependencies and runs in
// Node 18+ and in browsers. The Journey app keeps an identical copy (frontend/src/engine/lessons/),
// so a pack that passes here is also accepted by the app.

export const FORMAT = 'journey-lesson-pack'
export const VERSION = 1

export const LANGUAGES = /** @type {const} */ (['uz', 'ru', 'en'])
export const KINDS = /** @type {const} */ (['QUIZ', 'ORDER', 'SCENARIO', 'BUG'])
export const CATEGORIES = /** @type {const} */ (['WHY', 'PROBLEM', 'VERIFY', 'WHAT_IF', 'CONCEPT'])
export const LEVELS = /** @type {const} */ (['junior', 'middle', 'senior'])
export const TIMELINE_TYPES = /** @type {const} */ (['DECISION', 'PROBLEM', 'VERIFY', 'STEP'])

export const LIMITS = Object.freeze({
  packId: 70,
  slug: 48,
  topicKey: 40,
  topics: [1, 8],
  items: [1, 40],
  timeline: [0, 20],
  words: [0, 30],
  options: 4,
  sequence: [4, 8],
  steps: [2, 6],
  takeaways: [0, 8],
  related: 5,
  sources: 8,
  stack: 20,
  bugLines: [1, 5],
  interviewQuestions: [2, 6],
  /** UTF-8 bytes of the pack without items (Journey stores it as one sync record, limit 256 KB). */
  metaBytes: 200_000,
  /** UTF-8 bytes of one item. */
  itemBytes: 32_000,
  /** UTF-8 bytes of the whole file. */
  packBytes: 1_000_000,
})

/** Longest allowed text per field name (characters). */
const MAX_LEN = {
  id: 70,
  title: 160,
  name: 120,
  request: 2000,
  summary: 4000,
  body: 4000,
  symptom: 1000,
  cause: 1000,
  fix: 1000,
  evidence: 400,
  explanation: 8000,
  topicExplanation: 12000,
  question: 800,
  questionLocal: 800,
  option: 300,
  answer: 300,
  code: 3000,
  lang: 24,
  context: 6000,
  stepTitle: 160,
  prompt: 1500,
  stepAnswer: 5000,
  takeaway: 400,
  step: 300,
  term: 120,
  translation: 300,
  example: 400,
  label: 200,
  url: 500,
  stackItem: 60,
  slugRef: 80,
  bugAnswer: 600,
  hint: 400,
  starPart: 700,
  storyLocal: 3000,
  interviewQuestion: 300,
  interviewAnswer: 1200,
  interviewNote: 600,
}

export const STAR_PARTS = /** @type {const} */ (['situation', 'task', 'action', 'result'])

const ID_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/
const KNOWN_TOP = new Set([
  'format', 'version', 'language', 'id', 'revision', 'createdAt', 'updatedAt', 'project', 'task',
  'timeline', 'topics', 'items', 'words', 'generator', 'interview',
])

const enc = new TextEncoder()
/** @param {unknown} v */
export function byteSize(v) {
  return enc.encode(typeof v === 'string' ? v : JSON.stringify(v)).length
}

/**
 * Parse JSON text and validate it.
 * @param {string} text
 * @returns {import('./lesson-pack.d.mts').ValidationResult}
 */
export function parsePack(text) {
  if (typeof text !== 'string') return fail(['input must be a string'])
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  if (byteSize(clean) > LIMITS.packBytes) return fail([`file is larger than ${LIMITS.packBytes} bytes`])
  let json
  try {
    json = JSON.parse(clean)
  } catch (e) {
    return fail([`not valid JSON: ${e instanceof Error ? e.message : String(e)}`])
  }
  return validatePack(json)
}

/** @param {string[]} errors */
function fail(errors) {
  return { ok: false, errors, warnings: [], pack: null }
}

/**
 * Validate a parsed pack. Errors make the pack unusable; warnings are style problems.
 * @param {unknown} input
 * @returns {import('./lesson-pack.d.mts').ValidationResult}
 */
export function validatePack(input) {
  /** @type {string[]} */ const errors = []
  /** @type {string[]} */ const warnings = []
  const err = (/** @type {string} */ m) => errors.push(m)
  const warn = (/** @type {string} */ m) => warnings.push(m)

  if (!isObj(input)) return fail(['pack must be a JSON object'])
  const p = /** @type {Record<string, any>} */ (input)

  if (p.format !== FORMAT) err(`format: must be "${FORMAT}"`)
  if (p.version !== VERSION) err(`version: must be ${VERSION}`)
  for (const k of Object.keys(p)) if (!KNOWN_TOP.has(k)) warn(`${k}: unknown field (ignored)`)

  const language = LANGUAGES.includes(p.language) ? p.language : null
  if (!language) err(`language: must be one of ${LANGUAGES.join(', ')}`)

  if (typeof p.id !== 'string' || !ID_RE.test(p.id) || p.id.length > LIMITS.packId) {
    err(`id: kebab-case [a-z0-9-], at most ${LIMITS.packId} characters`)
  }
  if (!Number.isInteger(p.revision) || p.revision < 1 || p.revision > 10_000) err('revision: integer ≥ 1')
  checkDate(p.createdAt, 'createdAt', err)
  checkDate(p.updatedAt, 'updatedAt', err)

  // project
  if (!isObj(p.project)) err('project: object required')
  else {
    str(p.project.name, 'project.name', MAX_LEN.name, err)
    if (p.project.stack !== undefined) {
      if (!Array.isArray(p.project.stack) || p.project.stack.length > LIMITS.stack) err(`project.stack: array of at most ${LIMITS.stack} strings`)
      else p.project.stack.forEach((s, i) => str(s, `project.stack[${i}]`, MAX_LEN.stackItem, err))
    }
  }

  // task
  if (!isObj(p.task)) err('task: object required')
  else {
    str(p.task.title, 'task.title', MAX_LEN.title, err)
    str(p.task.summary, 'task.summary', MAX_LEN.summary, err)
    optStr(p.task.request, 'task.request', MAX_LEN.request, err)
  }

  // timeline
  const timeline = arr(p.timeline, 'timeline', LIMITS.timeline, err, true)
  timeline.forEach((t, i) => {
    const at = `timeline[${i}]`
    if (!isObj(t)) return err(`${at}: object required`)
    if (!TIMELINE_TYPES.includes(t.type)) err(`${at}.type: one of ${TIMELINE_TYPES.join(', ')}`)
    str(t.title, `${at}.title`, MAX_LEN.title, err)
    str(t.body, `${at}.body`, MAX_LEN.body, err)
    for (const f of /** @type {const} */ (['symptom', 'cause', 'fix', 'evidence'])) optStr(t[f], `${at}.${f}`, MAX_LEN[f], err)
  })

  // topics
  const topics = arr(p.topics, 'topics', LIMITS.topics, err)
  const topicKeys = new Set()
  topics.forEach((t, i) => {
    const at = `topics[${i}]`
    if (!isObj(t)) return err(`${at}: object required`)
    if (typeof t.key !== 'string' || !ID_RE.test(t.key) || t.key.length > LIMITS.topicKey) {
      err(`${at}.key: kebab-case, at most ${LIMITS.topicKey} characters`)
    } else if (topicKeys.has(t.key)) err(`${at}.key: duplicate "${t.key}"`)
    else topicKeys.add(t.key)
    str(t.title, `${at}.title`, MAX_LEN.title, err)
    str(t.summary, `${at}.summary`, MAX_LEN.summary, err)
    str(t.explanation, `${at}.explanation`, MAX_LEN.topicExplanation, err)
    if (t.related !== undefined) {
      if (!Array.isArray(t.related) || t.related.length > LIMITS.related) err(`${at}.related: array of at most ${LIMITS.related} slugs`)
      else t.related.forEach((s, j) => {
        if (typeof s !== 'string' || !ID_RE.test(s) || s.length > MAX_LEN.slugRef) err(`${at}.related[${j}]: kebab-case slug`)
      })
    }
    sources(t.sources, `${at}.sources`, err)
  })

  // items
  const items = arr(p.items, 'items', LIMITS.items, err)
  const slugs = new Set()
  /** @type {number[]} */ const answerPositions = []
  const usedTopics = new Set()
  items.forEach((it, i) => {
    const at = `items[${i}]`
    if (!isObj(it)) return err(`${at}: object required`)
    if (typeof it.slug !== 'string' || !ID_RE.test(it.slug) || it.slug.length > LIMITS.slug) {
      err(`${at}.slug: kebab-case, at most ${LIMITS.slug} characters`)
    } else if (slugs.has(it.slug)) err(`${at}.slug: duplicate "${it.slug}"`)
    else slugs.add(it.slug)
    const name = typeof it.slug === 'string' ? `${at} (${it.slug})` : at

    if (!KINDS.includes(it.kind)) err(`${name}.kind: one of ${KINDS.join(', ')}`)
    if (typeof it.topic !== 'string' || !topicKeys.has(it.topic)) err(`${name}.topic: must be one of topics[].key`)
    else usedTopics.add(it.topic)
    if (!CATEGORIES.includes(it.category)) err(`${name}.category: one of ${CATEGORIES.join(', ')}`)
    if (!LEVELS.includes(it.level)) err(`${name}.level: one of ${LEVELS.join(', ')}`)
    str(it.title, `${name}.title`, MAX_LEN.title, err)
    optStr(it.evidence, `${name}.evidence`, MAX_LEN.evidence, err)
    sources(it.sources, `${name}.sources`, err)
    if (byteSize(it) > LIMITS.itemBytes) err(`${name}: larger than ${LIMITS.itemBytes} bytes`)

    if (it.kind === 'QUIZ' || it.kind === 'ORDER') {
      str(it.question, `${name}.question`, MAX_LEN.question, err)
      if (language === 'en') {
        if (it.questionLocal !== undefined) warn(`${name}.questionLocal: not used when language is "en"`)
      } else str(it.questionLocal, `${name}.questionLocal`, MAX_LEN.questionLocal, err)
      str(it.explanation, `${name}.explanation`, MAX_LEN.explanation, err)
    }

    if (it.kind === 'QUIZ') {
      optStr(it.code, `${name}.code`, MAX_LEN.code, err)
      optStr(it.lang, `${name}.lang`, MAX_LEN.lang, err)
      if (it.code !== undefined && it.lang === undefined) warn(`${name}.lang: set the code language (java, sql, ts…)`)
      if (!Array.isArray(it.options) || it.options.length !== LIMITS.options) {
        err(`${name}.options: exactly ${LIMITS.options} strings`)
      } else {
        it.options.forEach((o, j) => str(o, `${name}.options[${j}]`, MAX_LEN.option, err))
        const norm = it.options.map((o) => (typeof o === 'string' ? o.trim().toLowerCase() : o))
        if (new Set(norm).size !== norm.length) err(`${name}.options: duplicate options`)
        const pos = it.options.indexOf(it.answer)
        if (pos < 0) err(`${name}.answer: must be exactly one of options`)
        else answerPositions.push(pos)
      }
      for (const f of ['sequence', 'steps', 'context']) if (it[f] !== undefined) err(`${name}.${f}: not allowed for QUIZ`)
    }

    if (it.kind === 'ORDER') {
      const seq = arr(it.sequence, `${name}.sequence`, LIMITS.sequence, err)
      seq.forEach((s, j) => str(s, `${name}.sequence[${j}]`, MAX_LEN.step, err))
      const norm = seq.map((s) => (typeof s === 'string' ? s.trim().toLowerCase() : s))
      if (new Set(norm).size !== norm.length) err(`${name}.sequence: duplicate steps`)
      for (const f of ['options', 'answer', 'steps', 'context']) if (it[f] !== undefined) err(`${name}.${f}: not allowed for ORDER`)
    }

    if (it.kind === 'SCENARIO') {
      str(it.context, `${name}.context`, MAX_LEN.context, err)
      const steps = arr(it.steps, `${name}.steps`, LIMITS.steps, err)
      steps.forEach((s, j) => {
        const sa = `${name}.steps[${j}]`
        if (!isObj(s)) return err(`${sa}: object required`)
        str(s.title, `${sa}.title`, MAX_LEN.stepTitle, err)
        str(s.prompt, `${sa}.prompt`, MAX_LEN.prompt, err)
        str(s.answer, `${sa}.answer`, MAX_LEN.stepAnswer, err)
      })
      const tk = arr(it.takeaways, `${name}.takeaways`, LIMITS.takeaways, err, true)
      tk.forEach((s, j) => str(s, `${name}.takeaways[${j}]`, MAX_LEN.takeaway, err))
      for (const f of ['options', 'answer', 'sequence']) if (it[f] !== undefined) err(`${name}.${f}: not allowed for SCENARIO`)
    }

    if (it.kind === 'BUG') {
      optStr(it.context, `${name}.context`, MAX_LEN.context, err)
      str(it.code, `${name}.code`, MAX_LEN.code, err)
      optStr(it.lang, `${name}.lang`, MAX_LEN.lang, err)
      if (it.lang === undefined) warn(`${name}.lang: set the code language (java, sql, ts…)`)
      str(it.answer, `${name}.answer`, MAX_LEN.bugAnswer, err)
      optStr(it.hint, `${name}.hint`, MAX_LEN.hint, err)
      optStr(it.fixedCode, `${name}.fixedCode`, MAX_LEN.code, err)
      str(it.explanation, `${name}.explanation`, MAX_LEN.explanation, err)
      const lines = typeof it.code === 'string' ? it.code.split('\n').length : 0
      const bl = arr(it.bugLines, `${name}.bugLines`, LIMITS.bugLines, err)
      if (bl.some((n) => !Number.isInteger(n) || n < 1 || n > lines)) err(`${name}.bugLines: line numbers of code, 1–${lines}`)
      else if (new Set(bl).size !== bl.length) err(`${name}.bugLines: duplicate line`)
      if (typeof it.fixedCode === 'string' && it.fixedCode.trim() === String(it.code).trim()) err(`${name}.fixedCode: same as code`)
      for (const f of ['options', 'sequence', 'steps', 'question', 'questionLocal']) if (it[f] !== undefined) err(`${name}.${f}: not allowed for BUG`)
    }
  })

  for (const k of topicKeys) if (!usedTopics.has(k)) warn(`topics: "${k}" has no items`)
  if (answerPositions.length >= 4 && new Set(answerPositions).size === 1) {
    warn(`items: every QUIZ answer is option ${answerPositions[0] + 1} — mix the position of the correct answer`)
  }

  // words
  const words = arr(p.words, 'words', LIMITS.words, err, true)
  words.forEach((w, i) => {
    const at = `words[${i}]`
    if (!isObj(w)) return err(`${at}: object required`)
    str(w.term, `${at}.term`, MAX_LEN.term, err)
    str(w.translation, `${at}.translation`, MAX_LEN.translation, err)
    optStr(w.example, `${at}.example`, MAX_LEN.example, err)
  })

  // interview: how to tell this work in a job interview (optional)
  if (p.interview !== undefined) {
    if (!isObj(p.interview)) err('interview: object required')
    else {
      const iv = p.interview
      if (!isObj(iv.star)) err('interview.star: object with situation, task, action, result')
      else for (const k of STAR_PARTS) str(iv.star[k], `interview.star.${k}`, MAX_LEN.starPart, err)
      if (language === 'en') {
        if (iv.storyLocal !== undefined) warn('interview.storyLocal: not used when language is "en"')
      } else str(iv.storyLocal, 'interview.storyLocal', MAX_LEN.storyLocal, err)
      const qs = arr(iv.questions, 'interview.questions', LIMITS.interviewQuestions, err)
      qs.forEach((q, i) => {
        const at = `interview.questions[${i}]`
        if (!isObj(q)) return err(`${at}: object required`)
        str(q.question, `${at}.question`, MAX_LEN.interviewQuestion, err)
        str(q.answer, `${at}.answer`, MAX_LEN.interviewAnswer, err)
        optStr(q.note, `${at}.note`, MAX_LEN.interviewNote, err)
      })
    }
  }

  if (errors.length === 0) {
    const { meta } = splitPack(/** @type {any} */ (p))
    const size = byteSize(meta)
    if (size > LIMITS.metaBytes) err(`pack without items is ${size} bytes, limit ${LIMITS.metaBytes}: shorten topics/timeline`)
  }

  // Scan the text values themselves: in JSON.stringify output every quote is escaped (\"), which hides `key = "value"`.
  for (const f of scanSecrets(allStrings(p).join('\n'))) {
    err(`possible secret (${f.kind}): "${f.sample}" — never put real secrets in a lesson; use a placeholder like \${DB_PASSWORD}`)
  }
  if (language === 'uz') {
    const bad = asciiApostrophes(p)
    if (bad.length) warn(`uz: use ʻ (U+02BB) in oʻ/gʻ and ʼ (U+02BC) for the apostrophe instead of ' — e.g. ${bad.slice(0, 3).join(', ')}`)
  }

  return errors.length
    ? { ok: false, errors, warnings, pack: null }
    : { ok: true, errors, warnings, pack: /** @type {any} */ (p) }
}

/**
 * Split a valid pack for storage: everything except items (plus their slugs in order), and the items.
 * @param {import('./lesson-pack.d.mts').LessonPack} pack
 */
export function splitPack(pack) {
  const { items, ...rest } = pack
  const list = Array.isArray(items) ? items : []
  return { meta: { ...rest, itemSlugs: list.map((i) => i.slug) }, items: list }
}

/** @param {import('./lesson-pack.d.mts').LessonPack} pack */
export function packStats(pack) {
  /** @type {Record<string, number>} */ const byKind = {}
  /** @type {Record<string, number>} */ const byCategory = {}
  for (const it of pack.items) {
    byKind[it.kind] = (byKind[it.kind] ?? 0) + 1
    byCategory[it.category] = (byCategory[it.category] ?? 0) + 1
  }
  return { topics: pack.topics.length, items: pack.items.length, byKind, byCategory }
}

/** Every string value in a JSON-like tree. @param {unknown} v @param {string[]} [out] */
function allStrings(v, out = []) {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) allStrings(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) allStrings(x, out)
  return out
}

const PLACEHOLDER_RE = /^(\$\{.*\}|<[^>]*>|\*+|x{3,}|\.{3}|…|changeme|change-me|example\w*|your[-_]?\w*|dummy\w*|placeholder|redacted|secret|password|test\w*|demo\w*|sample\w*|foo|bar|null|none|env\(.*\)|%\w+%|\$\w+)$/i

/** @type {{kind: string, re: RegExp, group?: number}[]} */
const SECRET_PATTERNS = [
  { kind: 'private key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
  { kind: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { kind: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{22,})/g },
  { kind: 'API key', re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{24,}/g },
  { kind: 'Slack token', re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/g },
  { kind: 'Google API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/g },
  { kind: 'JWT', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g },
  { kind: 'Journey token', re: /\bjl_[A-Za-z0-9_-]{30,}/g },
  { kind: 'credentials in URL', re: /\b[a-z][a-z0-9+.-]*:\/\/([^\s/:@"'`]+:[^\s/@"'`]+)@/gi, group: 1 },
  {
    kind: 'password/secret value',
    re: /\b(?:password|passwd|pwd|secret|client[_-]?secret|api[_-]?key|access[_-]?token|auth[_-]?token)\b\s*["']?\s*[:=]\s*["']?([^\s"'`,;}\]\\]{8,})/gi,
    group: 1,
  },
]

/** A value after `password=` that looks like a real credential, not code or a placeholder. */
function looksLikeCredential(/** @type {string} */ v) {
  if (/[()]/.test(v)) return false // code: encoder.encode(raw), dto.password()
  if (/^[a-z_$][\w$]*(\.[a-z_$][\w$]*)+$/i.test(v)) return false // field/property reference
  return /[A-Za-z]/.test(v) && /[0-9]/.test(v)
}

/**
 * Find strings that look like real secrets. Placeholders (${X}, <token>, ***, changeme…) are allowed.
 * @param {string} text
 * @returns {{kind: string, sample: string}[]}
 */
export function scanSecrets(text) {
  /** @type {{kind: string, sample: string}[]} */ const found = []
  for (const { kind, re, group } of SECRET_PATTERNS) {
    re.lastIndex = 0
    let m
    while ((m = re.exec(text)) !== null) {
      const value = group ? m[group] : m[0]
      if (group && isPlaceholder(value)) continue
      if (kind === 'password/secret value' && !looksLikeCredential(value)) continue
      found.push({ kind, sample: mask(value) })
      if (found.length >= 5) return found
    }
  }
  return found
}

/** @param {string} v */
function isPlaceholder(v) {
  const s = v.replace(/^[:=\s"']+|["',;]+$/g, '')
  if (PLACEHOLDER_RE.test(s)) return true
  if (s.includes('${') || s.includes('{{') || /^<.*>$/.test(s)) return true
  if (/^[a-z_]+\.[a-z_.]+$/i.test(s)) return true // property reference: spring.datasource.password
  if (/^[A-Z][A-Z0-9_]+$/.test(s)) return true // ENV_NAME
  return false
}

/** @param {string} v */
function mask(v) {
  return v.length <= 8 ? `${v.slice(0, 2)}…` : `${v.slice(0, 6)}…`
}

/** Uzbek prose fields that use an ASCII apostrophe/right quote instead of ʻ (oʻ, gʻ) or ʼ (DTOʼga). */
export function uzTextFields(/** @type {any} */ p) {
  /** @type {string[]} */ const texts = []
  const add = (/** @type {unknown} */ s) => { if (typeof s === 'string') texts.push(s) }
  add(p.task?.title); add(p.task?.summary)
  for (const t of p.timeline ?? []) { add(t?.title); add(t?.body); add(t?.symptom); add(t?.cause); add(t?.fix) }
  for (const t of p.topics ?? []) { add(t?.title); add(t?.summary); add(t?.explanation) }
  for (const it of p.items ?? []) {
    add(it?.title); add(it?.questionLocal); add(it?.explanation); add(it?.context)
    if (it?.kind === 'BUG') { add(it?.answer); add(it?.hint) }
    for (const s of it?.steps ?? []) { add(s?.title); add(s?.prompt); add(s?.answer) }
    for (const s of it?.takeaways ?? []) add(s)
  }
  for (const w of p.words ?? []) add(w?.translation)
  add(p.interview?.storyLocal)
  for (const q of Array.isArray(p.interview?.questions) ? p.interview.questions : []) add(q?.note)
  return texts
}

function asciiApostrophes(/** @type {any} */ p) {
  const found = new Set()
  const re = /[A-Za-z0-9ʻʼ]*[A-Za-z0-9]['’‘][A-Za-z]+/g
  for (const s of uzTextFields(p)) {
    const prose = s.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '').replace(/"[^"\n]*"/g, '')
    for (const m of prose.matchAll(re)) {
      found.add(m[0])
      if (found.size >= 5) return [...found]
    }
  }
  return [...found]
}

// ---- small helpers ----

/** @param {unknown} v @returns {v is Record<string, any>} */
function isObj(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** @param {unknown} v @param {string} at @param {number} max @param {(m: string) => void} err */
function str(v, at, max, err) {
  if (typeof v !== 'string' || v.trim() === '') err(`${at}: non-empty string required`)
  else if (v.length > max) err(`${at}: at most ${max} characters (has ${v.length})`)
}

/** @param {unknown} v @param {string} at @param {number} max @param {(m: string) => void} err */
function optStr(v, at, max, err) {
  if (v === undefined || v === null) return
  str(v, at, max, err)
}

/**
 * @param {unknown} v @param {string} at @param {number[]} range @param {(m: string) => void} err
 * @param {boolean} [optional]
 * @returns {any[]}
 */
function arr(v, at, range, err, optional = false) {
  if (v === undefined && optional) return []
  if (!Array.isArray(v)) {
    err(`${at}: array required`)
    return []
  }
  const [min, max] = range
  if (v.length < min || v.length > max) err(`${at}: ${min}–${max} entries (has ${v.length})`)
  return v
}

/** @param {unknown} v @param {string} at @param {(m: string) => void} err */
function checkDate(v, at, err) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(v) || Number.isNaN(Date.parse(v))) err(`${at}: ISO-8601 date-time`)
}

/** @param {unknown} v @param {string} at @param {(m: string) => void} err */
function sources(v, at, err) {
  if (v === undefined) return
  if (!Array.isArray(v) || v.length > LIMITS.sources) return err(`${at}: array of at most ${LIMITS.sources}`)
  v.forEach((s, i) => {
    if (!isObj(s)) return err(`${at}[${i}]: object required`)
    str(s.label, `${at}[${i}].label`, MAX_LEN.label, err)
    if (typeof s.url !== 'string' || !/^https?:\/\/[^\s]+$/.test(s.url) || s.url.length > MAX_LEN.url) err(`${at}[${i}].url: http(s) URL`)
  })
}
