import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { load, remove, save } from './backup.js'

const dir = (id) => `user/${id}.json`

const lock = (secret) => {
  const salt = randomBytes(16)
  return { s: salt.toString('hex'), h: scryptSync(secret, salt, 32).toString('hex') }
}
const opens = (secret, l) => timingSafeEqual(scryptSync(secret, Buffer.from(l.s, 'hex'), 32), Buffer.from(l.h, 'hex'))

export async function findUser(id) {
  const found = await load(dir(id))
  return found ? { etag: found.etag, ...JSON.parse(Buffer.from(found.body).toString()) } : null
}

const record = ({ salt, auth, wrapped }, recovery, created) => ({ v: 1, salt, auth: lock(auth), wrapped, recovery, created })
const write = (id, data, etag) => save(dir(id), Buffer.from(JSON.stringify(data)), etag)

export const createUser = (id, cred, proof) => write(id, record(cred, lock(proof), Date.now()), null)
export const replaceCredentials = (id, user, cred) => write(id, record(cred, user.recovery, user.created), user.etag)
export const deleteUser = (id) => remove(dir(id))
export const checkAuth = (user, auth) => opens(auth, user.auth)
export const checkProof = (user, proof) => opens(proof, user.recovery)
