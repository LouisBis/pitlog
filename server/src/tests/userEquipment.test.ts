import { describe, it, expect, beforeEach } from 'vitest'
import request from 'supertest'
import { and, eq } from 'drizzle-orm'
import { app } from '../app.js'
import { db } from '../db/index.js'
import { customIntervals, usageHistory, equipment, tickets, userEquipment } from '../db/schema/index.js'

let catalogueEquipId: number

beforeEach(() => {
  db.delete(tickets).run()
  db.delete(usageHistory).run()
  db.delete(customIntervals).run()
  db.delete(userEquipment).run()
  db.delete(equipment).run()

  const [equip] = db
    .insert(equipment)
    .values({ brand: 'Suzuki', model: 'GSF 600 Bandit', year: 1997, isCustom: false, catalogSlug: 'suzuki-gsf600-bandit-1995-1999' })
    .returning()
    .all()
  catalogueEquipId = equip.id
})

describe('GET /api/v1/user-equipment', () => {
  it('returns empty array when no user equipment', async () => {
    const res = await request(app).get('/api/v1/user-equipment')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(0)
  })

  it('returns user equipment with catalogue info including catalogSlug', async () => {
    db.insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8500, acquiredAt: new Date('2022-01-01') })
      .run()

    const res = await request(app).get('/api/v1/user-equipment')
    expect(res.status).toBe(200)
    expect(res.body[0].brand).toBe('Suzuki')
    expect(res.body[0].currentValue).toBe(8500)
    expect(res.body[0].catalogSlug).toBe('suzuki-gsf600-bandit-1995-1999')
    expect(res.body[0].isCustom).toBe(false)
  })

  it('returns the complete shape, including unit and equipmentType, for every equipment type', async () => {
    db.insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8500, acquiredAt: new Date('2022-01-01') })
      .run()

    const tractorRes = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'John Deere', model: '5055E', equipmentType: 'tractor', currentValue: 120 })
    expect(tractorRes.status).toBe(201)

    const res = await request(app).get('/api/v1/user-equipment')
    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(2)

    const moto = res.body.find((e: { equipmentType: string }) => e.equipmentType === 'motorcycle')
    const tractor = res.body.find((e: { equipmentType: string }) => e.equipmentType === 'tractor')

    expect(moto.unit).toBe('km')
    expect(moto.equipmentType).toBe('motorcycle')
    expect(tractor.unit).toBe('hours')
    expect(tractor.equipmentType).toBe('tractor')

    const expectedKeys = [
      'id',
      'currentValue',
      'unit',
      'acquiredAt',
      'accentColor',
      'equipmentId',
      'brand',
      'model',
      'year',
      'equipmentType',
      'isCustom',
      'catalogSlug',
    ].sort()
    expect(Object.keys(moto).sort()).toEqual(expectedKeys)
    expect(Object.keys(tractor).sort()).toEqual(expectedKeys)
  })
})

