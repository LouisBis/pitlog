import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { customIntervals } from './customIntervals.js'
import { userEquipment } from './userEquipment.js'

export const TICKET_STATUSES = ['todo', 'part_ordered', 'in_progress', 'done'] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const tickets = sqliteTable('tickets', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userEquipmentId: integer('user_equipment_id')
    .notNull()
    .references(() => userEquipment.id),
  /** Set for catalog motorcycle tickets. Paired with intervalSlug. */
  catalogSlug: text('catalog_slug'),
  /** Slug of the catalog interval this ticket tracks. */
  intervalSlug: text('interval_slug'),
  /** Set for custom (non-catalog) equipment tickets. Points to a customIntervals row. */
  customIntervalId: integer('custom_interval_id').references(() => customIntervals.id),
  operation: text('operation').notNull(),
  status: text('status', { enum: TICKET_STATUSES }).notNull().default('todo'),
  targetValue: integer('target_value'),
  targetDate: integer('target_date', { mode: 'timestamp' }),
  doneValue: integer('done_value'),
  doneAt: integer('done_at', { mode: 'timestamp' }),
  photoBase64: text('photo_base64'),
})
