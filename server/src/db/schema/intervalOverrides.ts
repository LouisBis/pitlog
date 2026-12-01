import { integer, sqliteTable, text, unique } from 'drizzle-orm/sqlite-core'
import { userEquipment } from './userEquipment.js'

/** User overrides for catalog interval recurrence (custom value / days). */
export const intervalOverrides = sqliteTable(
  'interval_overrides',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userEquipmentId: integer('user_equipment_id').notNull().references(() => userEquipment.id),
    catalogSlug: text('catalog_slug').notNull(),
    intervalSlug: text('interval_slug').notNull(),
    customValue: integer('custom_value'),
    customDays: integer('custom_days'),
  },
  (table) => [unique().on(table.userEquipmentId, table.catalogSlug, table.intervalSlug)],
)
