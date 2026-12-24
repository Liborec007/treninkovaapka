'use client'
// Účet: e-mail a heslo. Heslo ani e-mail telefon neopouštějí v čitelné podobě.
// Z hesla se v telefonu spočítá (1) důkaz pro server a (2) klíč, kterým je zamčený kód k záloze.
import { strFromU8, strToU8 } from 'fflate'
import { SITE } from './native.js'
import { newCode, parseCode } from './crypto.js'
import { connectCode, deleteBackup, syncNow } from './sync.js'
import { getState, resetAll, setState, setSync } from './store.js'

const ITERATIONS = 600_000
const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
const b64 = (u8) => btoa(String.fromCharCode(...u8))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export const normEmail = (e) => String(e || '').trim().toLowerCase()
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normEmail(e))
export const MIN_PASSWORD = 8

export const userId = async (email) => hex(await crypto.subtle.digest('SHA-256', strToU8(`treninkovaapka.cz/ucet|${normEmail(email)}`)))

async function stretch(password, salt) {
  const base = await crypto.subtle.importKey('raw', strToU8(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: ITERATIONS }, base, 512))
  const key = await crypto.subtle.importKey('raw', bits.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt'])
  return { auth: hex(bits.slice(0, 32)), key }
}

async function wrap(key, code) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, strToU8(code)))
  return b64(new Uint8Array([...iv, ...body]))
}
async function unwrap(key, wrapped) {
  const raw = unb64(wrapped)
  return strFromU8(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12))))
}

// Důkaz, že člověk zná záchranný kód, aniž by ho poslal
const proofOf = async (code) => hex(await crypto.subtle.digest('SHA-256', strToU8(`treninkovaapka.cz/obnova|${code}`)))

const newSalt = () => b64(crypto.getRandomValues(new Uint8Array(16)))

export async function credentials(password, code) {
  const salt = newSalt()
  const { auth, key } = await stretch(password, salt)
  return { salt, auth, wrapped: await wrap(key, code) }
}

async function call(body) {
  try {
    const res = await fetch(`${SITE}/api/account`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json().catch(() => ({}))
    return res.ok ? { ok: true, ...data } : { error: data.error || (res.status === 429 ? 'limit' : 'server') }
  } catch {
    return { error: 'offline' }
  }
}

const signIn = (code, email) => setSync({ ...(getState().sync || {}), code, email: normEmail(email), at: getState().sync?.at || null, error: null })

export async function register(email, password) {
  const code = newCode()
  const user = await userId(email)
  const res = await call({ action: 'register', user, ...(await credentials(password, code)), proof: await proofOf(code) })
  if (res.error) return res
  signIn(code, email)
  await syncNow()
  return { ok: true, code }
}

export async function login(email, password) {
  const user = await userId(email)
  const found = await call({ action: 'salt', user })
  if (found.error) return found
  const { auth, key } = await stretch(password, found.salt)
  const res = await call({ action: 'login', user, auth })
  if (res.error) return res
  return { ok: true, code: await unwrap(key, res.wrapped) }
}

// Připojí účet k tomuhle telefonu. keepLocal = přidat k účtu to, co tu bylo zapsané bez něj
export async function attach(code, email, { keepLocal }) {
  const result = await connectCode(code, { replace: !keepLocal })
  if (result !== 'ok') return { error: result === 'offline' ? 'offline' : 'server' }
  signIn(code, email)
  setState({ onboarded: true })
  return { ok: true }
}

export async function recover(email, codeInput, password) {
  const code = parseCode(codeInput)
  if (!code) return { error: 'code' }
  const user = await userId(email)
  const res = await call({ action: 'recover', user, proof: await proofOf(code), ...(await credentials(password, code)) })
  return res.error ? res : { ok: true, code }
}

export async function changePassword(oldPassword, password) {
  const { sync } = getState()
  const user = await userId(sync.email)
  const found = await call({ action: 'salt', user })
  if (found.error) return found
  const { auth } = await stretch(oldPassword, found.salt)
  const next = await credentials(password, sync.code)
  return call({ action: 'change', user, auth, next })
}

// Odhlášení smaže data z telefonu, proto nejdřív počká na zálohu
export async function logout({ force = false } = {}) {
  const result = await syncNow()
  if (result !== 'ok' && !force) return { error: result }
  resetAll()
  return { ok: true }
}

export async function deleteAccount(password) {
  const { sync } = getState()
  const user = await userId(sync.email)
  const found = await call({ action: 'salt', user })
  if (found.error) return found
  const { auth } = await stretch(password, found.salt)
  const res = await call({ action: 'delete', user, auth })
  if (res.error) return res
  const gone = await deleteBackup()
  setSync(null)
  return gone === 'ok' ? { ok: true } : { error: gone }
}

export const ACCOUNT_ERRORS = {
  exists: 'Na tenhle e-mail už účet je. Přihlas se.',
  none: 'Na tenhle e-mail tu účet není. Zkontroluj ho, nebo se zaregistruj.',
  password: 'Heslo nesedí.',
  proof: 'E-mail a záchranný kód k sobě nepatří.',
  code: 'Záchranný kód má 20 znaků. Zkontroluj, jestli je opsaný celý.',
  limit: 'Moc pokusů za sebou. Zkus to za čtvrt hodiny.',
  offline: 'Nejde se připojit. Zkontroluj internet a zkus to znovu.',
  off: 'Účty teď nejdou použít. Appka funguje i bez přihlášení.',
  server: 'Server neodpovídá. Zkus to za chvíli.',
}
