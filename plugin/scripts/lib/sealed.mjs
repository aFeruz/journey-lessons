// Sealed lesson files (*.journey): a lesson pack encrypted for one Journey app.
//
// The Journey app makes a key pair and shows the public half as a "Journey key" (jlk1_…). The plugin seals
// each pack with it; only the app, which keeps the private half, can open the file. The plugin itself cannot
// read a sealed file back.
//
// Scheme (ECIES-style, WebCrypto only, works in Node 18+ and browsers):
//   ephemeral ECDH P-256 key → shared secret with the Journey key → HKDF-SHA-256 (salt = ephemeral public key)
//   → AES-256-GCM. The header (format, version, kid, epk) is bound as additional authenticated data.
//
// This file is shared with the Journey app (copied by its `npm run lessons:vendor`): no Node-only imports.
// Every function takes a WebCrypto `Crypto` object: Node passes `webcrypto` (node:crypto), browsers `crypto`.

export const SEALED_FORMAT = 'journey-lesson-sealed'
export const SEALED_VERSION = 1
export const KEY_PREFIX = 'jlk1_'
export const SEALED_EXT = '.journey'

const CURVE = /** @type {const} */ ({ name: 'ECDH', namedCurve: 'P-256' })
const INFO = 'journey-lesson-sealed v1'
const enc = new TextEncoder()

/** @param {Uint8Array} bytes */
export function toB64url(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** @param {string} text @returns {Uint8Array | null} */
export function fromB64url(text) {
  if (typeof text !== 'string' || !/^[A-Za-z0-9_-]*$/.test(text)) return null
  try {
    const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4))
    const out = new Uint8Array(s.length)
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
    return out
  } catch {
    return null
  }
}

/** Copy into a plain ArrayBuffer: WebCrypto in some test realms rejects views from another realm. */
const buf = (/** @type {Uint8Array} */ u) => u.slice().buffer

/** @param {Uint8Array} raw 65-byte uncompressed P-256 point */
export function encodePublicKey(raw) {
  return KEY_PREFIX + toB64url(raw)
}

/**
 * The raw public key from a "Journey key" string, or null when it is not one.
 * @param {unknown} text
 * @returns {Uint8Array | null}
 */
export function decodePublicKey(text) {
  if (typeof text !== 'string') return null
  const t = text.trim()
  if (!t.startsWith(KEY_PREFIX)) return null
  const raw = fromB64url(t.slice(KEY_PREFIX.length))
  return raw && raw.length === 65 && raw[0] === 4 ? raw : null
}

/** Short id of a public key (first 8 bytes of its SHA-256, hex). @param {Crypto} c @param {Uint8Array} raw */
export async function keyId(c, raw) {
  const h = new Uint8Array(await c.subtle.digest('SHA-256', buf(raw)))
  return [...h.subarray(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * A new key pair for the Journey app.
 * @param {Crypto} c
 * @returns {Promise<{id: string, publicKey: string, privateJwk: JsonWebKey}>}
 */
export async function generateLessonKey(c) {
  const pair = /** @type {CryptoKeyPair} */ (await c.subtle.generateKey(CURVE, true, ['deriveBits']))
  const raw = new Uint8Array(await c.subtle.exportKey('raw', pair.publicKey))
  return { id: await keyId(c, raw), publicKey: encodePublicKey(raw), privateJwk: await c.subtle.exportKey('jwk', pair.privateKey) }
}

/** @param {string} kid @param {string} epk */
const aad = (kid, epk) => enc.encode(`${SEALED_FORMAT}:${SEALED_VERSION}:${kid}:${epk}`)

/**
 * @param {SubtleCrypto} subtle @param {CryptoKey} privateKey @param {CryptoKey} publicKey @param {Uint8Array} salt
 * @param {KeyUsage} usage
 */
async function aesKey(subtle, privateKey, publicKey, salt, usage) {
  const secret = await subtle.deriveBits({ name: 'ECDH', public: publicKey }, privateKey, 256)
  const hkdf = await subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey'])
  return subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: buf(salt), info: buf(enc.encode(INFO)) },
    hkdf,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage],
  )
}

