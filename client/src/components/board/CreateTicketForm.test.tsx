import '@/lib/i18n'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import CreateTicketForm from './CreateTicketForm'

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('CreateTicketForm', () => {
  it('shows km-labeled target/interval placeholders for unit "km"', () => {
    renderWithClient(<CreateTicketForm userEquipmentId={1} unit="km" onClose={() => {}} />)
    expect(screen.getByPlaceholderText('Km cible (optionnel)')).toBeInTheDocument()
  })

  it('shows hours-labeled target/interval placeholders for unit "hours"', () => {
    renderWithClient(<CreateTicketForm userEquipmentId={1} unit="hours" onClose={() => {}} />)
    expect(screen.getByPlaceholderText('Heures cible (optionnel)')).toBeInTheDocument()
  })

  it('hides the target-value field for unit "none"', () => {
    renderWithClient(<CreateTicketForm userEquipmentId={1} unit="none" onClose={() => {}} />)
    expect(screen.queryByPlaceholderText('Km cible (optionnel)')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Heures cible (optionnel)')).not.toBeInTheDocument()
  })

  it('hides the recurring interval-value field for unit "none" but still allows interval days', async () => {
    renderWithClient(<CreateTicketForm userEquipmentId={1} unit="none" onClose={() => {}} />)
    await userEvent.click(screen.getByRole('switch'))
    expect(screen.queryByPlaceholderText('Tous les X km (optionnel)')).not.toBeInTheDocument()
    expect(screen.getByPlaceholderText('Tous les X jours (optionnel)')).toBeInTheDocument()
  })
})
