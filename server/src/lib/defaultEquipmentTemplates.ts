import { db } from '../db/index.js'
import { tickets } from '../db/schema/index.js'
import logger from './logger.js'

interface DefaultInterval {
  slug: string
  operation: string
  value: number | null
  days: number | null
}

/** Starting maintenance schedule for equipment types with no brand/model catalog.
 *  Deliberately small and generic — tune per-instance via interval_overrides/custom_intervals,
 *  not a claim of manual-sourced accuracy the way the motorcycle catalog is. */
export const DEFAULT_TEMPLATES: Record<'tractor' | 'bike', DefaultInterval[]> = {
  tractor: [
    { slug: 'engine-oil-change', operation: 'Engine oil change', value: 100, days: 365 },
    { slug: 'hydraulic-fluid-check', operation: 'Hydraulic fluid level check', value: 50, days: null },
    { slug: 'air-filter-check', operation: 'Air filter check', value: 100, days: null },
    { slug: 'fuel-filter-replacement', operation: 'Fuel filter replacement', value: 200, days: null },
  ],
  bike: [
    { slug: 'chain-lubrication', operation: 'Chain lubrication', value: 200, days: null },
    { slug: 'brake-pads-check', operation: 'Brake pads check', value: 500, days: 180 },
    { slug: 'tire-pressure-check', operation: 'Tire pressure check', value: null, days: 30 },
  ],
}

/** Seeds the default `todo` tickets for a tractor or bike's starting maintenance schedule. */
export function seedDefaultTickets(
  userEquipmentId: number,
  equipmentType: 'tractor' | 'bike',
  currentValue: number,
): void {
  const intervals = DEFAULT_TEMPLATES[equipmentType]
  const now = new Date()
  db.insert(tickets)
    .values(
      intervals.map((interval) => ({
        userEquipmentId,
        intervalSlug: interval.slug,
        operation: interval.operation,
        status: 'todo' as const,
        targetValue: interval.value != null ? currentValue + interval.value : null,
        targetDate: interval.days != null ? new Date(now.getTime() + interval.days * 24 * 60 * 60 * 1000) : null,
      })),
    )
    .run()
  logger.info({ userEquipmentId, equipmentType, count: intervals.length }, 'Default tickets seeded')
}
