import { Router } from 'express'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import {
  userEquipment,
  equipment,
  usageHistory,
  tickets,
  ticketParts,
  customIntervals,
  EQUIPMENT_TYPES,
  UNITS,
  type Unit,
} from '../db/schema/index.js'
import { validateBody } from '../middleware/validate.js'
import { computeVelocity } from '../lib/velocity.js'
import { loadCatalogEntry, loadAllCatalogEntries } from '../lib/catalog.js'
import type { CatalogInterval } from '../lib/catalog.js'
import { seedDefaultTickets } from '../lib/defaultEquipmentTemplates.js'
import logger from '../lib/logger.js'
import { parseId } from '../lib/parseId.js'
import { regenerateIfDue, hasNoValueUnit } from '../lib/ticketRegeneration.js'

const router = Router()

function seedCatalogTickets(
  userEquipmentId: number,
  currentValue: number,
  catalogSlug: string,
  intervals: CatalogInterval[],
) {
  if (intervals.length === 0) return
  const now = new Date()
  db.insert(tickets)
    .values(
      intervals.map((interval) => ({
        userEquipmentId,
        catalogSlug,
        intervalSlug: interval.slug,
        operation: interval.operation,
        status: 'todo' as const,
        targetValue: interval.km != null ? currentValue + interval.km : null,
        targetDate: interval.days != null ? new Date(now.getTime() + interval.days * 24 * 60 * 60 * 1000) : null,
      })),
    )
    .run()
  logger.info({ userEquipmentId, count: intervals.length, catalogSlug }, 'Tickets seeded from catalogue')
}

const UNIT_BY_FIXED_TYPE: Record<'motorcycle' | 'tractor' | 'bike', Unit> = {
  motorcycle: 'km',
  tractor: 'hours',
  bike: 'km',
}

const createSchema = z
  .object({
    brand: z.string().min(1),
    model: z.string().min(1),
    year: z.number().int().min(1900).max(2100).optional(),
    equipmentType: z.enum(EQUIPMENT_TYPES),
    unit: z.enum(UNITS).optional(),
    currentValue: z.number().int().min(0).optional(),
  })
  .refine((e) => e.equipmentType !== 'other' || e.unit !== undefined, {
    message: 'unit is required when equipmentType is "other"',
  })
  .refine((e) => e.equipmentType === 'other' || e.unit === undefined, {
    message: 'unit is only accepted when equipmentType is "other" — it is implied for every other type',
  })
  .refine(
    (e) =>
      (e.unit ?? UNIT_BY_FIXED_TYPE[e.equipmentType as 'motorcycle' | 'tractor' | 'bike']) === 'none'
        ? e.currentValue === undefined
        : true,
    { message: 'currentValue must be omitted when unit is "none"' },
  )

const updateValueSchema = z.object({
  value: z.number().int().positive(),
})

/** Swatch keys the client can render as a color dot — kept in sync with
 *  client/src/lib/accentColors.ts's CUSTOM_SWATCHES map. */
export const ACCENT_SWATCH_KEYS = ['red', 'blue', 'green', 'lime', 'teal', 'purple', 'orange', 'pink'] as const

const setAccentColorSchema = z.object({
  accentColor: z.enum(ACCENT_SWATCH_KEYS).nullable(),
})

const historyEntrySchema = z
  .object({
    operation: z.string().min(1),
    doneAt: z.coerce.date(),
    doneValue: z.number().int().min(0),
    catalogSlug: z.string().optional(),
    intervalSlug: z.string().optional(),
    customIntervalId: z.number().int().positive().optional(),
    photoBase64: z
      .string()
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/)
      .optional(),
  })
  .refine((e) => !(e.customIntervalId && (e.catalogSlug || e.intervalSlug)), {
    message: 'catalogSlug/intervalSlug and customIntervalId are mutually exclusive',
  })
  .refine((e) => Boolean(e.catalogSlug) === Boolean(e.intervalSlug), {
    message: 'catalogSlug and intervalSlug must be provided together',
  })

