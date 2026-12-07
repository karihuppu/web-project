import * as Watchlist from '../models/Watchlist.js'
import { httpError, toId } from '../middleware/validation.js'
import { getMovieDetails, toHttpError } from '../services/tmdbMovies.js'

// Every route requires login (requireAuth in the router). The owner is always req.userId;
// someone else's list answers 404, so its existence is not revealed.

const badId = () => httpError(400, 'Virheellinen tunniste.')
const listNotFound = () => httpError(404, 'Listaa ei löytynyt.')

// Characters like PostgreSQL char_length counts them (code points, not UTF-16 units).
const length = (text) => [...text].length

// GET /api/watchlists
export async function list(req, res, next) {
  try {
    res.json({ watchlists: await Watchlist.listByUser(req.userId) })
  } catch (error) {
    next(error)
  }
}

// POST /api/watchlists { name }
export async function create(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    if (length(name) < 1 || length(name) > 100) throw httpError(400, 'Listan nimen pitää olla 1–100 merkkiä.')
    const watchlist = await Watchlist.create(req.userId, name)
    res.status(201).json({ watchlist })
  } catch (error) {
    if (error.code === '23505') return next(httpError(409, 'Sinulla on jo lista tällä nimellä.'))
    next(error)
  }
}

// GET /api/watchlists/:id
export async function get(req, res, next) {
  try {
    const id = toId(req.params.id)
    if (!id) throw httpError(400, 'Virheellinen listan tunniste.')
    const watchlist = await Watchlist.findOwned(id, req.userId)
    if (!watchlist) throw listNotFound()
    res.json({ watchlist: { ...watchlist, movies: await Watchlist.moviesOf(id) } })
  } catch (error) {
    next(error)
  }
}

// DELETE /api/watchlists/:id
export async function remove(req, res, next) {
  try {
    const id = toId(req.params.id)
    if (!id) throw httpError(400, 'Virheellinen listan tunniste.')
    if (!(await Watchlist.remove(id, req.userId))) throw listNotFound()
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}

// POST /api/watchlists/:id/movies { movie_id } or { tmdb_id }
export async function addMovie(req, res, next) {
  try {
    const body = req.body ?? {}
    if (body.movie_id !== undefined && body.tmdb_id !== undefined) {
      throw httpError(400, 'Anna joko movie_id tai tmdb_id, ei molempia.')
    }
    const id = toId(req.params.id)
    if (body.tmdb_id !== undefined) return await addTmdbMovie(req, res, id, toId(body.tmdb_id))

    const movieId = toId(body.movie_id)
    if (!id || !movieId) throw badId()
    const item = await Watchlist.addMovie(id, req.userId, movieId)
    if (!item) throw listNotFound()
    res.status(201).json({ item })
  } catch (error) {
    if (error.code === '23505') return next(httpError(409, 'Elokuva on jo tällä listalla.'))
    // The list was deleted after the owner check, or the movie does not exist.
    if (error.code === '23503' && error.constraint === 'watchlist_movies_watchlist_id_fkey') return next(listNotFound())
    if (error.code === '23503') return next(httpError(404, 'Elokuvaa ei löytynyt.'))
    next(toHttpError(error)) // TMDB errors -> 404 / 503 with a Finnish message
  }
}

// { tmdb_id }: a movie from TMDB search that may not be in our database yet.
// TMDB is called BEFORE the transaction, so no database connection waits for the network.
async function addTmdbMovie(req, res, id, tmdbId) {
  if (!id || !tmdbId) throw badId()
  // Owner check first: a foreign or missing list never causes a TMDB request.
  if (!(await Watchlist.findOwned(id, req.userId))) throw listNotFound()

  const details = (await Watchlist.localMovieId(tmdbId)) ? null : await getMovieDetails(tmdbId)
  let result = await Watchlist.addTmdbMovie(id, req.userId, tmdbId, details)
  if (result.status === 'needs_details') {
    // The movie row disappeared between the two checks: fetch the details and try once more.
    result = await Watchlist.addTmdbMovie(id, req.userId, tmdbId, await getMovieDetails(tmdbId))
  }

  if (result.status === 'not_found') throw listNotFound()
  if (result.status === 'exists') {
    // movie_id lets the frontend link to the movie that is already on the list.
    return res.status(409).json({
      error: { message: 'Elokuva on jo tällä listalla.', status: 409 },
      movie_id: result.movieId,
    })
  }
  res.status(201).json({ item: result.item, movie_id: result.movieId, imported: result.created })
}

// DELETE /api/watchlists/:id/movies/:movieId
export async function removeMovie(req, res, next) {
  try {
    const id = toId(req.params.id)
    const movieId = toId(req.params.movieId)
    if (!id || !movieId) throw badId()
    if (!(await Watchlist.removeMovie(id, req.userId, movieId))) {
      throw httpError(404, 'Elokuvaa ei löytynyt listalta.')
    }
    res.status(204).end()
  } catch (error) {
    next(error)
  }
}
