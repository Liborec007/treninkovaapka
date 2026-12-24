// Záloha je zašifrovaná už v telefonu. Server vidí jen změť bajtů, klíč je odvozený z kódu.
import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate'

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ' // bez I, L, O, U, aby se nepletly
const LENGTH = 20 // 100 bitů náhody

export function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(LENGTH))
  return Array.from(bytes, (b) => ALPHABET[b & 31]).join('')
}

export const formatCode = (code) => code.match(/.{1,4}/g).join('-')

// Kód se pozná i uvnitř odkazu nebo zprávy, se kterou se zkopíroval
export function parseCode(input) {
  const text = String(input || '').toUpperCase()
  const inside = [...(text.match(/[0-9A-Z]{4}(?:-[0-9A-Z]{4}){4}(?![0-9A-Z])/g) || []), ...(text.match(/[0-9A-Z]{20}(?![0-9A-Z])/g) || [])]
  for (const t of /[./:@]/.test(text) ? inside : [text, ...inside]) {
    const c = t.replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, '')
    if (c.length === LENGTH && [...c].every((ch) => ALPHABET.includes(ch))) return c
  }
  return null
}

async function derive(code, use = '') {
  const base = await crypto.subtle.importKey('raw', strToU8(code), 'HKDF', false, ['deriveBits', 'deriveKey'])
  const params = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: strToU8('treninkovaapka.cz/zaloha/v1'), info: strToU8(info) })
  const idBits = await crypto.subtle.deriveBits(params(use + 'id'), base, 256)
  const key = await crypto.subtle.deriveKey(params(use + 'klic'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
  return { id: Array.from(new Uint8Array(idBits), (b) => b.toString(16).padStart(2, '0')).join(''), key }
}

const cache = new Map()
export const deriveCached = (code) => {
  if (!cache.has(code)) cache.set(code, derive(code))
  return cache.get(code)
}

// Schránka na data z hodinek má z téhož kódu jiný klíč než záloha
const boxes = new Map()
export const boxCached = (code) => {
  if (!boxes.has(code)) boxes.set(code, derive(code, 'schranka/'))
  return boxes.get(code)
}

export async function encrypt(key, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const plain = deflateSync(strToU8(JSON.stringify(data)), { level: 9 })
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain))
  const out = new Uint8Array(1 + 12 + body.length)
  out[0] = 1
  out.set(iv, 1)
  out.set(body, 13)
  return out
}

export async function decrypt(key, bytes) {
  if (bytes[0] !== 1) throw new Error('Neznámá verze zálohy')
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(1, 13) }, key, bytes.slice(13))
  return JSON.parse(strFromU8(inflateSync(new Uint8Array(plain))))
}
