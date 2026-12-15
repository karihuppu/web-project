import { listMessages, createMessage } from '../models/GroupMessage.js'
import { httpError, badRequest, parsePositiveInt } from '../middleware/validation.js'

// Group chat: members only, also in public groups. The author is always req.userId from the JWT.

const PAGE_SIZE = 30
const BODY_MAX = 2000 // same limit as group_messages_body_chk

const parseMessageBody = (value) => {
  const body = typeof value === 'string' ? value.trim() : ''
  if (!body) throw httpError(400, 'Kirjoita viesti.', { body: 'Kirjoita viesti.' })
  // Characters like PostgreSQL char_length counts them (code points, not UTF-16 units).
  if ([...body].length > BODY_MAX) {
    const message = `Viesti saa olla enintään ${BODY_MAX} merkkiä.`
    throw httpError(400, message, { body: message })
  }
  // PostgreSQL TEXT cannot store the NUL character.
  if (body.includes('\0')) throw httpError(400, 'Viestissä on kielletty merkki.')
  return body
}

const checkAccess = ({ status }) => {
  if (status === 'not_found') throw httpError(404, 'Ryhmää ei löytynyt.')
  if (status === 'forbidden') throw httpError(403, 'Vain ryhmän jäsenet voivat käyttää keskustelua.')
}

// GET /api/groups/:id/messages?before=<id> | ?after=<id>&limit=30 -> { items, has_more }, oldest first
const getMessages = async (req, res, next) => {
  try {
    const groupId = parsePositiveInt(req.params.id, 'id')
    const before = parsePositiveInt(req.query.before, 'before')
    const after = parsePositiveInt(req.query.after, 'after')
    const limit = parsePositiveInt(req.query.limit, 'limit', { defaultValue: PAGE_SIZE, max: 50 })
    if (before !== null && after !== null) throw badRequest('use either before or after, not both')

    const result = await listMessages(groupId, req.userId, { before, after, limit })
    checkAccess(result)
    res.status(200).json({ items: result.items, has_more: result.hasMore })
  } catch (error) {
    next(error)
  }
}

// POST /api/groups/:id/messages { body } -> 201 message
const sendMessage = async (req, res, next) => {
  try {
    const groupId = parsePositiveInt(req.params.id, 'id')
    const body = parseMessageBody(req.body?.body)
    const result = await createMessage(groupId, req.userId, body)
    checkAccess(result)
    res.status(201).json(result.message)
  } catch (error) {
    next(error)
  }
}

export { getMessages, sendMessage }
