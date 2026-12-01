import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const EQUIPMENT_TYPES = ['motorcycle', 'tractor', 'bike', 'other'] as const
export type EquipmentType = (typeof EQUIPMENT_TYPES)[number]

export const equipment = sqliteTable('equipment', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  brand: text('brand').notNull(),
  model: text('model').notNull(),
  year: integer('year'),
  equipmentType: text('equipment_type', { enum: EQUIPMENT_TYPES }).notNull().default('motorcycle'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
  catalogSlug: text('catalog_slug'),
})
