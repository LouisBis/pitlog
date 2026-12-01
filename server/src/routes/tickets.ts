import { Router } from 'express'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '../db/index.js'
import {
  tickets,
  userEquipment,
  intervalOverrides,
  customIntervals,
  equipment,
  ticketParts,
  TICKET_STATUSES,
  type TicketStatus,
} from '../db/schema/index.js'
import { validateBody } from '../middleware/validate.js'
import { regenerateIfDue, hasNoValueUnit } from '../lib/ticketRegeneration.js'
import logger from '../lib/logger.js'
import { parseId } from '../lib/parseId.js'

const router = Router()

const createSchema = z.object({
  userEquipmentId: z.number().int().positive(),
  operation: z.string().min(1),
  catalogSlug: z.string().optional(),
  intervalSlug: z.string().optional(),
  targetValue: z.number().int().min(0).optional(),
  targetDate: z.coerce.date().optional(),
})

const updateTicketSchema = z.object({
  operation: z.string().min(1).optional(),
  targetValue: z.number().int().min(0).nullable().optional(),
})

const updateStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES),
})

const updateIntervalSchema = z.object({
  customValue: z.number().int().positive().nullable().optional(),
  customDays: z.number().int().positive().nullable().optional(),
  operation: z.string().min(1).optional(),
})

const VALID_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  todo: ['part_ordered', 'in_progress'],
  part_ordered: ['todo', 'in_progress'],
  in_progress: ['todo', 'part_ordered', 'done'],
  done: [],
}

router.get('/', (req, res) => {
  const userEquipmentId = parseId(req.query.userEquipmentId, res)
  if (userEquipmentId === null) return

  const result = db
    .select({
      id: tickets.id,
      userEquipmentId: tickets.userEquipmentId,
      catalogSlug: tickets.catalogSlug,
      intervalSlug: tickets.intervalSlug,
      customIntervalId: tickets.customIntervalId,
      operation: tickets.operation,
      status: tickets.status,
      targetValue: tickets.targetValue,
      targetDate: tickets.targetDate,
      doneValue: tickets.doneValue,
      doneAt: tickets.doneAt,
      photoBase64: tickets.photoBase64,
      customValue: intervalOverrides.customValue,
      customDays: intervalOverrides.customDays,
    })
    .from(tickets)
    .leftJoin(
      intervalOverrides,
      and(
        eq(intervalOverrides.userEquipmentId, tickets.userEquipmentId),
        eq(intervalOverrides.catalogSlug, tickets.catalogSlug),
        eq(intervalOverrides.intervalSlug, tickets.intervalSlug),
      ),
    )
    .where(eq(tickets.userEquipmentId, userEquipmentId))
    .all()

  res.json(result)
})

router.post('/', validateBody(createSchema), (req, res) => {
  const body = res.locals.body as z.infer<typeof createSchema>

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, body.userEquipmentId)).get()
  if (!userEquip) {
    logger.warn({ userEquipmentId: body.userEquipmentId }, 'User equipment not found')
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  if (body.targetValue != null && hasNoValueUnit(body.userEquipmentId)) {
    logger.warn({ userEquipmentId: body.userEquipmentId }, 'Value-based target rejected: equipment has no unit of measurement')
    res.status(422).json({ error: 'Cannot set a value-based target on equipment with no unit of measurement' })
    return
  }

  const [created] = db.insert(tickets).values(body).returning().all()

  logger.info({ ticketId: created.id, operation: created.operation, userEquipmentId: body.userEquipmentId }, 'Ticket created')
  res.status(201).json(created)
})

