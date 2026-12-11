#!/usr/bin/env node
// Stop hook: when the session changed enough files, ask Claude (once per step) to write a lesson pack.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig, loadProjectConfig } from './lib/config.mjs'
import { readHookInput, runHook } from './lib/hookio.mjs'
import { cleanupSessions, loadSession, saveSession } from './lib/state.mjs'

/**
 * Pure decision, easy to test.
 * @param {{input: Record<string, any>, cfg: ReturnType<typeof loadConfig>,
 *   project: ReturnType<typeof loadProjectConfig>, session: import('./lib/state.mjs').SessionState}} a
 * @returns {{block: false, why: string} | {block: true, reason: string}}
 */
export function decideStop({ input, cfg, project, session }) {
  if (input.stop_hook_active) return { block: false, why: 'already continuing because of a stop hook' }
  if (!cfg.autoTrigger) return { block: false, why: 'auto_trigger is off' }
  if (input.permission_mode === 'plan') return { block: false, why: 'plan mode' }
  if (!project.enabled) return { block: false, why: 'disabled for this project' }
  const changed = session.files.length
  const fresh = changed - session.promptedAt
  if (fresh < cfg.minFiles) return { block: false, why: `${fresh} new changed file(s) < ${cfg.minFiles}` }

  const language = project.language ?? cfg.language
  const sample = session.files.slice(-6).join(', ')
  const lines = [
    `journey-lessons: this session changed ${changed} file(s) (for example: ${sample}).`,
    `Before you finish, use the \`journey-lessons:lesson\` skill to write a lesson pack about this work for the user (language: ${language}).`,
  ]
  if (session.packId && session.sealed) {
    lines.push(
      `A pack already exists for this session: id "${session.packId}", revision ${session.revision}, saved encrypted for the Journey app (it cannot be read back). ` +
        `Write the whole pack again from this conversation: same id, the same slugs for the items you keep, "revision": ${session.revision + 1}, a new "updatedAt", plus items about the new work.`,
    )
  } else if (session.packId && session.packPath) {
    lines.push(
      `A pack already exists for this session: ${session.packPath} (id "${session.packId}"). ` +
        'Update it: read it, keep the same id and the existing item slugs, increase "revision", update "updatedAt", and add items about the new work.',
    )
  }
  lines.push(
    'If the work since the last lesson is trivial (formatting, renames, config noise) or the user said they do not want a lesson now, skip it: say so in one short sentence.',
    'After the lesson, repeat any open question you asked the user before, so it is not lost.',
  )
  return { block: true, reason: lines.join('\n') }
}

export function runStop(input = readHookInput(), cfg = loadConfig()) {
  const cwd = input.cwd || process.cwd()
  cleanupSessions(cfg.dataDir)
  const session = loadSession(cfg.dataDir, input.session_id || 'unknown', cwd)
  const d = decideStop({ input, cfg, project: loadProjectConfig(cwd), session })
  if (!d.block) return null
  session.promptedAt = session.files.length
  saveSession(cfg.dataDir, session)
  return { decision: 'block', reason: d.reason }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runHook(() => runStop())
}