const importHistorySchema = z.object({
  entries: z.array(historyEntrySchema).min(1).max(2000),
})

/** Groups done tickets by their recurring-interval key (catalog slug+interval, or custom interval id).
 *  Entries with no interval link are excluded — they're one-off, nothing to regenerate. */
function groupByLatestPerInterval(created: (typeof tickets.$inferSelect)[]): (typeof tickets.$inferSelect)[] {
  const groups = new Map<string, (typeof tickets.$inferSelect)>()
  for (const t of created) {
    const key = t.catalogSlug && t.intervalSlug ? `catalog:${t.catalogSlug}:${t.intervalSlug}` : t.customIntervalId ? `custom:${t.customIntervalId}` : null
    if (!key || t.doneAt === null || t.doneValue === null) continue

    const current = groups.get(key)
    const isLater =
      !current ||
      current.doneAt === null ||
      current.doneValue === null ||
      t.doneAt.getTime() > current.doneAt.getTime() ||
      (t.doneAt.getTime() === current.doneAt.getTime() && t.doneValue > current.doneValue)
    if (isLater) groups.set(key, t)
  }
  return [...groups.values()]
}

router.get('/', (_req, res) => {
  const result = db
    .select({
      id: userEquipment.id,
      currentValue: userEquipment.currentValue,
      unit: userEquipment.unit,
      acquiredAt: userEquipment.acquiredAt,
      accentColor: userEquipment.accentColor,
      equipmentId: equipment.id,
      brand: equipment.brand,
      model: equipment.model,
      year: equipment.year,
      equipmentType: equipment.equipmentType,
      isCustom: equipment.isCustom,
      catalogSlug: equipment.catalogSlug,
    })
    .from(userEquipment)
    .innerJoin(equipment, eq(userEquipment.equipmentId, equipment.id))
    .all()

  res.json(result)
})

router.post('/', validateBody(createSchema), (req, res) => {
  const { brand, model, year, equipmentType, unit, currentValue } = res.locals.body as z.infer<typeof createSchema>
  const resolvedUnit: Unit = unit ?? UNIT_BY_FIXED_TYPE[equipmentType as 'motorcycle' | 'tractor' | 'bike']
  const resolvedCurrentValue = currentValue ?? 0

  if (equipmentType !== 'motorcycle') {
    const [newEquip] = db
      .insert(equipment)
      .values({ brand, model, year: year ?? null, equipmentType, isCustom: true, catalogSlug: null })
      .returning()
      .all()

    logger.info({ equipmentId: newEquip.id, brand, model, equipmentType }, 'Equipment created')

    const [userEquip] = db
      .insert(userEquipment)
      .values({ equipmentId: newEquip.id, currentValue: resolvedCurrentValue, unit: resolvedUnit, acquiredAt: new Date() })
      .returning()
      .all()

    if (resolvedUnit !== 'none') {
      db.insert(usageHistory).values({ userEquipmentId: userEquip.id, value: resolvedCurrentValue, recordedAt: new Date() }).run()
    }

    if (equipmentType === 'tractor' || equipmentType === 'bike') {
      seedDefaultTickets(userEquip.id, equipmentType, resolvedCurrentValue)
    }

    res.status(201).json({ ...userEquip, brand, model, year: year ?? null, equipmentType, isCustom: true, catalogSlug: null })
    return
  }

  // --- equipmentType === 'motorcycle': existing catalog-matching path, unchanged ---
  const catalogEntry = loadAllCatalogEntries().find(
    (e) =>
      e.brand.toLowerCase() === brand.toLowerCase() &&
      e.model.toLowerCase() === model.toLowerCase() &&
      e.year_start <= (year ?? 0) && (e.year_end == null || (year ?? 0) <= e.year_end),
  )
  const isCustom = !catalogEntry
  const catalogSlug = catalogEntry?.slug ?? null

  const existing = db
    .select()
    .from(equipment)
    .where(
      and(
        eq(equipment.brand, brand),
        eq(equipment.model, model),
        year != null ? eq(equipment.year, year) : isNull(equipment.year),
        eq(equipment.equipmentType, 'motorcycle'),
      ),
    )
    .get()

  const equip =
    existing ??
    db.insert(equipment).values({ brand, model, year: year ?? null, equipmentType: 'motorcycle', isCustom, catalogSlug }).returning().get()

  if (!existing) {
    logger.info({ equipmentId: equip.id, brand, model, year, isCustom, catalogSlug }, 'Equipment created')
  }

  const [userEquip] = db
    .insert(userEquipment)
    .values({ equipmentId: equip.id, currentValue: resolvedCurrentValue, unit: 'km', acquiredAt: new Date() })
    .returning()
    .all()

  db.insert(usageHistory).values({ userEquipmentId: userEquip.id, value: resolvedCurrentValue, recordedAt: new Date() }).run()

  const effectiveSlug = isCustom ? 'generic-standard' : catalogSlug
  if (effectiveSlug) {
    const entry = loadCatalogEntry(effectiveSlug)
    if (entry) seedCatalogTickets(userEquip.id, resolvedCurrentValue, effectiveSlug, entry.categories.flatMap((c) => c.intervals))
  }

  if (isCustom) {
    logger.info({ userEquipmentId: userEquip.id }, 'Custom motorcycle seeded with generic intervals')
  }

  res.status(201).json({ ...userEquip, brand, model, year: year ?? null, isCustom, catalogSlug, equipmentType: 'motorcycle' })
})