describe('POST /api/v1/user-equipment', () => {
  it('creates a user equipment matched to the catalogue and records initial value', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Suzuki', model: 'GSF 600 Bandit', year: 1997, equipmentType: 'motorcycle', currentValue: 5000 })

    expect(res.status).toBe(201)
    expect(res.body.currentValue).toBe(5000)
    expect(res.body.brand).toBe('Suzuki')
    expect(res.body.isCustom).toBe(false)

    const history = db.select().from(usageHistory).all()
    expect(history).toHaveLength(1)
    expect(history[0].value).toBe(5000)
  })

  it('auto-seeds tickets from catalogue intervals on creation', async () => {
    await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Suzuki', model: 'GSF 600 Bandit', year: 1997, equipmentType: 'motorcycle', currentValue: 5000 })

    const [userEquip] = db.select().from(userEquipment).all()
    const seeded = db.select().from(tickets).where(eq(tickets.userEquipmentId, userEquip.id)).all()

    expect(seeded).toHaveLength(11)
    const oilChange = seeded.find((t) => t.intervalSlug === 'oil-change')!
    expect(oilChange.status).toBe('todo')
    expect(oilChange.targetValue).toBe(5000 + 6000)
    expect(oilChange.catalogSlug).toBe('suzuki-gsf600-bandit-1995-1999')
  })

  it('creates a custom equipment and seeds generic intervals', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Honda', model: 'CB500', year: 2020, equipmentType: 'motorcycle', currentValue: 3000 })

    expect(res.status).toBe(201)
    expect(res.body.isCustom).toBe(true)

    const seeded = db.select().from(tickets).all()
    expect(seeded).toHaveLength(6)
    const oilChange = seeded.find((t) => t.intervalSlug === 'oil-change')!
    expect(oilChange.targetValue).toBe(3000 + 5000)
    expect(oilChange.catalogSlug).toBe('generic-standard')
  })

  it('reuses an existing catalogue entry when brand+model+year already exists', async () => {
    await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Suzuki', model: 'GSF 600 Bandit', year: 1997, equipmentType: 'motorcycle', currentValue: 5000 })
    await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Suzuki', model: 'GSF 600 Bandit', year: 1997, equipmentType: 'motorcycle', currentValue: 8000 })

    const suzukis = db
      .select()
      .from(equipment)
      .all()
      .filter((m) => m.brand === 'Suzuki')
    expect(suzukis).toHaveLength(1)
  })

  it('returns 400 for missing fields', async () => {
    const res = await request(app).post('/api/v1/user-equipment').send({ brand: 'Suzuki', currentValue: 5000 })
    expect(res.status).toBe(400)
  })
})

describe('POST /api/v1/user-equipment — non-motorcycle types', () => {
  it('creates a tractor with hours unit and seeds the default template', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Kubota', model: 'B1-14', equipmentType: 'tractor', currentValue: 120 })

    expect(res.status).toBe(201)
    expect(res.body.equipmentType).toBe('tractor')
    expect(res.body.unit).toBe('hours')
    expect(res.body.currentValue).toBe(120)

    const todos = db
      .select()
      .from(tickets)
      .where(and(eq(tickets.userEquipmentId, res.body.id), eq(tickets.status, 'todo')))
      .all()
    expect(todos.length).toBeGreaterThan(0)
    expect(todos.every((t) => t.catalogSlug === null)).toBe(true)
  })

  it('creates a bike with km unit and seeds the default template', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Decathlon', model: 'Riverside', equipmentType: 'bike', currentValue: 300 })

    expect(res.status).toBe(201)
    expect(res.body.unit).toBe('km')
    const todos = db
      .select()
      .from(tickets)
      .where(eq(tickets.userEquipmentId, res.body.id))
      .all()
    expect(todos.length).toBeGreaterThan(0)
  })

  it('creates "other" equipment with an explicit unit and seeds nothing', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Generic', model: 'Lawnmower', equipmentType: 'other', unit: 'hours', currentValue: 10 })

    expect(res.status).toBe(201)
    expect(res.body.unit).toBe('hours')
    const todos = db.select().from(tickets).where(eq(tickets.userEquipmentId, res.body.id)).all()
    expect(todos).toHaveLength(0)
  })

  it('creates "other" equipment with unit "none" and no currentValue', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Generic', model: 'Tool box', equipmentType: 'other', unit: 'none' })

    expect(res.status).toBe(201)
    expect(res.body.unit).toBe('none')
  })

  it('returns 400 when equipmentType is "other" with no unit', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Generic', model: 'Thing', equipmentType: 'other' })
    expect(res.status).toBe(400)
  })

  it('returns 400 when a fixed type is sent together with an explicit unit', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Kubota', model: 'B1-14', equipmentType: 'tractor', unit: 'km', currentValue: 10 })
    expect(res.status).toBe(400)
  })

  it('returns 400 when unit is "none" together with a currentValue', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Generic', model: 'Tool box', equipmentType: 'other', unit: 'none', currentValue: 5 })
    expect(res.status).toBe(400)
  })
})

