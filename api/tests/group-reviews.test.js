// Reviews of the group's members (issue #11): GET /api/groups/:id/reviews.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import process from 'node:process'
import { randomBytes } from 'node:crypto'

process.env.JWT_SECRET ??= randomBytes(48).toString('base64')

const { default: app } = await import('../app.js')
const { pool } = await import('../models/db.js')

const DOMAIN = '@group-reviews-test.example'
const PASSWORD = 'group reviews password'
const run = randomBytes(3).toString('hex')
let server
let base
let seq = 0
let movies
let A, B, C, publicId, privateId

const call = async (method, path, { body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const newUser = async (name) => {
  seq += 1
  const nickname = `${name}${seq}_${run}`
  const res = await call('POST', '/api/auth/register', {
    body: { email: `${name}${seq}-${run}${DOMAIN}`, nickname, password: PASSWORD },
  })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return { id: res.body.user.id, token: res.body.token, nickname }
}

const createGroup = async (owner, visibility) => {
  const res = await call('POST', '/api/groups', {
    token: owner.token,
    body: { name: `Reviews ${run} ${++seq}`, visibility },
  })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return res.body.group.id
}

const review = async (user, movieId, rating, comment) => {
  const res = await call('POST', `/api/movies/${movieId}/reviews`, { token: user.token, body: { rating, comment } })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  return res.body.id
}

const reviewsOf = (groupId, user, query = '') =>
  call('GET', `/api/groups/${groupId}/reviews${query}`, { token: user?.token })
const ids = (res) => res.body.items.map((item) => item.id)

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
  movies = (await pool.query('SELECT id, title, poster_path FROM movies ORDER BY id LIMIT 3')).rows
  assert.equal(movies.length, 3, 'the test database needs movies (npm run db:seed)')
  A = await newUser('gra')
  B = await newUser('grb')
  C = await newUser('grc')
  publicId = await createGroup(A, 'public')
  privateId = await createGroup(A, 'private')
  assert.equal((await call('POST', `/api/groups/${publicId}/join`, { token: B.token })).status, 201)
})

after(async () => {
  await pool.query('DELETE FROM reviews WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1)', [`%${DOMAIN}`])
  await pool.query('DELETE FROM users WHERE email LIKE $1', [`%${DOMAIN}`])
  server.close()
  await pool.end()
})

test('only members see the reviews, also in a public group', async () => {
  assert.equal((await reviewsOf(publicId, null)).status, 401)
  assert.equal((await reviewsOf(publicId, C)).status, 403)
  assert.equal((await reviewsOf(privateId, C)).status, 404, 'a private group is not revealed')
  assert.equal((await reviewsOf(2147483647, A)).status, 404)
  assert.equal((await reviewsOf('abc', A)).status, 400)
  const empty = await reviewsOf(privateId, A)
  assert.equal(empty.status, 200)
  assert.deepEqual(empty.body, { items: [], limit: 20, offset: 0 })
})

test('reviews of members newest first with author and movie; outsiders are left out; pages', async () => {
  const first = await review(A, movies[0].id, 4, 'Hyvä')
  const second = await review(B, movies[0].id, 2, null)
  const third = await review(B, movies[1].id, 5, 'Loistava')
  await review(C, movies[0].id, 1, 'En ole jäsen')

  const all = await reviewsOf(publicId, A)
  assert.deepEqual(ids(all), [third, second, first])
  const { created_at: createdAt, updated_at: updatedAt, ...newest } = all.body.items[0]
  assert.ok(createdAt && updatedAt)
  assert.deepEqual(newest, {
    id: third,
    rating: 5,
    comment: 'Loistava',
    author: { id: B.id, nickname: B.nickname },
    movie: { id: movies[1].id, title: movies[1].title, poster_path: movies[1].poster_path },
  })

  assert.deepEqual(ids(await reviewsOf(publicId, B, '?limit=2')), [third, second])
  assert.deepEqual(ids(await reviewsOf(publicId, B, '?limit=2&offset=2')), [first])
  assert.equal((await reviewsOf(publicId, B, '?limit=0')).status, 400)
})

test('reviews disappear from the group when the author leaves or deletes the account', async () => {
  const D = await newUser('grd')
  assert.equal((await call('POST', `/api/groups/${publicId}/join`, { token: D.token })).status, 201)
  const ofD = await review(D, movies[2].id, 3, 'Poistuva')
  assert.ok(ids(await reviewsOf(publicId, A)).includes(ofD))

  assert.equal((await call('DELETE', '/api/auth/me', { token: D.token, body: { password: PASSWORD } })).status, 204)
  assert.ok(!ids(await reviewsOf(publicId, A)).includes(ofD))
  await pool.query('DELETE FROM reviews WHERE id = $1', [ofD])

  assert.equal((await call('DELETE', `/api/groups/${publicId}/membership`, { token: B.token })).status, 204)
  assert.equal((await reviewsOf(publicId, B)).status, 403)
  const left = await reviewsOf(publicId, A)
  assert.ok(left.body.items.every((item) => item.author.id === A.id))
})
