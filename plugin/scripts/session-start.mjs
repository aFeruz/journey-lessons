#!/usr/bin/env node
// SessionStart hook: when "think first" is on, tell Claude to ask for the user's own plan before a coding task.
// Prints nothing in every other case, so the plugin adds no context to sessions that did not ask for it.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig, loadProjectConfig } from './lib/config.mjs'
import { readHookInput, runHook } from './lib/hookio.mjs'

const LANGUAGE = { uz: 'Uzbek', ru: 'Russian', en: 'English' }

/** @param {'uz'|'ru'|'en'} language */
export function thinkFirstNote(language) {
  return [
    'journey-lessons "think first" mode is on: the user turned it on to learn from the work, not only to get it done.',
    `When the user gives a coding task with a real design choice or a bug to find, first ask them ONE short question in ${LANGUAGE[language]}: how would they approach it? Then end your turn and wait. A trivial edit, a question, or a follow-up to work already under way gets no such question.`,
    'Their answer is their plan ("skip" or an empty answer means they have none). Then do the work the way you judge best; their plan is input, not an order.',
    'When the work is done, compare in two to four lines: what in their plan matched what you did, what you did differently, and why. The journey-lessons:lesson skill records this comparison.',
  ].join('\n')
}

export function runSessionStart(input = readHookInput(), cfg = loadConfig()) {
  if (!cfg.thinkFirst) return null
  const project = loadProjectConfig(input.cwd || process.cwd())
  if (!project.enabled) return null
  return { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: thinkFirstNote(project.language ?? cfg.language) } }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  runHook(() => runSessionStart())
}
