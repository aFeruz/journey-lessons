#!/usr/bin/env node
// Sends lesson packs to a Journey server (POST /api/lessons/upload with a personal "jl_…" token).
// Network problems put the pack into the outbox; the SessionStart hook retries later.
// CLI: node upload.mjs <pack.journey.json>
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig } from './lib/config.mjs'
import { parsePack } from './lib/lesson-pack.mjs'
import { dequeue, enqueue, queued, readJson, writeJsonAtomic } from './lib/state.mjs'

export const PLUGIN_VERSION = '1.0.0'
const KNOWLEDGE_MAX_AGE_MS = 7 * 86_400_000

/**
 * @typedef {{status: 'sent' | 'queued' | 'unauthorized' | 'rejected' | 'disabled', http?: number, detail?: string}} UploadResult
 */

/** @param {ReturnType<typeof loadConfig>} cfg */
export function uploadEnabled(cfg) {
  return Boolean(cfg.journeyUrl && cfg.token)
}

/**
 * @param {ReturnType<typeof loadConfig>} cfg
 * @param {{id: string}} pack a valid pack
 * @param {{fetchImpl?: typeof fetch, timeoutMs?: number, queue?: boolean}} [opts]
 * @returns {Promise<UploadResult>}
 */
export async function uploadPack(cfg, pack, opts = {}) {
  const { fetchImpl = fetch, timeoutMs = 20_000, queue = true } = opts
  if (!uploadEnabled(cfg)) return { status: 'disabled' }
  let res
  try {
    res = await fetchImpl(`${cfg.journeyUrl}/api/lessons/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        'Content-Type': 'application/json',
        'X-Journey-Lessons': PLUGIN_VERSION,
      },
      body: JSON.stringify(pack),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (e) {
    if (queue) enqueue(cfg.dataDir, pack)
    return { status: 'queued', detail: e instanceof Error ? e.message : String(e) }
  }
  if (res.ok) return { status: 'sent', http: res.status }
  const detail = await problemDetail(res)
  if (res.status === 401 || res.status === 403) return { status: 'unauthorized', http: res.status, detail }
  if (res.status === 429 || res.status >= 500) {
    if (queue) enqueue(cfg.dataDir, pack)
    return { status: 'queued', http: res.status, detail }
  }
  return { status: 'rejected', http: res.status, detail }
}

/** @param {Response} res */
async function problemDetail(res) {
  try {
    const text = await res.text()
    try {
      const j = JSON.parse(text)
      return String(j.detail ?? j.message ?? j.title ?? text).slice(0, 300)
    } catch {
      return text.slice(0, 300)
    }
  } catch {
    return `HTTP ${res.status}`
  }
}

/**
 * Retry queued packs. Stops at the first auth error (the token will not fix itself).
 * @param {ReturnType<typeof loadConfig>} cfg
 * @param {{fetchImpl?: typeof fetch, timeoutMs?: number}} [opts]
 */
export async function flushOutbox(cfg, opts = {}) {
  const result = { sent: 0, left: 0, rejected: 0 }
  if (!uploadEnabled(cfg)) return { ...result, left: queued(cfg.dataDir).length }
  const list = queued(cfg.dataDir)
  for (let i = 0; i < list.length; i++) {
    const { pack } = list[i]
    const r = await uploadPack(cfg, pack, { ...opts, queue: false })
    if (r.status === 'sent') {
      dequeue(cfg.dataDir, pack.id)
      result.sent++
    } else if (r.status === 'rejected') {
      dequeue(cfg.dataDir, pack.id) // the server will never accept it; the local copy stays in output_dir
      result.rejected++
    } else {
      result.left += list.length - i
      break
    }
  }
  return result
}

/** @param {string} dataDir */
export function knowledgeIndexPath(dataDir) {
  return path.join(dataDir, 'journey-knowledge.tsv')
}

/**
 * Download the Journey knowledge index (topic, slug, question) once a week, so the lesson skill can link
 * topics to existing Journey questions.
 * @param {ReturnType<typeof loadConfig>} cfg
 * @param {{fetchImpl?: typeof fetch, timeoutMs?: number, now?: number, force?: boolean}} [opts]
 * @returns {Promise<'fresh' | 'updated' | 'disabled' | 'failed'>}
 */
export async function refreshKnowledgeIndex(cfg, opts = {}) {
  const { fetchImpl = fetch, timeoutMs = 10_000, now = Date.now(), force = false } = opts
  if (!uploadEnabled(cfg)) return 'disabled'
  const metaFile = path.join(cfg.dataDir, 'journey-knowledge.meta.json')
  const meta = readJson(metaFile, null)
  if (!force && meta && now - Date.parse(meta.fetchedAt) < KNOWLEDGE_MAX_AGE_MS && fs.existsSync(knowledgeIndexPath(cfg.dataDir))) {
    return 'fresh'
  }
  try {
    const res = await fetchImpl(`${cfg.journeyUrl}/api/lessons/knowledge-index`, {
      headers: { Authorization: `Bearer ${cfg.token}`, 'X-Journey-Lessons': PLUGIN_VERSION },
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) return 'failed'
    const text = await res.text()
    fs.mkdirSync(cfg.dataDir, { recursive: true })
    fs.writeFileSync(knowledgeIndexPath(cfg.dataDir), text)
    writeJsonAtomic(metaFile, { fetchedAt: new Date(now).toISOString(), url: cfg.journeyUrl })
    return 'updated'
  } catch {
    return 'failed'
  }
}

async function main(argv) {
  const file = argv[0]
  if (!file) {
    console.error('usage: node upload.mjs <pack.journey.json>')
    return 2
  }
  const r = parsePack(fs.readFileSync(file, 'utf8'))
  if (!r.ok) {
    console.error('invalid lesson pack:\n- ' + r.errors.join('\n- '))
    return 1
  }
  const cfg = loadConfig()
  if (!uploadEnabled(cfg)) {
    console.error('upload is not configured: set journey_url and journey_token (/plugin configure journey-lessons@journey-lessons)')
    return 1
  }
  const res = await uploadPack(cfg, r.pack)
  console.log(JSON.stringify(res))
  return res.status === 'sent' ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code })
}
