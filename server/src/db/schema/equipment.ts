import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const equipment = sqliteTable('equipment', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  brand: text('brand').notNull(),
  model: text('model').notNull(),
  year: integer('year'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
  catalogSlug: text('catalog_slug'),
})
