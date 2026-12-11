import assert from 'node:assert/strict'
import { webcrypto } from 'node:crypto'
import { test } from 'node:test'
import {
  decodePublicKey,
  encodePublicKey,
  generateLessonKey,
  isSealed,
  keyId,
  openSealed,
  parseSealed,
  sealText,
} from './lib/sealed.mjs'

const c = /** @type {Crypto} */ (/** @type {unknown} */ (webcrypto))
const TEXT = JSON.stringify({ format: 'journey-lesson-pack', id: 'demo', note: 'Oʻzbekcha matn — ✓' })

test('sealed: the app key opens what the plugin sealed', async () => {
  const k = await generateLessonKey(c)
  assert.match(k.publicKey, /^jlk1_[A-Za-z0-9_-]{87}$/)
  assert.match(k.id, /^[0-9a-f]{16}$/)
  assert.equal(await keyId(c, /** @type {Uint8Array} */ (decodePublicKey(k.publicKey))), k.id)

  const file = await sealText(c, `  ${k.publicKey}\n`, TEXT)
  assert.ok(isSealed(file))
  assert.ok(!file.includes('demo') && !file.includes('journey-lesson-pack'), 'nothing of the pack is readable')
  const p = parseSealed(file)
  assert.ok(p.ok)
  assert.equal(p.envelope.kid, k.id)
  assert.equal(await openSealed(c, k.privateJwk, p.envelope), TEXT)

  const again = parseSealed(await sealText(c, k.publicKey, TEXT))
  assert.ok(again.ok)
  assert.notEqual(again.envelope.epk, p.envelope.epk, 'a fresh ephemeral key every time')
  assert.notEqual(again.envelope.ct, p.envelope.ct)
})

test('sealed: another key or a changed file cannot be opened', async () => {
  const k = await generateLessonKey(c)
  const other = await generateLessonKey(c)
  const p = parseSealed(await sealText(c, k.publicKey, TEXT))
  assert.ok(p.ok)
  await assert.rejects(openSealed(c, other.privateJwk, p.envelope), /wrong key/)

  const ct = p.envelope.ct
  const flipped = (ct[5] === 'A' ? 'B' : 'A')
  await assert.rejects(openSealed(c, k.privateJwk, { ...p.envelope, ct: ct.slice(0, 5) + flipped + ct.slice(6) }), /wrong key|changed/)
  await assert.rejects(openSealed(c, k.privateJwk, { ...p.envelope, kid: '0000000000000000' }), /changed/, 'header is authenticated')
})

test('sealed: key strings and file headers are checked', async () => {
  const k = await generateLessonKey(c)
  const raw = decodePublicKey(k.publicKey)
  assert.ok(raw && raw.length === 65)
  assert.equal(encodePublicKey(raw), k.publicKey)
  for (const bad of ['', 'jl_abc', 'jlk1_', 'jlk1_!!!', k.publicKey.slice(0, -4), 42, null]) assert.equal(decodePublicKey(bad), null, String(bad))
  await assert.rejects(sealText(c, 'jl_token', TEXT), /not a Journey key/)

  assert.equal(isSealed(TEXT), false)
  assert.deepEqual(parseSealed('nope'), { ok: false, error: 'not JSON' })
  assert.equal(parseSealed(TEXT).ok, false)
  assert.deepEqual(parseSealed('{"format":"journey-lesson-sealed","version":2}'), { ok: false, error: 'unsupported version 2' })
  assert.deepEqual(parseSealed('{"format":"journey-lesson-sealed","version":1,"kid":"a","epk":"b","iv":"c"}'), { ok: false, error: 'missing ct' })
})
