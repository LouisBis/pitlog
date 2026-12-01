import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'
import { equipment } from './equipment.js'

export const UNITS = ['km', 'hours', 'none'] as const
export type Unit = (typeof UNITS)[number]

export const userEquipment = sqliteTable('user_equipment', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  equipmentId: integer('equipment_id')
    .notNull()
    .references(() => equipment.id),
  currentValue: integer('current_value').notNull().default(0),
  unit: text('unit', { enum: UNITS }).notNull().default('km'),
  acquiredAt: integer('acquired_at', { mode: 'timestamp' }).notNull(),
  /** User-chosen accent swatch key for a custom (non-catalog) equipment. Null = default brass.
   *  Catalog motorcycles never set this — their accent is a fixed brand lookup on the client. */
  accentColor: text('accent_color'),
})
