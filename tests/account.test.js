import test from 'node:test'
import assert from 'node:assert/strict'
import { credentials, normEmail, userId, validEmail } from '../lib/account.js'

process.env.SYNC_MEMORY = '1'
const { createUser, findUser, checkAuth, checkProof, replaceCredentials, deleteUser } = await import('../lib/server/users.js')
const A = 'a'.repeat(64)
const B = 'b'.repeat(64)
const cred = { salt: 'x', auth: A, wrapped: 'w1' }

test('e-mail: velikost písmen a mezery nehrají roli', async () => {
  assert.equal(normEmail('  Libor@Seznam.CZ '), 'libor@seznam.cz')
  assert.equal(await userId('Libor@Seznam.cz'), await userId(' libor@seznam.cz'))
  assert.notEqual(await userId('a@b.cz'), await userId('b@b.cz'))
  assert.ok(validEmail('a@b.cz'))
  for (const bad of ['', 'a', 'a@b', 'a b@c.cz', '@c.cz']) assert.ok(!validEmail(bad), bad)
})

test('server nikdy nevidí heslo ani kód', async () => {
  const c = await credentials('tajneheslo', 'ABCDEFGHJKMNPQRSTVWX')
  const sent = JSON.stringify(c)
  assert.ok(!sent.includes('tajneheslo') && !sent.includes('ABCDEFGH'))
  assert.match(c.auth, /^[0-9a-f]{64}$/)
  assert.match(c.salt, /^[A-Za-z0-9+/=]{24}$/)
  assert.match(c.wrapped, /^[A-Za-z0-9+/=]{40,200}$/)
  assert.notEqual((await credentials('tajneheslo', 'ABCDEFGHJKMNPQRSTVWX')).auth, c.auth)
})

test('účet: založení, kontrola hesla, dvojí registrace, obnova, smazání', async () => {
  assert.equal(await createUser('u1', cred, B), true)
  assert.equal(await createUser('u1', cred, B), false)
  let u = await findUser('u1')
  assert.ok(checkAuth(u, A) && !checkAuth(u, B))
  assert.ok(checkProof(u, B) && !checkProof(u, A))
  assert.ok(!JSON.stringify(u).includes(A) && !JSON.stringify(u).includes(B))
  assert.equal(await replaceCredentials('u1', u, { ...cred, auth: B, wrapped: 'w2' }), true)
  assert.equal(await replaceCredentials('u1', u, cred), false) // starý etag už neprojde
  u = await findUser('u1')
  assert.ok(checkAuth(u, B) && !checkAuth(u, A) && checkProof(u, B) && u.wrapped === 'w2')
  await deleteUser('u1')
  assert.equal(await findUser('u1'), null)
})

test('větší záloha jde přepsat i podruhé (úložiště ji vrací se slabým otiskem)', async () => {
  const { load, remove, save } = await import('../lib/server/backup.js')
  const body = new Uint8Array(5000).fill(1)
  assert.equal(await save('zkouska', body, null), true)
  const { etag } = await load('zkouska')
  assert.ok(!etag.startsWith('W/'))
  assert.equal(await save('zkouska', body, etag), true)
  assert.equal(await save('zkouska', body, etag), false, 'starý otisk už neplatí')
  await remove('zkouska')
})
