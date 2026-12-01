import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { equipment } from './equipment.js'

/** Maintenance intervals for custom (user-defined) equipment. Catalog motorcycles use JSON files. */
export const customIntervals = sqliteTable('custom_intervals', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  equipmentId: integer('equipment_id').notNull().references(() => equipment.id),
  operation: text('operation').notNull(),
  intervalValue: integer('interval_value'),
  intervalDays: integer('interval_days'),
})
