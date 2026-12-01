import { and, eq } from 'drizzle-orm'
import { db } from '../db/index.js'
import { tickets, intervalOverrides, customIntervals, userEquipment } from '../db/schema/index.js'
import { loadCatalogEntry } from './catalog.js'
import logger from './logger.js'

/** True if this equipment tracks no value axis (unit: 'none') — a value-based
 *  target/interval/override must never be written for it. */
export function hasNoValueUnit(userEquipmentId: number): boolean {
  const row = db.select({ unit: userEquipment.unit }).from(userEquipment).where(eq(userEquipment.id, userEquipmentId)).get()
  return row?.unit === 'none'
}

/** Returns effective value/days for a ticket, applying intervalOverrides or customIntervals. */
export function resolveInterval(
  userEquipmentId: number,
  ticket: { catalogSlug: string | null; intervalSlug: string | null; customIntervalId: number | null },
): { intervalValue: number | null; intervalDays: number | null } | null {
  if (ticket.catalogSlug && ticket.intervalSlug) {
    const entry = loadCatalogEntry(ticket.catalogSlug)
    const catalogInterval = entry?.categories.flatMap((c) => c.intervals).find((i) => i.slug === ticket.intervalSlug)
    if (!catalogInterval) return null

    const override = db
      .select()
      .from(intervalOverrides)
      .where(
        and(
          eq(intervalOverrides.userEquipmentId, userEquipmentId),
          eq(intervalOverrides.catalogSlug, ticket.catalogSlug),
          eq(intervalOverrides.intervalSlug, ticket.intervalSlug),
        ),
      )
      .get()

    return {
      intervalValue: override?.customValue ?? catalogInterval.km,
      intervalDays: override?.customDays ?? catalogInterval.days,
    }
  }

  if (ticket.customIntervalId) {
    const custom = db.select().from(customIntervals).where(eq(customIntervals.id, ticket.customIntervalId)).get()
    if (!custom) return null
    return { intervalValue: custom.intervalValue, intervalDays: custom.intervalDays }
  }

  return null
}

/** If doneTicket is linked to a catalog or custom interval and has doneValue/doneAt set, inserts the
 *  next `todo` ticket for that interval. No-op (and returns false) otherwise. */
export function regenerateIfDue(
  userEquipmentId: number,
  doneTicket: {
    id: number
    catalogSlug: string | null
    intervalSlug: string | null
    customIntervalId: number | null
    operation: string
    doneValue: number | null
    doneAt: Date | null
  },
): boolean {
  const hasInterval = doneTicket.catalogSlug || doneTicket.customIntervalId
  if (!hasInterval || doneTicket.doneValue === null || doneTicket.doneAt === null) return false

  const effective = resolveInterval(userEquipmentId, doneTicket)
  if (!effective) return false

  const nextTargetValue = effective.intervalValue !== null ? doneTicket.doneValue + effective.intervalValue : null
  const nextTargetDate =
    effective.intervalDays !== null
      ? new Date(doneTicket.doneAt.getTime() + effective.intervalDays * 24 * 60 * 60 * 1000)
      : null

  db.insert(tickets)
    .values({
      userEquipmentId,
      catalogSlug: doneTicket.catalogSlug,
      intervalSlug: doneTicket.intervalSlug,
      customIntervalId: doneTicket.customIntervalId,
      operation: doneTicket.operation,
      status: 'todo',
      targetValue: nextTargetValue,
      targetDate: nextTargetDate,
    })
    .run()

  logger.info({ userEquipmentId, ticketId: doneTicket.id, operation: doneTicket.operation, nextTargetValue }, 'Ticket regenerated')
  return true
}