describe('POST /api/v1/user-equipment/:id/import-intervals', () => {
  it('creates tickets for all catalogue intervals when board is empty', async () => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8000, acquiredAt: new Date() })
      .returning()
      .all()

    const res = await request(app).post(`/api/v1/user-equipment/${userEquip.id}/import-intervals`)

    expect(res.status).toBe(200)
    expect(res.body.created).toBe(11)

    const seeded = db.select().from(tickets).where(eq(tickets.userEquipmentId, userEquip.id)).all()
    expect(seeded).toHaveLength(11)
  })

  it('is idempotent — skips intervals already covered by an active ticket', async () => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8000, acquiredAt: new Date() })
      .returning()
      .all()

    db.insert(tickets)
      .values({
        userEquipmentId: userEquip.id,
        catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
        intervalSlug: 'oil-change',
        operation: 'Engine oil change',
        status: 'todo',
      })
      .run()

    const res = await request(app).post(`/api/v1/user-equipment/${userEquip.id}/import-intervals`)

    expect(res.status).toBe(200)
    expect(res.body.created).toBe(10)

    const all = db.select().from(tickets).where(eq(tickets.userEquipmentId, userEquip.id)).all()
    expect(all).toHaveLength(11)
  })

  it('returns 422 when equipment has no catalogSlug', async () => {
    const [customEquip] = db
      .insert(equipment)
      .values({ brand: 'Custom', model: 'One-off', year: 2000, isCustom: true })
      .returning()
      .all()
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: customEquip.id, currentValue: 1000, acquiredAt: new Date() })
      .returning()
      .all()

    const res = await request(app).post(`/api/v1/user-equipment/${userEquip.id}/import-intervals`)
    expect(res.status).toBe(422)
  })

  it('returns 404 for unknown user equipment', async () => {
    const res = await request(app).post('/api/v1/user-equipment/999/import-intervals')
    expect(res.status).toBe(404)
  })
})

describe('PATCH /api/v1/user-equipment/:id/value', () => {
  it('updates value and adds a usage history entry', async () => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8500, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()

    const res = await request(app).patch(`/api/v1/user-equipment/${userEquip.id}/value`).send({ value: 9200 })

    expect(res.status).toBe(200)
    expect(res.body.currentValue).toBe(9200)

    const updated = db.select().from(userEquipment).where(eq(userEquipment.id, userEquip.id)).get()
    expect(updated?.currentValue).toBe(9200)
  })

  it('returns 422 when new value is less than current value', async () => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8500, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()

    const res = await request(app).patch(`/api/v1/user-equipment/${userEquip.id}/value`).send({ value: 5000 })
    expect(res.status).toBe(422)
  })

  it('returns 404 for unknown user equipment', async () => {
    const res = await request(app).patch('/api/v1/user-equipment/999/value').send({ value: 9000 })
    expect(res.status).toBe(404)
  })

  it('returns 422 when updating currentValue on unit-"none" equipment', async () => {
    const res1 = await request(app)
      .post('/api/v1/user-equipment')
      .send({ brand: 'Generic', model: 'Tool box', equipmentType: 'other', unit: 'none' })
    const userEquipmentId = res1.body.id

    const res = await request(app)
      .patch(`/api/v1/user-equipment/${userEquipmentId}/value`)
      .send({ value: 10 })

    expect(res.status).toBe(422)
  })
})

