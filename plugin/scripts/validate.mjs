#!/usr/bin/env node
// Validate a lesson pack by hand. CLI: node validate.mjs <pack.journey.json>
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { packStats, parsePack } from './lib/lesson-pack.mjs'

function main(argv) {
  if (!argv[0]) {
    console.error('usage: node validate.mjs <pack.journey.json>')
    return 2
  }
  const r = parsePack(fs.readFileSync(argv[0], 'utf8'))
  for (const e of r.errors) console.log(`ERROR   ${e}`)
  for (const w of r.warnings) console.log(`WARNING ${w}`)
  if (r.ok) console.log(`OK ${JSON.stringify(packStats(r.pack))}`)
  return r.ok ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2))
}