router.post('/:id/import-intervals', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, id)).get()
  if (!userEquip) {
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  const equip = db.select().from(equipment).where(eq(equipment.id, userEquip.equipmentId)).get()
  if (!equip) {
    res.status(404).json({ error: 'Equipment not found' })
    return
  }

  if (!equip.catalogSlug) {
    res.status(422).json({ error: 'No catalogue intervals for this equipment' })
    return
  }

  const entry = loadCatalogEntry(equip.catalogSlug)
  const allIntervals = entry ? entry.categories.flatMap((c) => c.intervals) : []
  if (!entry || allIntervals.length === 0) {
    res.status(422).json({ error: 'No catalogue intervals for this equipment' })
    return
  }

  const coveredSlugs = new Set(
    db
      .select()
      .from(tickets)
      .where(eq(tickets.userEquipmentId, id))
      .all()
      .filter((t) => t.intervalSlug !== null && t.status !== 'done')
      .map((t) => t.intervalSlug as string),
  )

  const toCreate = allIntervals.filter((i) => !coveredSlugs.has(i.slug))
  seedCatalogTickets(id, userEquip.currentValue, equip.catalogSlug, toCreate)
  logger.info(
    { userEquipmentId: id, created: toCreate.length, skipped: allIntervals.length - toCreate.length },
    'Intervals imported',
  )
  res.json({ created: toCreate.length })
})