describe('PATCH /api/v1/user-equipment/:id/accent-color', () => {
  it('sets the accent color on a custom equipment', async () => {
    const [customEquip] = db
      .insert(equipment)
      .values({ brand: 'Franken', model: 'Bike', year: 2020, isCustom: true, catalogSlug: null })
      .returning()
      .all()
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: customEquip.id, currentValue: 1000, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()

    const res = await request(app)
      .patch(`/api/v1/user-equipment/${userEquip.id}/accent-color`)
      .send({ accentColor: 'blue' })

    expect(res.status).toBe(200)
    expect(res.body.accentColor).toBe('blue')

    const updated = db.select().from(userEquipment).where(eq(userEquipment.id, userEquip.id)).get()
    expect(updated?.accentColor).toBe('blue')
  })

  it('clears the accent color when set to null', async () => {
    const [customEquip] = db
      .insert(equipment)
      .values({ brand: 'Franken', model: 'Bike', year: 2020, isCustom: true, catalogSlug: null })
      .returning()
      .all()
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: customEquip.id, currentValue: 1000, acquiredAt: new Date('2022-01-01'), accentColor: 'pink' })
      .returning()
      .all()

    const res = await request(app)
      .patch(`/api/v1/user-equipment/${userEquip.id}/accent-color`)
      .send({ accentColor: null })

    expect(res.status).toBe(200)
    expect(res.body.accentColor).toBeNull()
  })

  it('returns 422 for a catalog equipment (fixed, non-customizable accent)', async () => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 1000, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()

    const res = await request(app)
      .patch(`/api/v1/user-equipment/${userEquip.id}/accent-color`)
      .send({ accentColor: 'blue' })

    expect(res.status).toBe(422)

    const unchanged = db.select().from(userEquipment).where(eq(userEquipment.id, userEquip.id)).get()
    expect(unchanged?.accentColor).toBeNull()
  })

  it('returns 404 for an unknown user equipment', async () => {
    const res = await request(app).patch('/api/v1/user-equipment/999/accent-color').send({ accentColor: 'blue' })
    expect(res.status).toBe(404)
  })

  it('returns 400 for an invalid swatch key', async () => {
    const [customEquip] = db
      .insert(equipment)
      .values({ brand: 'Franken', model: 'Bike', year: 2020, isCustom: true, catalogSlug: null })
      .returning()
      .all()
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: customEquip.id, currentValue: 1000, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()

    const res = await request(app)
      .patch(`/api/v1/user-equipment/${userEquip.id}/accent-color`)
      .send({ accentColor: 'chartreuse' })

    expect(res.status).toBe(400)
  })
})

describe('DELETE /api/v1/user-equipment/:id', () => {
  it('deletes the user equipment and its associated tickets and usage history', async () => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 8500, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()

    db.insert(tickets).values({ userEquipmentId: userEquip.id, operation: 'Oil change', status: 'todo' }).run()
    db.insert(usageHistory).values({ userEquipmentId: userEquip.id, value: 8500, recordedAt: new Date() }).run()

    const res = await request(app).delete(`/api/v1/user-equipment/${userEquip.id}`)
    expect(res.status).toBe(204)

    expect(db.select().from(userEquipment).where(eq(userEquipment.id, userEquip.id)).get()).toBeUndefined()
    expect(db.select().from(tickets).where(eq(tickets.userEquipmentId, userEquip.id)).all()).toHaveLength(0)
    expect(db.select().from(usageHistory).where(eq(usageHistory.userEquipmentId, userEquip.id)).all()).toHaveLength(0)
  })

  it('returns 404 for unknown user equipment', async () => {
    const res = await request(app).delete('/api/v1/user-equipment/999')
    expect(res.status).toBe(404)
  })
})

