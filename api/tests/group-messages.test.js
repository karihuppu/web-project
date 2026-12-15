// Group chat (issue #12): GET and POST /api/groups/:id/messages.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import process from 'node:process'
import { randomBytes } from 'node:crypto'

process.env.JWT_SECRET ??= randomBytes(48).toString('base64')

const { default: app } = await import('../app.js')
const { pool } = await import('../models/db.js')

const DOMAIN = '@group-messages-test.example'
const PASSWORD = 'group messages password'
const run = randomBytes(3).toString('hex')
let server
let base
let seq = 0
let A, B, C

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

// Group created by owner; the other users are added by nickname (works for public and private).
const newGroup = async (owner, members = [], visibility = 'public') => {
  const res = await call('POST', '/api/groups', {
    token: owner.token,
    body: { name: `Chat ${run} ${++seq}`, visibility },
  })
  assert.equal(res.status, 201, JSON.stringify(res.body))
  const groupId = res.body.group.id
  for (const member of members) {
    const added = await call('POST', `/api/groups/${groupId}/members`, {
      token: owner.token,
      body: { nickname: member.nickname },
    })
    assert.equal(added.status, 201, JSON.stringify(added.body))
  }
  return groupId
}

const send = (groupId, user, body, extra = {}) =>
  call('POST', `/api/groups/${groupId}/messages`, { token: user?.token, body: { body, ...extra } })
const read = (groupId, user, query = '') =>
  call('GET', `/api/groups/${groupId}/messages${query}`, { token: user?.token })
const leave = (groupId, user) => call('DELETE', `/api/groups/${groupId}/membership`, { token: user.token })
const texts = (res) => res.body.items.map((m) => m.body)
const ids = (res) => res.body.items.map((m) => m.id)
const countIn = async (groupId) =>
  (await pool.query('SELECT count(*)::int AS n FROM group_messages WHERE group_id = $1', [groupId])).rows[0].n

before(async () => {
  server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  base = `http://127.0.0.1:${server.address().port}`
  A = await newUser('gma')
  B = await newUser('gmb')
  C = await newUser('gmc')
})

after(async () => {
  await pool.query('DELETE FROM users WHERE email LIKE $1', [`%${DOMAIN}`])
  server.close()
  await pool.end()
})

for (const visibility of ['public', 'private']) {
  test(`${visibility} group: members write and read; guests and outsiders cannot`, async () => {
    const groupId = await newGroup(A, [B], visibility)
    assert.deepEqual((await read(groupId, A)).body, { items: [], has_more: false })

    const sent = await send(groupId, A, '  Katsotaanko tänään joku elokuva?  ')
    assert.equal(sent.status, 201, JSON.stringify(sent.body))
    const { id, created_at: createdAt, ...rest } = sent.body
    assert.ok(id > 0)
    assert.ok(!Number.isNaN(Date.parse(createdAt)))
    assert.deepEqual(rest, {
      group_id: groupId,
      body: 'Katsotaanko tänään joku elokuva?',
      author: { id: A.id, nickname: A.nickname },
    })
    assert.equal((await send(groupId, B, 'Joo!')).status, 201)

    const seen = await read(groupId, B)
    assert.equal(seen.status, 200)
    assert.deepEqual(texts(seen), ['Katsotaanko tänään joku elokuva?', 'Joo!'])
    assert.deepEqual(seen.body.items[0], sent.body)

    assert.equal((await read(groupId, null)).status, 401)
    assert.equal((await send(groupId, null, 'x')).status, 401)
    const outsider = visibility === 'public' ? 403 : 404
    assert.equal((await read(groupId, C)).status, outsider)
    assert.equal((await send(groupId, C, 'x')).status, outsider)
    assert.equal(await countIn(groupId), 2)
  })
}

test('text: empty, blank, too long and wrong types -> 400; 2000 characters is fine; HTML stays text', async () => {
  const groupId = await newGroup(A)
  for (const body of ['', '   \n\t ', undefined, null, 5, ['x'], { a: 1 }, 'x'.repeat(2001), 'a\0b']) {
    const res = await send(groupId, A, body)
    assert.equal(res.status, 400, JSON.stringify(body)?.slice(0, 30))
  }
  assert.equal((await call('POST', `/api/groups/${groupId}/messages`, { token: A.token })).status, 400)
  assert.equal(await countIn(groupId), 0)

  assert.equal((await send(groupId, A, '\u{1F3AC}'.repeat(2000))).status, 201, 'emoji count as one character')
  const html = '<script>alert(1)</script>\nrivi 2'
  assert.equal((await send(groupId, A, html)).body.body, html)
})

