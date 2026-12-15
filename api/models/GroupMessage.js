import { pool } from './db.js'
import { findGroup, memberCheck, roleOf, withGroupLock } from './Group.js'

// author is null when the account was deleted.
const selectMessages = (source) => `
  SELECT m.id, m.group_id, m.body, m.created_at,
         CASE WHEN u.id IS NULL THEN NULL
              ELSE json_build_object('id', u.id, 'nickname', u.nickname)
         END AS author
  FROM ${source} m
  LEFT JOIN users u ON u.id = m.user_id`

// Messages of a group for its members, always oldest first.
//   after:  messages newer than this id (polling)
//   before: messages older than this id (history)
//   neither: the latest messages
// status: 'not_found' | 'forbidden' | 'ok' (+ items, hasMore: there are more in the same direction)
const listMessages = async (groupId, userId, { before, after, limit }) => {
  const group = await findGroup(groupId, userId)
  if (!group) return { status: 'not_found' }
  const denied = memberCheck(group.my_role, group.visibility)
  if (denied) return { status: denied }

  // One extra row tells whether there is more to load.
  if (after !== null) {
    const result = await pool.query(
      `${selectMessages('group_messages')}
       WHERE m.group_id = $1 AND m.id > $2
       ORDER BY m.id
       LIMIT $3`,
      [groupId, after, limit + 1],
    )
    return { status: 'ok', items: result.rows.slice(0, limit), hasMore: result.rowCount > limit }
  }

  const result = await pool.query(
    `${selectMessages('group_messages')}
     WHERE m.group_id = $1 AND ($2::int IS NULL OR m.id < $2)
     ORDER BY m.id DESC
     LIMIT $3`,
    [groupId, before, limit + 1],
  )
  return { status: 'ok', items: result.rows.slice(0, limit).reverse(), hasMore: result.rowCount > limit }
}

// Membership check and INSERT under the group lock: a member who is leaving or being removed at the
// same moment either sends first or is refused. The lock also makes message ids grow in commit
// order within a group, so "after=<last id>" can never skip a message.
// status: 'not_found' | 'forbidden' | 'created' (+ message)
const createMessage = (groupId, userId, body) =>
  withGroupLock(groupId, async (client, group) => {
    const denied = memberCheck(await roleOf(client, groupId, userId), group.visibility)
    if (denied) return { status: denied }

    const result = await client.query(
      `WITH inserted AS (
         INSERT INTO group_messages (group_id, user_id, body) VALUES ($1, $2, $3) RETURNING *
       )
       ${selectMessages('inserted')}`,
      [groupId, userId, body],
    )
    return { status: 'created', message: result.rows[0] }
  })

export { listMessages, createMessage }
