// Types for sealed.mjs (shared with the Journey app).
export declare const SEALED_FORMAT: 'journey-lesson-sealed'
export declare const SEALED_VERSION: 1
export declare const KEY_PREFIX: 'jlk1_'
export declare const SEALED_EXT: '.journey'

export interface SealedEnvelope {
  format: 'journey-lesson-sealed'
  version: 1
  alg: string
  /** id of the Journey key the file was sealed for */
  kid: string
  epk: string
  iv: string
  ct: string
}

export declare function toB64url(bytes: Uint8Array): string
export declare function fromB64url(text: string): Uint8Array | null
export declare function encodePublicKey(raw: Uint8Array): string
export declare function decodePublicKey(text: unknown): Uint8Array | null
export declare function keyId(c: Crypto, raw: Uint8Array): Promise<string>
export declare function generateLessonKey(c: Crypto): Promise<{ id: string; publicKey: string; privateJwk: JsonWebKey }>
export declare function sealText(c: Crypto, journeyKey: string, plaintext: string): Promise<string>
export declare function parseSealed(text: string): { ok: true; envelope: SealedEnvelope } | { ok: false; error: string }
export declare function isSealed(text: string): boolean
export declare function openSealed(c: Crypto, privateJwk: JsonWebKey, env: SealedEnvelope): Promise<string>
