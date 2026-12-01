import { resolve } from 'path'
import { fileURLToPath } from 'url'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema/index.js'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

const sqlite = new Database(process.env.DB_PATH ?? './data/pitlog.db')
sqlite.pragma('journal_mode = WAL')

export const db = drizzle(sqlite, { schema })

// `migrate()` runs every pending migration inside one transaction, and SQLite silently
// no-ops any `PRAGMA foreign_keys` toggle issued mid-transaction — so a rebuild migration's
// own `PRAGMA foreign_keys=OFF` has no effect. better-sqlite3 enables foreign_keys by
// default, so it must be turned off here, before migrate() opens that transaction, and
// back on only once the migration has committed.
sqlite.pragma('foreign_keys = OFF')
migrate(db, { migrationsFolder: resolve(__dirname, 'migrations') })
sqlite.pragma('foreign_keys = ON')