test('the author comes from the token; user_id, author and role in the body are ignored', async () => {
  const groupId = await newGroup(A, [B])
  const res = await send(groupId, B, 'Minä', { user_id: A.id, author: { id: A.id }, nickname: A.nickname, role: 'admin' })
  assert.equal(res.status, 201)
  assert.deepEqual(res.body.author, { id: B.id, nickname: B.nickname })
})

test('history: latest 30 first, older pages with before, new ones with after, no duplicates or gaps', async () => {
  const groupId = await newGroup(A)
  const sent = []
  for (let i = 1; i <= 65; i++) sent.push((await send(groupId, A, `viesti ${i}`)).body.id)

  const latest = await read(groupId, A)
  assert.deepEqual(ids(latest), sent.slice(35))
  assert.equal(latest.body.has_more, true)
  const older = await read(groupId, A, `?before=${sent[35]}`)
  assert.deepEqual(ids(older), sent.slice(5, 35))
  assert.equal(older.body.has_more, true)
  const oldest = await read(groupId, A, `?before=${sent[5]}`)
  assert.deepEqual(ids(oldest), sent.slice(0, 5))
  assert.equal(oldest.body.has_more, false)
  assert.deepEqual((await read(groupId, A, `?before=${sent[0]}`)).body, { items: [], has_more: false })

  // Newer messages come oldest first, so a client that was away can page forward.
  const newer = await read(groupId, A, `?after=${sent[9]}&limit=40`)
  assert.deepEqual(ids(newer), sent.slice(10, 50))
  assert.equal(newer.body.has_more, true)
  const rest = await read(groupId, A, `?after=${sent[49]}&limit=40`)
  assert.deepEqual(ids(rest), sent.slice(50))
  assert.equal(rest.body.has_more, false)
  assert.deepEqual((await read(groupId, A, `?after=${sent[64]}`)).body, { items: [], has_more: false })
})

test('invalid parameters -> 400, unknown group -> 404', async () => {
  const groupId = await newGroup(A)
  for (const query of ['?before=abc', '?after=-1', '?after=0', '?limit=0', '?limit=51', '?before=5&after=3', '?after=1&after=2']) {
    assert.equal((await read(groupId, A, query)).status, 400, query)
  }
  assert.equal((await read('abc', A)).status, 400)
  assert.equal((await read(2147483647, A)).status, 404)
  assert.equal((await send(2147483647, A, 'x')).status, 404)
})

test('groups are isolated: ids of another group in before/after show nothing from it', async () => {
  const own = await newGroup(B)
  const secret = await newGroup(A, [], 'private')
  const ownId = (await send(own, B, 'oma')).body.id
  const secretId = (await send(secret, A, 'salaisuus')).body.id

  assert.equal((await read(secret, B, `?after=${ownId}`)).status, 404)
  assert.deepEqual(texts(await read(own, B, `?after=${ownId}`)), [])
  assert.deepEqual(texts(await read(own, B, `?before=${secretId + 1}`)), ['oma'])
  assert.deepEqual(texts(await read(own, B, `?group_id=${secret}`)), ['oma'])
  assert.equal((await send(own, B, 'yhä oma', { group_id: secret })).body.group_id, own)
  assert.equal(await countIn(secret), 1)
})

test('leaving and being removed end the access; messages stay; rejoining opens the history again', async () => {
  const groupId = await newGroup(A, [B, C])
  await send(groupId, B, 'B:n viesti')
  await send(groupId, C, 'C:n viesti')

  assert.equal((await leave(groupId, B)).status, 204)
  assert.equal((await call('DELETE', `/api/groups/${groupId}/members/${C.id}`, { token: A.token })).status, 204)
  for (const user of [B, C]) {
    assert.equal((await read(groupId, user)).status, 403)
    assert.equal((await send(groupId, user, 'x')).status, 403)
  }
  const history = await read(groupId, A)
  assert.deepEqual(texts(history), ['B:n viesti', 'C:n viesti'])
  assert.equal(history.body.items[0].author.nickname, B.nickname)

  assert.equal((await call('POST', `/api/groups/${groupId}/join`, { token: B.token })).status, 201)
  assert.deepEqual(texts(await read(groupId, B)), ['B:n viesti', 'C:n viesti'])
})

