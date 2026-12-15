import '@/lib/i18n'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TicketEditForm from './TicketEditForm'
import type { Ticket } from '@/types'

function makeTicket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 1,
    userEquipmentId: 1,
    catalogSlug: null,
    intervalSlug: null,
    customIntervalId: null,
    operation: 'Vidange',
    status: 'todo',
    targetValue: 1200,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
    ...overrides,
  }
}

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('TicketEditForm', () => {
  it('shows a km-labeled target-value field for unit "km"', () => {
    renderWithClient(
      <TicketEditForm ticket={makeTicket()} userEquipmentId={1} unit="km" forceEdit={false} onClose={() => {}} />,
    )
    expect(screen.getByPlaceholderText('Km cible (optionnel)')).toBeInTheDocument()
  })

  it('shows an hours-labeled target-value field for unit "hours"', () => {
    renderWithClient(
      <TicketEditForm ticket={makeTicket()} userEquipmentId={1} unit="hours" forceEdit={false} onClose={() => {}} />,
    )
    expect(screen.getByPlaceholderText('Heures cible (optionnel)')).toBeInTheDocument()
  })

  it('hides the target-value field for unit "none"', () => {
    renderWithClient(
      <TicketEditForm ticket={makeTicket()} userEquipmentId={1} unit="none" forceEdit={false} onClose={() => {}} />,
    )
    expect(screen.queryByPlaceholderText('Km cible (optionnel)')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Heures cible (optionnel)')).not.toBeInTheDocument()
  })
})
