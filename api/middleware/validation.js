// Small helpers shared by all controllers: HTTP errors and parsing of ids and query parameters.
// Errors thrown with httpError are turned into JSON by errorHandler: { error: { message, status, fields? } }.

const MAX_INT = 2147483647 // PostgreSQL INTEGER

const httpError = (status, message, fields) => {
  const error = new Error(message)
  error.status = status
  if (fields) error.fields = fields
  return error
}

const badRequest = (message) => httpError(400, message)

// Parses an optional positive integer (route or query parameter).
// Returns defaultValue when the value is missing, throws 400 when it is invalid.
const parsePositiveInt = (value, name, { defaultValue = null, max = MAX_INT, min = 1 } = {}) => {
  if (value === undefined || value === '') return defaultValue
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw badRequest(`${name} must be an integer`)
  }
  const number = Number(value)
  if (number < min || number > max) {
    throw badRequest(`${name} must be between ${min} and ${max}`)
  }
  return number
}

// Id from a route parameter or a JSON body (number or digit string). Invalid or missing -> null,
// so the caller can answer with its own Finnish message.
const toId = (value) => {
  try {
    return parsePositiveInt(typeof value === 'number' ? String(value) : value, 'id')
  } catch {
    return null
  }
}

// limit/offset for list endpoints.
const parsePagination = (query, { defaultLimit = 20, maxLimit = 50 } = {}) => ({
  limit: parsePositiveInt(query.limit, 'limit', { defaultValue: defaultLimit, max: maxLimit }),
  offset: parsePositiveInt(query.offset, 'offset', { defaultValue: 0, min: 0 }),
})

// Optional ?q= search text: trimmed, empty -> null, at most 100 characters.
const parseSearch = (q) => {
  if (q === undefined) return null
  if (typeof q !== 'string') throw badRequest('q must be a string')
  const search = q.trim() || null
  if (search && search.length > 100) throw badRequest('q is too long')
  return search
}

export { httpError, badRequest, parsePositiveInt, toId, parsePagination, parseSearch }