router.patch('/:id/status', validateBody(updateStatusSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const { status } = res.locals.body as z.infer<typeof updateStatusSchema>

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    logger.warn({ ticketId: id }, 'Ticket not found')
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  if (!VALID_TRANSITIONS[ticket.status].includes(status)) {
    logger.warn({ ticketId: id, from: ticket.status, to: status }, 'Invalid status transition')
    res.status(422).json({ error: `Transition ${ticket.status} → ${status} not allowed` })
    return
  }

  let updates: Partial<typeof ticket>
  if (status === 'done') {
    const userEquipForValue = db.select().from(userEquipment).where(eq(userEquipment.id, ticket.userEquipmentId)).get()
    if (!userEquipForValue) {
      logger.warn({ ticketId: id, userEquipmentId: ticket.userEquipmentId }, 'User equipment not found on done transition')
      res.status(500).json({ error: 'User equipment not found' })
      return
    }
    updates = { status, doneAt: new Date(), doneValue: userEquipForValue.currentValue }
  } else {
    updates = { status, doneAt: null, doneValue: null }
  }

  const [updated] = db.update(tickets).set(updates).where(eq(tickets.id, id)).returning().all()

  if (status === 'done') {
    regenerateIfDue(ticket.userEquipmentId, updated)
  }

  res.json(updated)
})

router.patch('/:id/interval', validateBody(updateIntervalSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const { customValue, customDays, operation } = res.locals.body as z.infer<typeof updateIntervalSchema>

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  const userEquip = db.select().from(userEquipment).where(eq(userEquipment.id, ticket.userEquipmentId)).get()
  if (!userEquip) {
    logger.warn({ ticketId: id, userEquipmentId: ticket.userEquipmentId }, 'User equipment not found on interval update')
    res.status(404).json({ error: 'User equipment not found' })
    return
  }

  if (customValue != null && hasNoValueUnit(ticket.userEquipmentId)) {
    logger.warn({ ticketId: id, userEquipmentId: ticket.userEquipmentId }, 'Value-based interval rejected: equipment has no unit')
    res.status(422).json({ error: 'Cannot set a value-based interval on equipment with no unit of measurement' })
    return
  }

  if (ticket.catalogSlug && ticket.intervalSlug) {
    db.insert(intervalOverrides)
      .values({
        userEquipmentId: ticket.userEquipmentId,
        catalogSlug: ticket.catalogSlug,
        intervalSlug: ticket.intervalSlug,
        customValue: customValue ?? null,
        customDays: customDays ?? null,
      })
      .onConflictDoUpdate({
        target: [intervalOverrides.userEquipmentId, intervalOverrides.catalogSlug, intervalOverrides.intervalSlug],
        set: { customValue: customValue ?? null, customDays: customDays ?? null },
      })
      .run()
    logger.info({ ticketId: ticket.id, catalogSlug: ticket.catalogSlug, intervalSlug: ticket.intervalSlug, customValue, customDays }, 'Interval override upserted')
  } else if (!ticket.customIntervalId) {
    if (!operation) {
      res.status(400).json({ error: 'operation is required for tickets without an existing interval' })
      return
    }
    const equip = db.select().from(equipment).where(eq(equipment.id, userEquip.equipmentId)).get()
    if (!equip) {
      res.status(404).json({ error: 'Equipment not found' })
      return
    }
    const [newInterval] = db
      .insert(customIntervals)
      .values({ equipmentId: equip.id, operation, intervalValue: customValue ?? null, intervalDays: customDays ?? null })
      .returning()
      .all()
    db.update(tickets).set({ customIntervalId: newInterval.id, operation }).where(eq(tickets.id, ticket.id)).run()
    logger.info({ ticketId: ticket.id, customIntervalId: newInterval.id, operation }, 'Custom interval created for ticket')
  } else {
    db.update(customIntervals)
      .set({ intervalValue: customValue ?? null, intervalDays: customDays ?? null })
      .where(eq(customIntervals.id, ticket.customIntervalId))
      .run()
    logger.info({ ticketId: ticket.id, customIntervalId: ticket.customIntervalId, customValue, customDays }, 'Custom interval updated')
  }

  const newTargetValue = customValue != null ? userEquip.currentValue + customValue : null
  const newTargetDate = customDays != null ? new Date(Date.now() + customDays * 24 * 60 * 60 * 1000) : null

  const [updated] = db
    .update(tickets)
    .set({ targetValue: newTargetValue, targetDate: newTargetDate })
    .where(eq(tickets.id, id))
    .returning()
    .all()

  logger.info({ ticketId: ticket.id, customValue, customDays }, 'Ticket interval updated')
  res.json(updated)
})

