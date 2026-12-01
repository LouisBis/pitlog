import Papa from 'papaparse'
import type { Ticket, Unit } from '@/types'
import { getOperationLabel } from './catalogI18n'

const FALLBACK_BY_UNIT: Record<Unit, string> = { km: 'km', hours: 'heures', none: 'valeur' }

/** Builds a spreadsheet-readable CSV (date, operation, value) from an equipment's done tickets.
 *  The value column header reflects the equipment's unit (km/heures/valeur). */
export function buildCsvExport(tickets: Ticket[], unit: Unit, t: (key: string, fallback: string) => string): string {
  const valueHeader = t(`history.export.column_value_${unit}`, FALLBACK_BY_UNIT[unit])
  const rows = tickets.map((tk) => ({
    date: tk.doneAt ? tk.doneAt.slice(0, 10) : '',
    operation: getOperationLabel(tk, t),
    [valueHeader]: tk.doneValue ?? '',
  }))
  return Papa.unparse(rows, { columns: ['date', 'operation', valueHeader] })
}

/** Builds a full-fidelity JSON backup — the exact shape the JSON import path expects back. */
export function buildJsonExport(tickets: Ticket[]): string {
  const entries = tickets.map((tk) => ({
    operation: tk.operation,
    doneAt: tk.doneAt,
    doneValue: tk.doneValue,
    catalogSlug: tk.catalogSlug,
    intervalSlug: tk.intervalSlug,
    customIntervalId: tk.customIntervalId,
    photoBase64: tk.photoBase64,
  }))
  return JSON.stringify(entries, null, 2)
}

/** Triggers a browser download of the given text content. */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
