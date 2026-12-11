#!/usr/bin/env node
// SessionStart hook: clean old session files, retry queued uploads, refresh the Journey knowledge index.
// Does nothing on the network unless journey_url and journey_token are configured.
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig } from './lib/config.mjs'
import { readHookInput, runHook } from './lib/hookio.mjs'
import { t } from './lib/i18n.mjs'
import { cleanupSessions } from './lib/state.mjs'
import { flushOutbox, refreshKnowledgeIndex, uploadEnabled } from './upload.mjs'

/** @param {ReturnType<typeof loadConfig>} cfg @param {{fetchImpl?: typeof fetch}} [opts] */
export async function runSessionStart(cfg, opts = {}) {
  cleanupSessions(cfg.dataDir)
  if (!uploadEnabled(cfg)) return null
  const [flushed] = await Promise.all([
    flushOutbox(cfg, { ...opts, timeoutMs: 8_000 }),
    refreshKnowledgeIndex(cfg, { ...opts, timeoutMs: 8_000 }),
  ])
  return flushed.sent > 0 ? { systemMessage: t(cfg.language).hook.flushed(flushed.sent) } : null
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  readHookInput()
  runHook(() => runSessionStart(loadConfig()))
}
