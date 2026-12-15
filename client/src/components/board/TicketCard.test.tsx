import '@/lib/i18n'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import TicketCard from './TicketCard'
import type { Ticket, Unit } from '@/types'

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

function renderCard(unit: Unit, ticketOverrides: Partial<Ticket> = {}) {
  renderWithClient(
    <TicketCard
      ticket={makeTicket(ticketOverrides)}
      currentValue={1000}
      valuePerDay={null}
      unit={unit}
      userEquipmentId={1}
    />,
  )
}

describe('TicketCard', () => {
  it('shows a km-labeled remaining badge for unit "km"', () => {
    renderCard('km')
    expect(screen.getByText('200 km restants')).toBeInTheDocument()
  })

  it('shows an hours-labeled remaining badge for unit "hours"', () => {
    renderCard('hours')
    expect(screen.getByText('200 heures restantes')).toBeInTheDocument()
  })

  it('shows no numeric badge for unit "none"', () => {
    renderCard('none')
    expect(screen.queryByText(/restant/)).not.toBeInTheDocument()
  })

  it('shows the done badge with the right unit wording for "km"', () => {
    renderCard('km', { status: 'done', doneValue: 500, doneAt: '2024-01-01T00:00:00.000Z', targetValue: null })
    expect(screen.getByText('Fait à 500 km')).toBeInTheDocument()
  })

  it('shows the done badge as plain "Fait" for unit "none" — never the raw i18n key', () => {
    renderCard('none', { status: 'done', doneValue: 500, doneAt: '2024-01-01T00:00:00.000Z', targetValue: null })
    expect(screen.getByText('Fait')).toBeInTheDocument()
    expect(screen.queryByText('ticket.done.at_value')).not.toBeInTheDocument()
  })
})