router.post('/:id/history/import', validateBody(importHistorySchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const { entries } = res.locals.body as z.infer<typeof importHistorySchema>

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, id)).get()
  if (!userEquip) {
    logger.warn({ userEquipmentId: id }, 'User equipment not found for history import')
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  const equip = db.select().from(equipment).where(eq(equipment.id, userEquip.equipmentId)).get()

  for (const e of entries) {
    if (e.catalogSlug && e.catalogSlug !== equip?.catalogSlug) {
      logger.warn(
        { userEquipmentId: id, catalogSlug: e.catalogSlug },
        'History import rejected: catalogSlug does not belong to this equipment',
      )
      res.status(400).json({ error: 'catalogSlug does not belong to this equipment' })
      return
    }
    if (e.customIntervalId) {
      const custom = db.select().from(customIntervals).where(eq(customIntervals.id, e.customIntervalId)).get()
      if (!custom || custom.equipmentId !== userEquip.equipmentId) {
        logger.warn(
          { userEquipmentId: id, customIntervalId: e.customIntervalId },
          'History import rejected: customIntervalId does not belong to this equipment',
        )
        res.status(400).json({ error: 'customIntervalId does not belong to this equipment' })
        return
      }
    }
  }

  const created = db
    .insert(tickets)
    .values(
      entries.map((e) => ({
        userEquipmentId: id,
        operation: e.operation,
        status: 'done' as const,
        doneAt: e.doneAt,
        doneValue: e.doneValue,
        catalogSlug: e.catalogSlug ?? null,
        intervalSlug: e.intervalSlug ?? null,
        customIntervalId: e.customIntervalId ?? null,
        photoBase64: e.photoBase64 ?? null,
      })),
    )
    .returning()
    .all()

  let regenerated = 0
  for (const latest of groupByLatestPerInterval(created)) {
    if (regenerateIfDue(id, latest)) regenerated++
  }

  logger.info({ userEquipmentId: id, created: created.length, regenerated }, 'History imported')
  res.status(201).json({ created: created.length, regenerated })
})

router.get('/:id/velocity', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, id)).get()
  if (!userEquip) {
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  const entries = db
    .select({ value: usageHistory.value, recordedAt: usageHistory.recordedAt })
    .from(usageHistory)
    .where(eq(usageHistory.userEquipmentId, id))
    .all()

  const result = computeVelocity(entries)
  res.json(result)
})

router.patch('/:id/value', validateBody(updateValueSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const { value } = res.locals.body as z.infer<typeof updateValueSchema>

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, id)).get()
  if (!userEquip) {
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  if (hasNoValueUnit(id)) {
    logger.warn({ userEquipmentId: id }, 'Value update rejected: equipment has no unit of measurement')
    res.status(422).json({ error: 'Cannot update currentValue on equipment with no unit of measurement' })
    return
  }

  if (value <= userEquip.currentValue) {
    logger.warn({ userEquipmentId: id, currentValue: userEquip.currentValue, attempted: value }, 'Value update rejected')
    res.status(422).json({
      error: `New value (${value}) must be greater than current value (${userEquip.currentValue})`,
    })
    return
  }

  db.update(userEquipment).set({ currentValue: value }).where(eq(userEquipment.id, id)).run()
  db.insert(usageHistory).values({ userEquipmentId: id, value, recordedAt: new Date() }).run()

  res.json({ id, currentValue: value })
})

router.patch('/:id/accent-color', validateBody(setAccentColorSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const { accentColor } = res.locals.body as z.infer<typeof setAccentColorSchema>

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, id)).get()
  if (!userEquip) {
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  const equip = db.select().from(equipment).where(eq(equipment.id, userEquip.equipmentId)).get()
  if (!equip?.isCustom) {
    logger.warn({ userEquipmentId: id }, 'Accent color rejected: equipment is not custom')
    res.status(422).json({ error: 'Only custom equipment can have a custom accent color' })
    return
  }

  db.update(userEquipment).set({ accentColor }).where(eq(userEquipment.id, id)).run()

  res.json({ id, accentColor })
})

router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, id)).get()
  if (!userEquip) {
    logger.warn({ userEquipmentId: id }, 'User equipment not found for deletion')
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  const equipTickets = db.select({ id: tickets.id }).from(tickets).where(eq(tickets.userEquipmentId, id)).all()
  for (const t of equipTickets) {
    db.delete(ticketParts).where(eq(ticketParts.ticketId, t.id)).run()
  }

  db.delete(tickets).where(eq(tickets.userEquipmentId, id)).run()
  db.delete(usageHistory).where(eq(usageHistory.userEquipmentId, id)).run()
  db.delete(userEquipment).where(eq(userEquipment.id, id)).run()

  logger.info({ userEquipmentId: id }, 'User equipment and associated data deleted')
  res.status(204).send()
})

export default router
