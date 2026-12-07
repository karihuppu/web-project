import { getAllTests } from '../models/Test.js'

// GET /api/tests: the old example table from the course template.
const getTests = async (_req, res, next) => {
  try {
    res.status(200).json(await getAllTests())
  } catch (error) {
    next(error)
  }
}

export { getTests }
