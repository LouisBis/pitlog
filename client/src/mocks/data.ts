import type { CatalogEntry, CatalogSummary, Ticket, TicketPart, UserEquipment, VelocityResult } from '@/types'

export const mockCatalogEntries: CatalogEntry[] = [
  {
    slug: 'suzuki-gsf600-bandit-1995-1999',
    brand: 'Suzuki',
    model: 'GSF 600 Bandit',
    year_start: 1995,
    year_end: 1999,
    categories: [
      {
        slug: 'engine',
        intervals: [
          { slug: 'oil-change', operation: 'Engine oil change', km: 6000, days: 365 },
          { slug: 'oil-filter', operation: 'Engine oil filter', km: 12000, days: 730 },
          { slug: 'air-filter-inspection', operation: 'Air filter inspection', km: 6000, days: 365 },
          { slug: 'air-filter-replacement', operation: 'Air filter replacement', km: 18000, days: 1095 },
          { slug: 'spark-plugs-replacement', operation: 'Spark plugs replacement', km: 12000, days: 730 },
          { slug: 'valve-clearance-check', operation: 'Valve clearance check', km: 48000, days: null },
        ],
      },
      { slug: 'fuel', intervals: [{ slug: 'fuel-line-replacement', operation: 'Fuel line replacement', km: null, days: 1460 }] },
      { slug: 'transmission', intervals: [{ slug: 'chain-lubrication', operation: 'Drive chain lubrication', km: 1000, days: null }] },
      {
        slug: 'brakes',
        intervals: [
          { slug: 'brake-fluid-replacement', operation: 'Brake fluid replacement', km: null, days: 730 },
          { slug: 'brake-hose-replacement', operation: 'Brake hose replacement', km: null, days: 1460 },
        ],
      },
    ],
    torque_specs: [
      { slug: 'spark-plug', category: 'engine', component: 'Spark plug', nm: 20, note: null, related_intervals: ['spark-plugs-replacement'] },
      { slug: 'oil-drain-bolt', category: 'engine', component: 'Oil drain bolt', nm: 35, note: null, related_intervals: ['oil-change', 'oil-filter'] },
      { slug: 'front-axle', category: 'chassis', component: 'Front wheel axle', nm: 65, note: null, related_intervals: [] },
    ],
  },
  {
    slug: 'kawasaki-kle500-1991-1995',
    brand: 'Kawasaki',
    model: 'KLE 500',
    year_start: 1991,
    year_end: 1995,
    categories: [],
    torque_specs: [],
  },
  {
    slug: 'honda-cb500-1994-2001',
    brand: 'Honda',
    model: 'CB500',
    year_start: 1994,
    year_end: 2001,
    categories: [
      {
        slug: 'engine',
        intervals: [
          { slug: 'oil-change', operation: 'Engine oil change', km: 8000, days: 365 },
          { slug: 'spark-plugs-replacement', operation: 'Spark plugs replacement', km: 16000, days: null },
          { slug: 'air-filter-replacement', operation: 'Air filter replacement', km: 24000, days: null },
        ],
      },
      { slug: 'transmission', intervals: [{ slug: 'chain-lubrication', operation: 'Drive chain lubrication', km: 1000, days: null }] },
      { slug: 'brakes', intervals: [{ slug: 'brake-fluid-replacement', operation: 'Brake fluid replacement', km: null, days: 730 }] },
    ],
    torque_specs: [
      { slug: 'spark-plug', category: 'engine', component: 'Spark plug', nm: 16, note: 'Apply anti-seize compound', related_intervals: ['spark-plugs-replacement'] },
      { slug: 'oil-drain-bolt', category: 'engine', component: 'Oil drain bolt', nm: 30, note: null, related_intervals: ['oil-change'] },
    ],
  },
]

export const mockCatalogSummaries: CatalogSummary[] = mockCatalogEntries.map(({ slug, brand, model, year_start, year_end }) => ({
  slug,
  brand,
  model,
  year_start,
  year_end,
}))

export const mockUserEquipment: UserEquipment[] = [
  {
    id: 1,
    currentValue: 15200,
    unit: 'km',
    acquiredAt: '2021-03-15T00:00:00.000Z',
    equipmentId: 1,
    brand: 'Suzuki',
    model: 'GSF 600 Bandit',
    year: 1997,
    equipmentType: 'motorcycle',
    isCustom: false,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    accentColor: null,
  },
]

export const mockTickets: Ticket[] = [
  // 🔴 overdue by 200 km
  {
    id: 1,
    userEquipmentId: 1,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    intervalSlug: 'oil-change',
    customIntervalId: null,
    operation: 'Vidange moteur',
    status: 'todo',
    targetValue: 15000,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
  },
  // 🔴 150 km left
  {
    id: 2,
    userEquipmentId: 1,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    intervalSlug: 'air-filter-inspection',
    customIntervalId: null,
    operation: 'Filtre à air',
    status: 'todo',
    targetValue: 15350,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
  },
  // 🟠 450 km left
  {
    id: 3,
    userEquipmentId: 1,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    intervalSlug: 'spark-plugs-replacement',
    customIntervalId: null,
    operation: 'Bougies',
    status: 'todo',
    targetValue: 15650,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
  },
  // 🟢 part ordered, 2800 km left
  {
    id: 4,
    userEquipmentId: 1,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    intervalSlug: 'chain-lubrication',
    customIntervalId: null,
    operation: 'Lubrification chaîne',
    status: 'part_ordered',
    targetValue: 18000,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
  },
  // 🟢 in progress, no target
  {
    id: 5,
    userEquipmentId: 1,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    intervalSlug: 'air-filter-inspection',
    customIntervalId: null,
    operation: 'Filtre à air',
    status: 'in_progress',
    targetValue: null,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
  },
  // done — brake fluid, will regenerate on next demo drag to done
  {
    id: 6,
    userEquipmentId: 1,
    catalogSlug: 'suzuki-gsf600-bandit-1995-1999',
    intervalSlug: 'brake-fluid-replacement',
    customIntervalId: null,
    operation: 'Liquide de frein',
    status: 'done',
    targetValue: 14000,
    targetDate: null,
    doneValue: 14050,
    doneAt: '2025-11-20T00:00:00.000Z',
    customValue: null,
    customDays: null,
    photoBase64: null,
  },
]

export const mockParts: TicketPart[] = [
  {
    id: 1,
    ticketId: 1,
    name: 'Filtre à huile',
    brand: 'Mann',
    reference: 'W811/80',
    quantity: 1,
    url: 'https://www.amazon.fr',
  },
  {
    id: 2,
    ticketId: 1,
    name: 'Huile moteur 10W40',
    brand: 'Motul',
    reference: null,
    quantity: 4,
    url: null,
  },
]

let _nextPartId = 3
export function nextMockPartId(): number {
  return _nextPartId++
}

export const mockVelocity: VelocityResult = {
  valuePerDay: 6.99,
  dataPoints: 4,
  periodDays: 458.5,
}

let nextTicketId = 7
export function nextId(): number {
  return nextTicketId++
}