/**
 * @typedef {{format: 'journey-lesson-sealed', version: 1, alg: string, kid: string, epk: string, iv: string, ct: string}} SealedEnvelope
 */

/**
 * Encrypt `plaintext` (the pack JSON) for the holder of `journeyKey`.
 * @param {Crypto} c @param {string} journeyKey "jlk1_…" @param {string} plaintext
 * @returns {Promise<string>} the sealed file content (one line of JSON)
 */
export async function sealText(c, journeyKey, plaintext) {
  const subtle = c.subtle
  const raw = decodePublicKey(journeyKey)
  if (!raw) throw new Error('not a Journey key (expected jlk1_…)')
  const recipient = await subtle.importKey('raw', buf(raw), CURVE, false, [])
  const eph = /** @type {CryptoKeyPair} */ (await subtle.generateKey(CURVE, true, ['deriveBits']))
  const epkRaw = new Uint8Array(await subtle.exportKey('raw', eph.publicKey))
  const kid = await keyId(c, raw)
  const epk = toB64url(epkRaw)
  const iv = c.getRandomValues(new Uint8Array(12))
  const key = await aesKey(subtle, eph.privateKey, recipient, epkRaw, 'encrypt')
  const ct = new Uint8Array(
    await subtle.encrypt({ name: 'AES-GCM', iv: buf(iv), additionalData: buf(aad(kid, epk)) }, key, buf(enc.encode(plaintext))),
  )
  /** @type {SealedEnvelope} */
  const env = { format: SEALED_FORMAT, version: SEALED_VERSION, alg: 'ECDH-P256+HKDF-SHA256+A256GCM', kid, epk, iv: toB64url(iv), ct: toB64url(ct) }
  return JSON.stringify(env) + '\n'
}

/**
 * Parse a sealed file. Never throws.
 * @param {string} text
 * @returns {{ok: true, envelope: SealedEnvelope} | {ok: false, error: string}}
 */
export function parseSealed(text) {
  let j
  try {
    j = JSON.parse(String(text).replace(/^﻿/, ''))
  } catch {
    return { ok: false, error: 'not JSON' }
  }
  if (!j || j.format !== SEALED_FORMAT) return { ok: false, error: 'not a sealed lesson file' }
  if (j.version !== SEALED_VERSION) return { ok: false, error: `unsupported version ${j.version}` }
  for (const f of ['kid', 'epk', 'iv', 'ct']) if (typeof j[f] !== 'string' || !j[f]) return { ok: false, error: `missing ${f}` }
  return { ok: true, envelope: j }
}

/** Is this text a sealed lesson file (by its header)? @param {string} text */
export function isSealed(text) {
  return /^\s*\{\s*"format"\s*:\s*"journey-lesson-sealed"/.test(String(text).replace(/^﻿/, ''))
}

/**
 * Decrypt a sealed envelope with the app's private key. Throws when the key does not match or the file was changed.
 * @param {Crypto} c @param {JsonWebKey} privateJwk @param {SealedEnvelope} env
 * @returns {Promise<string>} the pack JSON
 */
export async function openSealed(c, privateJwk, env) {
  const subtle = c.subtle
  const epkRaw = fromB64url(env.epk)
  const iv = fromB64url(env.iv)
  const ct = fromB64url(env.ct)
  if (!epkRaw || epkRaw.length !== 65 || !iv || iv.length !== 12 || !ct) throw new Error('damaged sealed file')
  const priv = await subtle.importKey('jwk', privateJwk, CURVE, false, ['deriveBits'])
  const eph = await subtle.importKey('raw', buf(epkRaw), CURVE, false, [])
  const key = await aesKey(subtle, priv, eph, epkRaw, 'decrypt')
  try {
    const pt = await subtle.decrypt({ name: 'AES-GCM', iv: buf(iv), additionalData: buf(aad(env.kid, env.epk)) }, key, buf(ct))
    return new TextDecoder().decode(pt)
  } catch {
    throw new Error('cannot open: wrong key or the file was changed')
  }
}
