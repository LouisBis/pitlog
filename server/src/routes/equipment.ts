import { Router } from 'express'
import { and, eq, ne } from 'drizzle-orm'
import { db } from '../db/index.js'
import { equipment } from '../db/schema/index.js'
import { parseId } from '../lib/parseId.js'

const router = Router()

router.get('/', (_req, res) => {
  const result = db
    .select()
    .from(equipment)
    .where(and(eq(equipment.isCustom, false), ne(equipment.brand, 'Generic')))
    .all()
  res.json(result)
})

router.get('/:id', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const equip = db.select().from(equipment).where(eq(equipment.id, id)).get()

  if (!equip) {
    res.status(404).json({ error: 'Equipment not found' })
    return
  }

  res.json(equip)
})

export default router
