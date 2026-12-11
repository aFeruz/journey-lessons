import assert from 'node:assert/strict'
import fs from 'node:fs'
import { test } from 'node:test'
import { AGENT, SKILL, buildAgent } from './build-agent.mjs'

const lf = (/** @type {string} */ p) => fs.readFileSync(p, 'utf8').replace(/\r\n/g, '\n')

test('lesson-writer agent is the current copy of the skill format and rules', () => {
  const skill = lf(SKILL)
  assert.equal(lf(AGENT), buildAgent(skill), 'run: npm run build:agent')
  const agent = lf(AGENT)
  for (const h of ['## Format (v1)', '## Writing rules', '### Size', '### Grounding', '## Language guide']) assert.ok(agent.includes(h), h)
  assert.match(agent, /^---\nname: lesson-writer\n/)
  // the agent gets a brief, not the session: nothing in it may point at the conversation or at user_config
  assert.doesNotMatch(agent.slice(0, agent.indexOf('## Format (v1)')), /\$\{user_config/)
})

test('skill hands the pack to the writer agent only for a cheaper model', () => {
  const skill = lf(SKILL)
  assert.match(skill, /Writer model `sonnet` or `haiku`.*journey-lessons:lesson-writer/s)
  assert.match(skill, /size `\$\{user_config\.lesson_size\}`/)
})

test('explore skill routes to the lesson skill, which knows the sources', () => {
  const explore = fs.readFileSync(new URL('../skills/explore/SKILL.md', import.meta.url), 'utf8')
  assert.match(explore, /journey-lessons:lesson.*--explore \$ARGUMENTS/)
  const skill = lf(SKILL)
  for (const src of ['--since <ref>', '--explore <path>']) assert.ok(skill.includes(`**\`${src}\`**`), src)
  assert.match(lf(AGENT), /"kind": "BUG"/, 'the writer agent knows the BUG kind')
})
