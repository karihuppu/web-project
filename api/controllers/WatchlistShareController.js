import { sharesOf, shareList, removeShare, listForGroup, findSharedList, copySharedList } from '../models/WatchlistShare.js'
import { findGroup } from '../models/Group.js'
import { httpError, toId } from '../middleware/validation.js'

const badId = () => httpError(400, 'Virheellinen tunniste.')
const listNotFound = () => httpError(404, 'Listaa ei löytynyt.')
const groupNotFound = () => httpError(404, 'Ryhmää ei löytynyt.')

// Shared lists are visible to the same people as the group itself: anyone for a public group,
// only members for a private one. Others get 404, so a private group is not revealed.
async function canOpenGroup(groupId, userId) {
  const group = await findGroup(groupId, userId)
  return group !== null && (group.visibility === 'public' || group.my_role !== null)
}

// --- Owner side: /api/watchlists/:id/shares (requireAuth) ---

// GET /api/watchlists/:id/shares -> groups the own list is shared to
export async function listShares(req, res, next) {
  try {
    const watchlistId = toId(req.params.id)
    if (!watchlistId) throw badId()
    const shares = await sharesOf(watchlistId, req.userId)
    if (!shares) throw listNotFound()
    res.json({ shares })
  } catch (error) {
    next(error)
  }
}

// POST /api/watchlists/:id/shares { group_id }
export async function share(req, res, next) {
  try {
    const watchlistId = toId(req.params.id)
    const groupId = toId(req.body?.group_id)
    if (!watchlistId || !groupId) throw badId()

    const result = await shareList(watchlistId, req.userId, groupId)
    if (result.status === 'list_not_found') throw listNotFound()
    if (result.status === 'group_not_found') throw groupNotFound()
    if (result.status === 'forbidden') throw httpError(403, 'Voit jakaa listan vain ryhmään, jonka jäsen olet.')
    if (result.status === 'already') throw httpError(409, 'Lista on jo jaettu tähän ryhmään.')
    res.status(201).json({ share: result.share })
  } catch (error) {
    next(error)
  }
}

// DELETE /api/watchlists/:id/shares/:groupId
export async function unshare(req, res, next) {
  try {
    const watchlistId = toId(req.params.id)
    const groupId = toId(req.params.groupId)
    if (!watchlistId || !groupId) throw badId()
    if (!(await removeShare(watchlistId, req.userId, groupId))) throw httpError(404, 'Jakoa ei löytynyt.')
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

// --- Group side: /api/groups/:groupId/watchlists ---

// GET /api/groups/:groupId/watchlists (token optional)
export async function groupLists(req, res, next) {
  try {
    const groupId = toId(req.params.groupId)
    if (!groupId) throw badId()
    if (!(await canOpenGroup(groupId, req.userId))) throw groupNotFound()
    res.json({ watchlists: await listForGroup(groupId) })
  } catch (error) {
    next(error)
  }
}

// GET /api/groups/:groupId/watchlists/:id (token optional) -> one shared list with its movies
export async function groupList(req, res, next) {
  try {
    const groupId = toId(req.params.groupId)
    const watchlistId = toId(req.params.id)
    if (!groupId || !watchlistId) throw badId()
    if (!(await canOpenGroup(groupId, req.userId))) throw groupNotFound()

    const watchlist = await findSharedList(groupId, watchlistId)
    if (!watchlist) throw listNotFound()
    res.json({ watchlist })
  } catch (error) {
    next(error)
  }
}

// POST /api/groups/:groupId/watchlists/:id/copy (requireAuth) -> 201 the user's own copy
export async function copy(req, res, next) {
  try {
    const groupId = toId(req.params.groupId)
    const watchlistId = toId(req.params.id)
    if (!groupId || !watchlistId) throw badId()
    if (!(await canOpenGroup(groupId, req.userId))) throw groupNotFound()

    const watchlist = await copySharedList(groupId, watchlistId, req.userId)
    if (!watchlist) throw listNotFound()
    res.status(201).json({ watchlist })
  } catch (error) {
    if (error.code === '23505') return next(httpError(409, 'Sinulla on jo lista tällä nimellä.'))
    next(error)
  }
}
