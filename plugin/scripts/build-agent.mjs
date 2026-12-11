#!/usr/bin/env node
// Builds agents/lesson-writer.md from skills/lesson/SKILL.md, so the format and the writing rules live in one
// place (the skill) and the writer agent — which cannot open the skill's files — carries an exact copy.
//   node plugin/scripts/build-agent.mjs          write the file
//   node plugin/scripts/build-agent.mjs --check  exit 1 when the file is out of date
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
export const SKILL = path.join(ROOT, 'skills', 'lesson', 'SKILL.md')
export const AGENT = path.join(ROOT, 'agents', 'lesson-writer.md')
const FROM = '\n## Format (v1)\n'

const HEADER = `---
name: lesson-writer
description: Writes a journey-lessons lesson pack from a brief of session facts. Started by the journey-lessons:lesson skill when a cheaper writer model is configured.
model: sonnet
tools: Read, Write, Edit
---

<!-- Generated from skills/lesson/SKILL.md by scripts/build-agent.mjs. Edit the skill, then run the script. -->

# Lesson writer

You receive a **brief**: the facts of a coding session (decisions with reasons, problems with exact error text, verifications, evidence), the topics, the lesson language and size, the pack id, revision and timestamps, and the file path to write. Turn it into a **lesson** the developer studies later, so they can own and defend this change in a code review or a job interview.

## Steps

1. **Items.** Write the timeline, topic explanations, items and words by the **Writing rules** and the **Language guide** below, in the shape of **Format**. The brief is your only source for what happened: WHY, PROBLEM and VERIFY items use its facts and carry its \`evidence\`; where it lacks a fact, write fewer items of that category.
   Done when the pack meets every count in the size and category tables for the brief's size.

2. **Write.** Save the pack with the Write tool at the path the brief names. A hook validates it and reports back. If it reports problems, fix every one and write the file again.
   Done when the hook reports the pack as valid.

3. **Report** in three lines: the pack id, the number of items, and the hook's line saying where the lesson was saved.
`

/** @param {string} skillText */
export function buildAgent(skillText) {
  const text = skillText.replace(/\r\n/g, '\n')
  const at = text.indexOf(FROM)
  if (at < 0) throw new Error('SKILL.md has no "## Format (v1)" section')
  return HEADER + text.slice(at).trimEnd() + '\n'
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const want = buildAgent(fs.readFileSync(SKILL, 'utf8'))
  if (process.argv.includes('--check')) {
    const have = fs.existsSync(AGENT) ? fs.readFileSync(AGENT, 'utf8').replace(/\r\n/g, '\n') : ''
    if (have !== want) {
      console.error('agents/lesson-writer.md is out of date: run node plugin/scripts/build-agent.mjs')
      process.exitCode = 1
    }
  } else {
    fs.mkdirSync(path.dirname(AGENT), { recursive: true })
    fs.writeFileSync(AGENT, want)
    console.log(`wrote ${path.relative(process.cwd(), AGENT)}`)
  }
}
