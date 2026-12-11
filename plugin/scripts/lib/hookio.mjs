// Hook input/output helpers. Hooks must never crash Claude Code: on any error they print nothing and exit 0.
import fs from 'node:fs'

/** @returns {Record<string, any>} */
export function readHookInput() {
  try {
    const raw = fs.readFileSync(0, 'utf8')
    return raw.trim() ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

/** @param {unknown} obj */
export function emit(obj) {
  if (obj) process.stdout.write(JSON.stringify(obj))
}

/** Run a hook body; swallow errors (log them to stderr, which Claude Code shows only in debug mode). */
export async function runHook(/** @type {() => Promise<unknown> | unknown} */ fn) {
  try {
    emit(await fn())
  } catch (e) {
    process.stderr.write(`journey-lessons: ${e instanceof Error ? e.stack ?? e.message : String(e)}\n`)
  }
  process.exitCode = 0
}