describe('POST /api/v1/user-equipment/:id/history/import', () => {
  let userEquipId: number

  beforeEach(() => {
    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: catalogueEquipId, currentValue: 12000, acquiredAt: new Date('2022-01-01') })
      .returning()
      .all()
    userEquipId = userEquip.id
  })

  it('creates a done ticket per entry', async () => {
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({
        entries: [
          { operation: 'Vidange moteur', doneAt: '2024-01-15', doneValue: 8000 },
          { operation: 'Changement pneus', doneAt: '2024-06-01', doneValue: 10000 },
        ],
      })

    expect(res.status).toBe(201)
    expect(res.body.created).toBe(2)

    const created = db.select().from(tickets).where(eq(tickets.userEquipmentId, userEquipId)).all()
    expect(created).toHaveLength(2)
    expect(created.every((t) => t.status === 'done')).toBe(true)
  })

  it('regenerates exactly one todo ticket from the latest occurrence of a repeated catalog interval', async () => {
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({
        entries: [
          {
            operation: 'Engine oil change',
            doneAt: '2023-01-01',
            doneValue: 4000,
            catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
            intervalSlug: 'oil-change',
          },
          {
            operation: 'Engine oil change',
            doneAt: '2024-06-01',
            doneValue: 10000,
            catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
            intervalSlug: 'oil-change',
          },
        ],
      })

    expect(res.status).toBe(201)
    expect(res.body.created).toBe(2)
    expect(res.body.regenerated).toBe(1)

    const todos = db
      .select()
      .from(tickets)
      .where(and(eq(tickets.userEquipmentId, userEquipId), eq(tickets.status, 'todo')))
      .all()
    expect(todos).toHaveLength(1)
    // next due value is computed from the LATEST occurrence (10000 + interval), not the earliest
    expect(todos[0].targetValue).toBeGreaterThan(10000)
  })

  it('does not regenerate anything for one-off entries with no interval link', async () => {
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({ entries: [{ operation: 'Remplacement rétroviseur', doneAt: '2024-01-01', doneValue: 9000 }] })

    expect(res.status).toBe(201)
    expect(res.body.regenerated).toBe(0)
  })

  it('returns 404 for an unknown user equipment', async () => {
    const res = await request(app)
      .post('/api/v1/user-equipment/999999/history/import')
      .send({ entries: [{ operation: 'Test', doneAt: '2024-01-01', doneValue: 1000 }] })
    expect(res.status).toBe(404)
  })

  it('returns 400 for an empty entries array', async () => {
    const res = await request(app).post(`/api/v1/user-equipment/${userEquipId}/history/import`).send({ entries: [] })
    expect(res.status).toBe(400)
  })

  it('returns 400 when an entry has both a catalog interval and a custom interval', async () => {
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({
        entries: [
          {
            operation: 'Test',
            doneAt: '2024-01-01',
            doneValue: 1000,
            catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
            intervalSlug: 'oil-change',
            customIntervalId: 1,
          },
        ],
      })
    expect(res.status).toBe(400)
  })

  it('rejects a catalogSlug that does not belong to this equipment', async () => {
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({
        entries: [
          {
            operation: 'Test',
            doneAt: '2024-01-01',
            doneValue: 1000,
            catalogSlug: 'honda-cb500-1994-2001',
            intervalSlug: 'oil-filter',
          },
        ],
      })
    expect(res.status).toBe(400)

    const created = db.select().from(tickets).where(eq(tickets.userEquipmentId, userEquipId)).all()
    expect(created).toHaveLength(0)
  })

  it('rejects a customIntervalId that belongs to a different equipment', async () => {
    const [otherEquip] = db
      .insert(equipment)
      .values({ brand: 'Honda', model: 'CB500', year: 1998, isCustom: true, catalogSlug: null })
      .returning()
      .all()
    const [otherInterval] = db
      .insert(customIntervals)
      .values({ equipmentId: otherEquip.id, operation: 'Autre entretien', intervalValue: 2000, intervalDays: null })
      .returning()
      .all()

    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({
        entries: [{ operation: 'Test', doneAt: '2024-01-01', doneValue: 1000, customIntervalId: otherInterval.id }],
      })
    expect(res.status).toBe(400)
  })

  it('rejects a catalogSlug provided without an intervalSlug', async () => {
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({
        entries: [
          { operation: 'Test', doneAt: '2024-01-01', doneValue: 1000, catalogSlug: 'suzuki-gsf600-bandit-1995-1999' },
        ],
      })
    expect(res.status).toBe(400)
  })

  it('rejects more than 2000 entries', async () => {
    const entries = Array.from({ length: 2001 }, (_, i) => ({
      operation: 'Test',
      doneAt: '2024-01-01',
      doneValue: 1000 + i,
    }))
    const res = await request(app)
      .post(`/api/v1/user-equipment/${userEquipId}/history/import`)
      .send({ entries })
    expect(res.status).toBe(400)
  })
})
