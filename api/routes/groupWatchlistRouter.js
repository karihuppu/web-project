import { Router } from 'express'
import optionalAuth from '../middleware/optionalAuth.js'
import requireAuth from '../middleware/requireAuth.js'
import { groupLists, groupList, copy } from '../controllers/WatchlistShareController.js'

const router = Router({ mergeParams: true })

router.get('/', optionalAuth, groupLists)
router.get('/:id', optionalAuth, groupList)
router.post('/:id/copy', requireAuth, copy)

export default router