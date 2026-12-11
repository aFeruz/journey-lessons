#!/usr/bin/env node
// PostToolUse hook (Write|Edit|MultiEdit|NotebookEdit).
// 1. Remembers which project files this session changed (the Stop hook uses the count).
// 2. When Claude writes a *.journey.json lesson pack: validates it (errors go back to Claude), then saves it
//    into output_dir — sealed for the Journey app when a Journey key is set (the plain file is removed),
//    otherwise as JSON plus a self-contained HTML page. Nothing is sent over the network.
import { createHash, webcrypto } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig } from './lib/config.mjs'
import { readHookInput, runHook } from './lib/hookio.mjs'
import { t } from './lib/i18n.mjs'
import { packStats, parsePack } from './lib/lesson-pack.mjs'
import { decodePublicKey, SEALED_EXT, sealText } from './lib/sealed.mjs'
import { loadSession, saveSession } from './lib/state.mjs'
import { renderHtml } from './render-html.mjs'

const TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit'])
export const PACK_RE = /\.journey\.json$/i

/** Is `file` inside `dir`? Case-insensitive on Windows. */
export function isInside(file, dir) {
  if (!file || !dir) return false
  const norm = (/** @type {string} */ p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
  const rel = path.relative(norm(dir), norm(file))
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel))
}

/** Files that should not count as "work" (plans, Claude's own files, lesson output). */
function ignored(/** @type {string} */ rel) {
  const r = rel.replace(/\\/g, '/')
  return r.startsWith('.claude/') || r.startsWith('.git/') || r === '.journey-lessons.json' || PACK_RE.test(r)
}

/**
 * @param {Record<string, any>} input hook input
 * @param {ReturnType<typeof loadConfig>} cfg
 */
export async function handleToolUse(input, cfg) {
  if (!TOOLS.has(input.tool_name)) return null
  const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
  if (typeof file !== 'string' || !file) return null
  const cwd = input.cwd || process.cwd()
  const sessionId = input.session_id || 'unknown'

  if (PACK_RE.test(file)) return handlePack(path.resolve(cwd, file), { cwd, sessionId, cfg })

  const abs = path.resolve(cwd, file)
  if (!isInside(abs, cwd) || isInside(abs, cfg.outputDir) || isInside(abs, cfg.dataDir)) return null
  const rel = path.relative(cwd, abs).replace(/\\/g, '/')
  if (ignored(rel)) return null
  const s = loadSession(cfg.dataDir, sessionId, cwd)
  if (!s.files.includes(rel)) {
    s.files.push(rel)
    saveSession(cfg.dataDir, s)
  }
  return null
}

/**
 * File names of a sealed pack. `readable` is the pack id (project, date, task). `neutral` says nothing about the work:
 * it is derived from the key and the id, so the same pack keeps its name across revisions and nobody can work the
 * name back to a project without the key.
 * @param {string} journeyKey @param {string} packId
 */
export function sealedNames(journeyKey, packId) {
  const h = createHash('sha256').update(`${journeyKey}:${packId}`).digest('hex').slice(0, 16)
  return { readable: `${packId}${SEALED_EXT}`, neutral: `lesson-${h}${SEALED_EXT}` }
}

/**
 * @param {string} file
 * @param {{cwd: string, sessionId: string, cfg: ReturnType<typeof loadConfig>}} ctx
 */
async function handlePack(file, { cwd, sessionId, cfg }) {
  let text
  try {
    text = fs.readFileSync(file, 'utf8')
  } catch {
    return null
  }
  const r = parsePack(text)
  if (!r.ok) {
    return {
      decision: 'block',
      reason:
        `journey-lessons: the lesson pack ${file} is not valid (${r.errors.length} problem(s)):\n- ` +
        r.errors.slice(0, 30).join('\n- ') +
        (r.errors.length > 30 ? `\n- …and ${r.errors.length - 30} more` : '') +
        `\nFix them (see the format reference of the journey-lessons:lesson skill) and write the file again.`,
    }
  }
  const pack = r.pack
  const T = t(pack.language).hook
  const st = packStats(pack)
  const kinds = Object.entries(st.byKind).map(([k, n]) => `${k} ${n}`).join(', ')
  const valid = `journey-lessons: pack "${pack.id}" rev ${pack.revision} is valid — ${st.items} items (${kinds}), ${st.topics} topics.\n`
  const warnings = r.warnings.length ? `Warnings (fix them if it is quick, then write the file again):\n- ${r.warnings.join('\n- ')}\n` : ''
  fs.mkdirSync(cfg.outputDir, { recursive: true })

  /** @type {string} */
  let saved
  /** @type {string} */
  let where
  /** @type {string} */
  let userLine
  if (cfg.journeyKey) {
    // Sealed for the Journey app: only the encrypted file stays; the plain copies are removed.
    if (!decodePublicKey(cfg.journeyKey)) {
      return {
        systemMessage: T.badKey,
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext:
            valid +
            `It was NOT saved: the configured journey_key is not a Journey key (it starts with jlk1_). The plain file stays at ${file}.\n` +
            'Tell the user to copy the key again from Journey → Sozlamalar → Claude plugin and set it with /plugin configure, then ask you to write the lesson again.',
        },
      }
    }
    const names = sealedNames(cfg.journeyKey, pack.id)
    saved = path.join(cfg.outputDir, cfg.neutralNames ? names.neutral : names.readable)
    fs.writeFileSync(saved, await sealText(/** @type {Crypto} */ (/** @type {unknown} */ (webcrypto)), cfg.journeyKey, JSON.stringify(pack)))
    // Only one file per pack stays: no plain copies, and no sealed copy under the other naming style.
    const stale = [file, path.join(cfg.outputDir, `${pack.id}.journey.json`), path.join(cfg.outputDir, `${pack.id}.html`), path.join(cfg.outputDir, names.neutral), path.join(cfg.outputDir, names.readable)]
    for (const old of stale) {
      if (path.resolve(old) !== path.resolve(saved)) fs.rmSync(old, { force: true })
    }
    userLine = T.sealed(pack.items.length, saved)
    where =
      `Saved encrypted for the Journey app: ${saved} (the plain file you wrote was removed; nobody but the app can read the lesson, ` +
      'not even this plugin). The user imports the file in Journey → "Loyiha darslari" → Import.\n'
  } else {
    saved = path.join(cfg.outputDir, `${pack.id}.journey.json`)
    const htmlOut = path.join(cfg.outputDir, `${pack.id}.html`)
    if (path.resolve(file) !== path.resolve(saved)) fs.writeFileSync(saved, JSON.stringify(pack, null, 2) + '\n')
    fs.writeFileSync(htmlOut, renderHtml(pack))
    userLine = T.saved(pack.items.length, htmlOut)
    where = `Saved: ${saved}\nHTML page: ${htmlOut}\n`
  }

  const s = loadSession(cfg.dataDir, sessionId, cwd)
  s.packId = pack.id
  s.packPath = saved
  s.revision = pack.revision
  s.sealed = Boolean(cfg.journeyKey)
  s.promptedAt = Math.max(s.promptedAt, s.files.length)
  saveSession(cfg.dataDir, s)

  return {
    systemMessage: userLine,
    hookSpecificOutput: {
      hookEventName: 'PostToolUse',
      additionalContext: valid + where + warnings + 'Now finish as the lesson skill says: a short summary for the user in the pack language.',
    },
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runHook(() => handleToolUse(readHookInput(), loadConfig()))
}
