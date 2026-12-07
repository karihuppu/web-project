import { Router } from 'express'
import requireAuth from '../middleware/requireAuth.js'
import { list, create, get, remove, addMovie, removeMovie } from '../controllers/WatchlistController.js'
import { listShares, share, unshare } from '../controllers/WatchlistShareController.js'

const router = Router()
router.use(requireAuth) // every watchlist route needs login

router.get('/', list)
router.post('/', create)
router.get('/:id', get)
router.delete('/:id', remove)
router.post('/:id/movies', addMovie)
router.delete('/:id/movies/:movieId', removeMovie)

// Sharing an own list to a group
router.get('/:id/shares', listShares)
router.post('/:id/shares', share)
router.delete('/:id/shares/:groupId', unshare)

export default router