router.patch('/:id', validateBody(updateTicketSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const body = res.locals.body as z.infer<typeof updateTicketSchema>
  if (!body.operation && body.targetValue === undefined) {
    res.status(400).json({ error: 'At least one field required: operation, targetValue' })
    return
  }

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    logger.warn({ ticketId: id }, 'Ticket not found for update')
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  if (body.targetValue != null && hasNoValueUnit(ticket.userEquipmentId)) {
    logger.warn({ ticketId: id, userEquipmentId: ticket.userEquipmentId }, 'Value-based target rejected: equipment has no unit of measurement')
    res.status(422).json({ error: 'Cannot set a value-based target on equipment with no unit of measurement' })
    return
  }

  const [updated] = db
    .update(tickets)
    .set({
      ...(body.operation !== undefined && { operation: body.operation }),
      ...(body.targetValue !== undefined && { targetValue: body.targetValue }),
    })
    .where(eq(tickets.id, id))
    .returning()
    .all()

  logger.info({ ticketId: updated.id, operation: updated.operation, targetValue: updated.targetValue }, 'Ticket updated')
  res.json(updated)
})

router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    logger.warn({ ticketId: id }, 'Ticket not found for deletion')
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  db.delete(ticketParts).where(eq(ticketParts.ticketId, id)).run()
  db.delete(tickets).where(eq(tickets.id, id)).run()
  logger.info({ ticketId: id, operation: ticket.operation }, 'Ticket deleted')
  res.status(204).send()
})

const createPartSchema = z.object({
  name: z.string().min(1),
  brand: z.string().optional(),
  reference: z.string().optional(),
  quantity: z.number().int().positive().optional(),
  url: z.string().url().optional(),
})

router.get('/:id/parts', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  const parts = db.select().from(ticketParts).where(eq(ticketParts.ticketId, id)).all()
  res.json(parts)
})

router.post('/:id/parts', validateBody(createPartSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const body = res.locals.body as z.infer<typeof createPartSchema>

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    logger.warn({ ticketId: id }, 'Ticket not found for part creation')
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  const [created] = db
    .insert(ticketParts)
    .values({ ticketId: id, ...body })
    .returning()
    .all()

  logger.info({ partId: created.id, ticketId: id, name: body.name }, 'Part added to ticket')
  res.status(201).json(created)
})

router.delete('/:id/parts/:partId', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return
  const partId = parseId(req.params.partId, res)
  if (partId === null) return

  const part = db
    .select()
    .from(ticketParts)
    .where(and(eq(ticketParts.id, partId), eq(ticketParts.ticketId, id)))
    .get()

  if (!part) {
    logger.warn({ partId, ticketId: id }, 'Part not found for deletion')
    res.status(404).json({ error: 'Part not found' })
    return
  }

  db.delete(ticketParts).where(eq(ticketParts.id, partId)).run()
  logger.info({ partId, ticketId: id, name: part.name }, 'Part deleted')
  res.status(204).send()
})

const updatePhotoSchema = z.object({
  photoBase64: z.string().regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/),
})

router.put('/:id/photo', validateBody(updatePhotoSchema), (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const { photoBase64 } = res.locals.body as z.infer<typeof updatePhotoSchema>

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    logger.warn({ ticketId: id }, 'Ticket not found for photo update')
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  if (ticket.status !== 'done') {
    logger.warn({ ticketId: id, status: ticket.status }, 'Photo rejected: ticket not done')
    res.status(409).json({ error: 'Photo can only be added to a done ticket' })
    return
  }

  const [updated] = db.update(tickets).set({ photoBase64 }).where(eq(tickets.id, id)).returning().all()

  logger.info({ ticketId: id }, 'Ticket photo updated')
  res.json(updated)
})

router.delete('/:id/photo', (req, res) => {
  const id = parseId(req.params.id, res)
  if (id === null) return

  const ticket = db.select().from(tickets).where(eq(tickets.id, id)).get()
  if (!ticket) {
    logger.warn({ ticketId: id }, 'Ticket not found for photo deletion')
    res.status(404).json({ error: 'Ticket not found' })
    return
  }

  db.update(tickets).set({ photoBase64: null }).where(eq(tickets.id, id)).run()
  logger.info({ ticketId: id }, 'Ticket photo deleted')
  res.status(204).send()
})

export default router
