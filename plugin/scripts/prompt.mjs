#!/usr/bin/env node
// UserPromptSubmit hook: when the user asks for a lesson by hand (/journey-lessons:lesson or :explore), give Claude what the
// Stop hook gives it for an automatic lesson: the settings in force, a pack this session already wrote, and the weak topics.
// Prints nothing for every other prompt.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig, loadProjectConfig } from './lib/config.mjs'
import { focusNote, loadFocus } from './lib/focus.mjs'
import { readHookInput, runHook } from './lib/hookio.mjs'
import { loadSession } from './lib/state.mjs'
import { existing } from './stop.mjs'

const LESSON_COMMAND = /^\s*\/journey-lessons:(lesson|explore)(\s|$)/

/**
 * @param {{input: Record<string, any>, cfg: ReturnType<typeof loadConfig>, project: ReturnType<typeof loadProjectConfig>,
 *   session: import('./lib/state.mjs').SessionState, focus?: import('./lib/focus.mjs').FocusTopic[]}} a
 * @returns {string | null}
 */
export function promptNote({ input, cfg, project, session, focus = [] }) {
  if (!LESSON_COMMAND.test(String(input.prompt ?? ''))) return null
  const settings = `language: ${project.language ?? cfg.language}, size: ${cfg.lessonSize}` + (cfg.writerModel === 'main' ? '' : `, writer model: ${cfg.writerModel}`)
  const lines = [`journey-lessons: the user asked for a lesson by hand (${settings}).`]
  const prior = existing(session)
  if (prior) lines.push(prior.trim())
  const weak = focusNote(focus)
  if (weak) lines.push(weak)
  return lines.join('\n')
}

export function runPrompt(input = readHookInput(), cfg = loadConfig()) {
  if (!LESSON_COMMAND.test(String(input.prompt ?? ''))) return null
  const cwd = input.cwd || process.cwd()
  const session = loadSession(cfg.dataDir, input.session_id || 'unknown', cwd)
  const note = promptNote({ input, cfg, project: loadProjectConfig(cwd), session, focus: loadFocus(cfg.outputDir) })
  return note ? { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: note } } : null
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runHook(() => runPrompt())
}
