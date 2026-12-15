import '@/lib/i18n'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import KmUpdateForm from './KmUpdateForm'

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('KmUpdateForm', () => {
  it('shows a km-labeled placeholder for unit "km"', () => {
    renderWithClient(<KmUpdateForm userEquipmentId={1} currentValue={1000} unit="km" onClose={() => {}} />)
    expect(screen.getByPlaceholderText('Nouveau km')).toBeInTheDocument()
  })

  it('shows an hours-labeled placeholder for unit "hours"', () => {
    renderWithClient(<KmUpdateForm userEquipmentId={1} currentValue={1000} unit="hours" onClose={() => {}} />)
    expect(screen.getByPlaceholderText('Nouvelles heures')).toBeInTheDocument()
  })

  it('sets the input min one above the current value so the browser rejects a lower reading', () => {
    renderWithClient(<KmUpdateForm userEquipmentId={1} currentValue={1000} unit="km" onClose={() => {}} />)
    expect(screen.getByPlaceholderText('Nouveau km')).toHaveAttribute('min', '1001')
  })
})
