// Plugin settings. Claude Code passes configured userConfig values to hooks as CLAUDE_PLUGIN_OPTION_<KEY>.
// Options left at their default are NOT passed, so every default lives here.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const DEFAULTS = Object.freeze({
  language: 'uz',
  outputDir: '~/journey-lessons',
  autoTrigger: true,
  minFiles: 3,
  lessonSize: 'full',
  askFirst: false,
  writerModel: 'main',
  thinkFirst: false,
  neutralNames: false,
})

/** Models a lesson can be delegated to (the `lesson-writer` agent); `main` = the session's own model writes it. */
export const WRITER_MODELS = /** @type {const} */ (['main', 'sonnet', 'haiku'])

/** @param {string | undefined} p */
export function expandHome(p) {
  if (!p) return p
  if (p === '~') return os.homedir()
  if (p.startsWith('~/') || p.startsWith('~\\')) return path.join(os.homedir(), p.slice(2))
  return p
}

/** @param {string | undefined} v @param {boolean} dflt */
function bool(v, dflt) {
  if (v === undefined || v === '') return dflt
  return !/^(false|0|no|off)$/i.test(v.trim())
}

/** @param {string | undefined} v @param {number} dflt */
function num(v, dflt) {
  const n = Number(v)
  return v !== undefined && v !== '' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : dflt
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {{language: 'uz'|'ru'|'en', outputDir: string, autoTrigger: boolean, minFiles: number,
 *   lessonSize: 'short'|'full', askFirst: boolean, writerModel: 'main'|'sonnet'|'haiku', thinkFirst: boolean, neutralNames: boolean,
 *   journeyKey: string | null, dataDir: string}}
 */
export function loadConfig(env = process.env) {
  const o = (/** @type {string} */ k) => env[`CLAUDE_PLUGIN_OPTION_${k}`]
  const lang = (o('LANGUAGE') ?? '').trim().toLowerCase()
  const writer = (o('WRITER_MODEL') ?? '').trim().toLowerCase()
  const key = (o('JOURNEY_KEY') ?? env.JOURNEY_KEY ?? '').trim()
  return {
    language: lang === 'ru' || lang === 'en' || lang === 'uz' ? lang : DEFAULTS.language,
    outputDir: path.resolve(expandHome(o('OUTPUT_DIR')?.trim() || DEFAULTS.outputDir)),
    autoTrigger: bool(o('AUTO_TRIGGER'), DEFAULTS.autoTrigger),
    minFiles: Math.max(1, num(o('MIN_FILES'), DEFAULTS.minFiles)),
    lessonSize: (o('LESSON_SIZE') ?? '').trim().toLowerCase() === 'short' ? 'short' : 'full',
    askFirst: bool(o('ASK_FIRST'), DEFAULTS.askFirst),
    thinkFirst: bool(o('THINK_FIRST'), DEFAULTS.thinkFirst),
    neutralNames: bool(o('NEUTRAL_NAMES'), DEFAULTS.neutralNames),
    writerModel: writer === 'sonnet' || writer === 'haiku' ? writer : 'main',
    journeyKey: key || null,
    dataDir: path.resolve(expandHome(env.CLAUDE_PLUGIN_DATA?.trim() || '~/.journey-lessons')),
  }
}

/**
 * Per-project settings in `.journey-lessons.json` (in the project folder or a parent up to the git root).
 * { "enabled": false } — no automatic lessons; { "language": "ru" } — lesson language for this project.
 * @param {string} cwd
 * @returns {{enabled: boolean, language: 'uz'|'ru'|'en' | null, file: string | null}}
 */
export function loadProjectConfig(cwd) {
  let dir = path.resolve(cwd || '.')
  for (let i = 0; i < 8; i++) {
    const file = path.join(dir, '.journey-lessons.json')
    if (fs.existsSync(file)) {
      try {
        const j = JSON.parse(fs.readFileSync(file, 'utf8'))
        const lang = typeof j.language === 'string' ? j.language.toLowerCase() : null
        return {
          enabled: j.enabled !== false,
          language: lang === 'uz' || lang === 'ru' || lang === 'en' ? lang : null,
          file,
        }
      } catch {
        return { enabled: true, language: null, file }
      }
    }
    if (fs.existsSync(path.join(dir, '.git'))) break
    const parent = path.dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return { enabled: true, language: null, file: null }
}
