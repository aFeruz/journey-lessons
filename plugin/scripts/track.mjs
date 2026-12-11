#!/usr/bin/env node
// PostToolUse hook (Write|Edit|MultiEdit|NotebookEdit).
// 1. Remembers which project files this session changed (the Stop hook uses the count).
// 2. When Claude writes a *.journey.json lesson pack: validates it (errors go back to Claude), saves a copy
//    and an HTML page into output_dir, and uploads it to Journey if that is configured.
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig, loadProjectConfig } from './lib/config.mjs'
import { readHookInput, runHook } from './lib/hookio.mjs'
import { t } from './lib/i18n.mjs'
import { packStats, parsePack } from './lib/lesson-pack.mjs'
import { loadSession, saveSession } from './lib/state.mjs'
import { renderHtml } from './render-html.mjs'
import { uploadPack, uploadEnabled } from './upload.mjs'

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
 * @param {{fetchImpl?: typeof fetch}} [opts]
 */
export async function handleToolUse(input, cfg, opts = {}) {
  if (!TOOLS.has(input.tool_name)) return null
  const file = input.tool_input?.file_path ?? input.tool_input?.notebook_path
  if (typeof file !== 'string' || !file) return null
  const cwd = input.cwd || process.cwd()
  const sessionId = input.session_id || 'unknown'

  if (PACK_RE.test(file)) return handlePack(path.resolve(cwd, file), { cwd, sessionId, cfg, fetchImpl: opts.fetchImpl })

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
 * @param {string} file
 * @param {{cwd: string, sessionId: string, cfg: ReturnType<typeof loadConfig>, fetchImpl?: typeof fetch}} ctx
 */
async function handlePack(file, { cwd, sessionId, cfg, fetchImpl }) {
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
  fs.mkdirSync(cfg.outputDir, { recursive: true })
  const jsonOut = path.join(cfg.outputDir, `${pack.id}.journey.json`)
  const htmlOut = path.join(cfg.outputDir, `${pack.id}.html`)
  if (path.resolve(file) !== path.resolve(jsonOut)) fs.writeFileSync(jsonOut, JSON.stringify(pack, null, 2) + '\n')
  fs.writeFileSync(htmlOut, renderHtml(pack))

  const project = loadProjectConfig(cwd)
  const upload = project.upload && uploadEnabled(cfg)
    ? await uploadPack(cfg, pack, { fetchImpl })
    : { status: /** @type {const} */ ('disabled') }

  const s = loadSession(cfg.dataDir, sessionId, cwd)
  s.packId = pack.id
  s.packPath = jsonOut
  s.promptedAt = Math.max(s.promptedAt, s.files.length)
  saveSession(cfg.dataDir, s)

  const host = cfg.journeyUrl ? new URL(cfg.journeyUrl).host : ''
  const userLines = [T.saved(pack.items.length, htmlOut)]
  if (upload.status === 'sent') userLines.push(T.sent(host))
  else if (upload.status === 'queued') userLines.push(T.queued)
  else if (upload.status === 'unauthorized') userLines.push(T.unauthorized)
  else if (upload.status === 'rejected') userLines.push(T.rejected(upload.detail ?? `HTTP ${upload.http}`))

  const st = packStats(pack)
  const kinds = Object.entries(st.byKind).map(([k, n]) => `${k} ${n}`).join(', ')
  const uploadNote = {
    sent: `uploaded to ${host} (the user sees it in Journey → "Loyiha darslari")`,
    queued: 'upload failed (network); it is queued and will be retried in the next session',
    unauthorized: 'upload refused: the Journey token is wrong or revoked — tell the user to update it with /plugin configure',
    rejected: `upload rejected by the server: ${upload.detail ?? ''}`,
    disabled: project.upload ? 'upload is not configured (local lesson only)' : 'upload is off for this project (.journey-lessons.json)',
  }[upload.status]
  const context =
    `journey-lessons: pack "${pack.id}" rev ${pack.revision} is valid — ${st.items} items (${kinds}), ${st.topics} topics.\n` +
    `Saved: ${jsonOut}\nHTML page: ${htmlOut}\nUpload: ${uploadNote}.\n` +
    (r.warnings.length ? `Warnings (fix them if it is quick, then write the file again):\n- ${r.warnings.join('\n- ')}\n` : '') +
    'Now finish as the lesson skill says: a short summary for the user in the pack language.'

  return {
    systemMessage: userLines.join('\n'),
    hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: context },
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runHook(() => handleToolUse(readHookInput(), loadConfig()))
}
