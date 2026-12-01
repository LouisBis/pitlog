import '@/lib/i18n'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AddEquipmentForm from './AddEquipmentForm'
import type { CatalogSummary } from '@/types'

const catalogue: CatalogSummary[] = [
  { slug: 'suzuki-gsf600-bandit-1995-1999', brand: 'Suzuki', model: 'GSF 600 Bandit', year_start: 1995, year_end: 1999 },
]

function renderWithClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>)
}

describe('AddEquipmentForm', () => {
  it('shows the catalog brand datalist for the motorcycle type by default', () => {
    renderWithClient(<AddEquipmentForm catalogue={catalogue} onClose={() => {}} />)
    const brandInput = screen.getByPlaceholderText('Marque')
    expect(brandInput).toHaveAttribute('list', 'brand-list')
  })

  it('shows a unit selector only when type is "Autre"', async () => {
    renderWithClient(<AddEquipmentForm catalogue={catalogue} onClose={() => {}} />)
    expect(screen.queryByText('Heures')).not.toBeInTheDocument()
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], 'other')
    expect(screen.getByText('Kilomètres')).toBeInTheDocument()
  })

  it('hides the current-value field when unit is "none"', async () => {
    renderWithClient(<AddEquipmentForm catalogue={catalogue} onClose={() => {}} />)
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], 'other')
    await userEvent.selectOptions(screen.getAllByRole('combobox')[1], 'none')
    expect(screen.queryByPlaceholderText('Compteur actuel (km)')).not.toBeInTheDocument()
    expect(screen.queryByPlaceholderText('Heures moteur actuelles')).not.toBeInTheDocument()
  })

  it('shows "Heures moteur actuelles" as the current-value label for a tractor', async () => {
    renderWithClient(<AddEquipmentForm catalogue={catalogue} onClose={() => {}} />)
    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], 'tractor')
    expect(screen.getByPlaceholderText('Heures moteur actuelles')).toBeInTheDocument()
  })

  it('clears brand/model/year/currentValue when switching equipment type', async () => {
    renderWithClient(<AddEquipmentForm catalogue={catalogue} onClose={() => {}} />)

    await userEvent.type(screen.getByPlaceholderText('Marque'), 'Suzuki')
    await userEvent.type(screen.getByPlaceholderText('Modèle'), 'GSF 600 Bandit')

    await userEvent.selectOptions(screen.getAllByRole('combobox')[0], 'tractor')

    expect(screen.getByPlaceholderText('Marque')).toHaveValue('')
    expect(screen.getByPlaceholderText('Modèle')).toHaveValue('')
  })
})
