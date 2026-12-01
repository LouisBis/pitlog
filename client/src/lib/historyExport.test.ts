import { describe, it, expect } from 'vitest'
import { buildCsvExport, buildJsonExport } from './historyExport'
import type { Ticket } from '@/types'

const ticket: Ticket = {
  id: 1,
  userEquipmentId: 1,
  catalogSlug: null,
  intervalSlug: null,
  customIntervalId: null,
  operation: 'Vidange moteur',
  status: 'done',
  targetValue: null,
  targetDate: null,
  doneValue: 8000,
  doneAt: '2024-01-15T00:00:00.000Z',
  customValue: null,
  customDays: null,
  photoBase64: null,
}

const t = (_key: string, fallback: string) => fallback

describe('buildCsvExport', () => {
  it('produces a CSV with date/operation/km columns for unit "km"', () => {
    const csv = buildCsvExport([ticket], 'km', t)
    expect(csv).toContain('date,operation,km')
    expect(csv).toContain('2024-01-15,Vidange moteur,8000')
  })

  it('produces a CSV with an heures column for unit "hours"', () => {
    const csv = buildCsvExport([ticket], 'hours', t)
    expect(csv).toContain('date,operation,heures')
    expect(csv).toContain('2024-01-15,Vidange moteur,8000')
  })

  it('produces a CSV with a valeur column for unit "none"', () => {
    const csv = buildCsvExport([ticket], 'none', t)
    expect(csv).toContain('date,operation,valeur')
  })
})

describe('buildJsonExport', () => {
  it('produces a JSON array matching the import entry shape', () => {
    const json = JSON.parse(buildJsonExport([ticket]))
    expect(json).toEqual([
      {
        operation: 'Vidange moteur',
        doneAt: '2024-01-15T00:00:00.000Z',
        doneValue: 8000,
        catalogSlug: null,
        intervalSlug: null,
        customIntervalId: null,
        photoBase64: null,
      },
    ])
  })
})
