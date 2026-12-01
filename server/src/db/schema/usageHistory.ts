import { integer, sqliteTable } from 'drizzle-orm/sqlite-core'
import { userEquipment } from './userEquipment.js'

export const usageHistory = sqliteTable('usage_history', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  userEquipmentId: integer('user_equipment_id')
    .notNull()
    .references(() => userEquipment.id),
  value: integer('value').notNull(),
  recordedAt: integer('recorded_at', { mode: 'timestamp' }).notNull(),
})
