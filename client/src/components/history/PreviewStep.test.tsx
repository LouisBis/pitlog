import '@/lib/i18n'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import PreviewStep from './PreviewStep'
import type { HistoryImportEntry } from '@/types'

const entries: HistoryImportEntry[] = [
  { operation: 'Vidange', doneAt: '2024-01-15T00:00:00.000Z', doneValue: 8000 },
]

describe('PreviewStep', () => {
  it('shows a km-labeled value for unit "km"', () => {
    render(<PreviewStep entries={entries} skipped={[]} unit="km" isPending={false} isError={false} onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByText(/8 000 km/)).toBeInTheDocument()
  })

  it('shows an hours-labeled value for unit "hours"', () => {
    render(<PreviewStep entries={entries} skipped={[]} unit="hours" isPending={false} isError={false} onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.getByText(/8 000 heures/)).toBeInTheDocument()
  })

  it('shows no numeric value for unit "none"', () => {
    render(<PreviewStep entries={entries} skipped={[]} unit="none" isPending={false} isError={false} onConfirm={() => {}} onCancel={() => {}} />)
    expect(screen.queryByText(/8 000/)).not.toBeInTheDocument()
    expect(screen.getByText(/Vidange/)).toBeInTheDocument()
  })
})
