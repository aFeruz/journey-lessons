// Small JSON state files under the plugin data dir: which files each session changed and its lesson pack.
import fs from 'node:fs'
import path from 'node:path'

/** @param {string} file @param {unknown} value */
export function writeJsonAtomic(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2))
  fs.renameSync(tmp, file)
}

/** @param {string} file @param {any} fallback */
export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

const safeId = (/** @type {string} */ id) => String(id).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 100) || 'unknown'

/**
 * @typedef {{ sessionId: string, cwd: string, files: string[], promptedAt: number,
 *   packId: string | null, packPath: string | null, revision: number, sealed: boolean, updatedAt: string }} SessionState
 */

/** @param {string} dataDir @param {string} sessionId */
export function sessionFile(dataDir, sessionId) {
  return path.join(dataDir, 'sessions', `${safeId(sessionId)}.json`)
}

/** @param {string} dataDir @param {string} sessionId @param {string} cwd @returns {SessionState} */
export function loadSession(dataDir, sessionId, cwd) {
  const s = readJson(sessionFile(dataDir, sessionId), null)
  return {
    sessionId,
    cwd: s?.cwd ?? cwd,
    files: Array.isArray(s?.files) ? s.files : [],
    promptedAt: Number.isInteger(s?.promptedAt) ? s.promptedAt : 0,
    packId: typeof s?.packId === 'string' ? s.packId : null,
    packPath: typeof s?.packPath === 'string' ? s.packPath : null,
    revision: Number.isInteger(s?.revision) ? s.revision : 0,
    sealed: s?.sealed === true,
    updatedAt: s?.updatedAt ?? new Date().toISOString(),
  }
}

/** @param {string} dataDir @param {SessionState} s */
export function saveSession(dataDir, s) {
  writeJsonAtomic(sessionFile(dataDir, s.sessionId), { ...s, updatedAt: new Date().toISOString() })
}

/** Delete session files older than `days`. @param {string} dataDir */
export function cleanupSessions(dataDir, days = 14, now = Date.now()) {
  const dir = path.join(dataDir, 'sessions')
  let removed = 0
  for (const f of safeList(dir)) {
    const p = path.join(dir, f)
    try {
      if (now - fs.statSync(p).mtimeMs > days * 86_400_000) {
        fs.rmSync(p, { force: true })
        removed++
      }
    } catch { /* ignore */ }
  }
  return removed
}

/** @param {string} dir */
function safeList(dir) {
  try {
    return fs.readdirSync(dir)
  } catch {
    return []
  }
}
