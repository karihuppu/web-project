import { pool } from './db.js'

const getAllTests = async () => {
  const result = await pool.query('SELECT * FROM test')
  return result.rows
}

export { getAllTests }