test('deleted account: the message stays with author null, the old token cannot be used', async () => {
  const D = await newUser('gmd')
  const groupId = await newGroup(A, [D])
  await send(groupId, D, 'Jää talteen')
  assert.equal((await call('DELETE', '/api/auth/me', { token: D.token, body: { password: PASSWORD } })).status, 204)

  const [message] = (await read(groupId, A)).body.items
  assert.equal(message.body, 'Jää talteen')
  assert.equal(message.author, null)
  assert.equal((await read(groupId, D)).status, 401)
  assert.equal((await send(groupId, D, 'x')).status, 401)
})

test('the group and its messages are deleted when the last member leaves', async () => {
  const groupId = await newGroup(A)
  await send(groupId, A, 'viimeinen')
  assert.equal((await leave(groupId, A)).status, 204)
  assert.equal((await read(groupId, A)).status, 404)
  assert.equal(await countIn(groupId), 0)
})

test('parallel sending while another member polls: nothing is lost, duplicated or out of order', async () => {
  const groupId = await newGroup(A, [B, C])
  const first = (await send(groupId, A, 'alku')).body.id

  const seen = []
  let cursor = first
  let sending = true
  const poll = async () => {
    for (;;) {
      const lastRound = !sending
      const res = await read(groupId, C, `?after=${cursor}`)
      assert.equal(res.status, 200)
      seen.push(...ids(res))
      cursor = seen.at(-1) ?? cursor
      if (lastRound && !res.body.has_more) return
    }
  }
  const polling = poll()
  const results = await Promise.all(
    Array.from({ length: 40 }, (_, i) => send(groupId, i % 2 ? A : B, `rinnakkain ${i}`)),
  )
  sending = false
  await polling

  assert.ok(results.every((r) => r.status === 201))
  assert.deepEqual(seen, results.map((r) => r.body.id).sort((x, y) => x - y))
  const times = (await pool.query('SELECT created_at FROM group_messages WHERE group_id = $1 ORDER BY id', [groupId]))
    .rows.map((r) => r.created_at.getTime())
  assert.deepEqual(times, times.toSorted((x, y) => x - y), 'created_at follows the id order')
})

test('parallel: leaving and sending at the same time -> sent before leaving or refused (20 rounds)', async () => {
  const groupId = await newGroup(A)
  for (let i = 0; i < 20; i++) {
    assert.equal((await call('POST', `/api/groups/${groupId}/join`, { token: B.token })).status, 201)
    const before = await countIn(groupId)
    const [left, sent] = await Promise.all([leave(groupId, B), send(groupId, B, `kierros ${i}`)])
    assert.equal(left.status, 204)
    assert.ok([201, 403].includes(sent.status), `status ${sent.status}`)
    assert.equal(await countIn(groupId), before + (sent.status === 201 ? 1 : 0))
    assert.equal((await send(groupId, B, 'myöhässä')).status, 403)
  }
})

test('a message waits for an open membership change and is refused when the member is gone', async () => {
  const groupId = await newGroup(A, [B])
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT id FROM groups WHERE id = $1 FOR UPDATE', [groupId])
    await client.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [groupId, B.id])
    const sending = send(groupId, B, 'liian myöhään')
    const state = await Promise.race([sending.then(() => 'done'), new Promise((r) => setTimeout(() => r('waiting'), 300))])
    assert.equal(state, 'waiting')
    await client.query('COMMIT')
    assert.equal((await sending).status, 403)
  } finally {
    await client.query('ROLLBACK').catch(() => {})
    client.release()
  }
  assert.equal(await countIn(groupId), 0)
})

test('parallel: deleting the account while sending never fails with 500 (10 rounds)', async () => {
  const groupId = await newGroup(A)
  for (let i = 0; i < 10; i++) {
    const D = await newUser('gmx')
    assert.equal((await call('POST', `/api/groups/${groupId}/join`, { token: D.token })).status, 201)
    const [removed, sent] = await Promise.all([
      call('DELETE', '/api/auth/me', { token: D.token, body: { password: PASSWORD } }),
      send(groupId, D, 'hei hei'),
    ])
    assert.equal(removed.status, 204)
    assert.ok([201, 401, 403].includes(sent.status), `status ${sent.status}`)
  }
  assert.ok((await read(groupId, A)).body.items.every((m) => m.author === null))
})
