import {sharesOf, shareList, removeShare, listForGroup, findSharedList, copySharedList } from '../models/WatchlistShare.js'
import { findGroup } from '../models/Group.js'
import { parsePositiveInt } from '../middleware/validation.js'


function sendError(res, status, message) {
  res.status(status).json({ error: { message: message, status: status } })
}


function toId(value) {
  let text = value
  if (typeof value === 'number') {
    text = String(value)
  }
  try {
    return parsePositiveInt(text, 'id')
  } catch {
    return null
  }
}

// Voiko käyttäjä avata ryhmän
function canOpenGroup(group) {
  if (group === null) {
    return false
  }
  if (group.visibility === 'public') {
    return true
  }
  if (group.my_role) {
    return true
  }
  return false
}



// Mihin kaikkiin ryhmiin lista on jaettu
export async function listShares(req, res, next) {
  try {
    const watchlistId = toId(req.params.id)
    if (watchlistId === null) {
      return sendError(res, 400, 'Virheellinen tunniste.')
    }

    const shares = await sharesOf(watchlistId, req.userId)
    if (shares === null) {
      return sendError(res, 404, 'Listaa ei löytynyt.')
    }

    res.json({ shares: shares })
  } catch (error) {
    next(error)
  }
}

// Listan jako ryhmän
export async function share(req, res, next) {
  try {
    const body = req.body || {}
    const watchlistId = toId(req.params.id)
    const groupId = toId(body.group_id)
    if (watchlistId === null || groupId === null) {
      return sendError(res, 400, 'Virheellinen tunniste.')
    }

    const result = await shareList(watchlistId, req.userId, groupId)

    if (result.status === 'list_not_found') {
      return sendError(res, 404, 'Listaa ei löytynyt.')
    }
    if (result.status === 'group_not_found') {
      return sendError(res, 404, 'Ryhmää ei löytynyt.')
    }
    if (result.status === 'forbidden') {
      return sendError(res, 403, 'Voit jakaa listan vain ryhmään, jonka jäsen olet.')
    }
    if (result.status === 'already') {
      return sendError(res, 409, 'Lista on jo jaettu tähän ryhmään.')
    }

    res.status(201).json({ share: result.share })
  } catch (error) {
    next(error)
  }
}

// Poistaa listan jaon ryhmästä
export async function unshare(req, res, next) {
  try {
    const watchlistId = toId(req.params.id)
    const groupId = toId(req.params.groupId)
    if (watchlistId === null || groupId === null) {
      return sendError(res, 400, 'Virheellinen tunniste.')
    }

    const removed = await removeShare(watchlistId, req.userId, groupId)
    if (!removed) {
      return sendError(res, 404, 'Jakoa ei löytynyt.')
    }

    res.status(204).end()
  } catch (error) {
    next(error)
  }
}



// Kaikki listat ryhmässä
export async function groupLists(req, res, next) {
  try {
    const groupId = toId(req.params.groupId)
    if (groupId === null) {
      return sendError(res, 400, 'Virheellinen tunniste.')
    }

    const group = await findGroup(groupId, req.userId)
    if (!canOpenGroup(group)) {
      return sendError(res, 404, 'Ryhmää ei löytynyt.')
    }

    const watchlists = await listForGroup(groupId)
    res.json({ watchlists: watchlists })
  } catch (error) {
    next(error)
  }
}

// Yksi lista elokuvineen
export async function groupList(req, res, next) {
  try {
    const groupId = toId(req.params.groupId)
    const watchlistId = toId(req.params.id)
    if (groupId === null || watchlistId === null) {
      return sendError(res, 400, 'Virheellinen tunniste.')
    }

    const group = await findGroup(groupId, req.userId)
    if (!canOpenGroup(group)) {
      return sendError(res, 404, 'Ryhmää ei löytynyt.')
    }

    const watchlist = await findSharedList(groupId, watchlistId)
    if (watchlist === null) {
      return sendError(res, 404, 'Listaa ei löytynyt.')
    }

    res.json({ watchlist: watchlist })
  } catch (error) {
    next(error)
  }
}

// Kopioi listan ja tallentaa omaksi
export async function copy(req, res, next) {
  try {
    const groupId = toId(req.params.groupId)
    const watchlistId = toId(req.params.id)
    if (groupId === null || watchlistId === null) {
      return sendError(res, 400, 'Virheellinen tunniste.')
    }

    const group = await findGroup(groupId, req.userId)
    if (!canOpenGroup(group)) {
      return sendError(res, 404, 'Ryhmää ei löytynyt.')
    }

    const watchlist = await copySharedList(groupId, watchlistId, req.userId)
    if (watchlist === null) {
      return sendError(res, 404, 'Listaa ei löytynyt.')
    }

    res.status(201).json({ watchlist: watchlist })
  } catch (error) {
    if (error.code === '23505') {
      return sendError(res, 409, 'Sinulla on jo lista tällä nimellä.')
    }
    next(error)
  }
}