/** Catalog interval from a JSON catalog entry. */
export interface CatalogInterval {
  slug: string
  operation: string
  km: number | null
  days: number | null
}

/** Torque specification from a catalog entry. */
export interface TorqueSpec {
  slug: string
  /** Mechanical category this spec belongs to — used for grouping on the reference page. */
  category: CategorySlug
  component: string
  nm: number
  note: string | null
  related_intervals: string[]
}

/** One of the fixed mechanical categories in the catalog. */
export type CategorySlug = 'engine' | 'cooling' | 'fuel' | 'transmission' | 'brakes' | 'chassis' | 'tires'

/** A group of intervals sharing the same mechanical category. */
export interface CatalogCategory {
  slug: CategorySlug
  intervals: CatalogInterval[]
}

/** Full catalog entry (brand + model + categories + torque specs). */
export interface CatalogEntry {
  slug: string
  brand: string
  model: string
  year_start: number
  year_end: number | null
  categories: CatalogCategory[]
  torque_specs: TorqueSpec[]
}

/** Summary returned by GET /api/v1/catalog (no intervals/torque_specs). */
export interface CatalogSummary {
  slug: string
  brand: string
  model: string
  year_start: number
  year_end: number | null
}

export type EquipmentType = 'motorcycle' | 'tractor' | 'bike' | 'other'
export type Unit = 'km' | 'hours' | 'none'

export interface AddEquipmentPayload {
  brand: string
  model: string
  year?: number
  equipmentType: EquipmentType
  unit?: Unit
  currentValue?: number
}

export const TICKET_STATUSES = ['todo', 'part_ordered', 'in_progress', 'done'] as const
export type TicketStatus = (typeof TICKET_STATUSES)[number]

/** Equipment owned by the user, joined with catalogue data for display. */
/** Swatch key for a custom equipment's accent color. Catalog motorcycles use a fixed brand lookup instead. */
export type AccentSwatch = 'red' | 'blue' | 'green' | 'lime' | 'teal' | 'purple' | 'orange' | 'pink'

export interface UserEquipment {
  id: number
  currentValue: number
  unit: Unit
  acquiredAt: string
  equipmentId: number
  brand: string
  model: string
  year: number | null
  equipmentType: EquipmentType
  isCustom: boolean
  catalogSlug: string | null
  /** User-chosen swatch key, non-catalog equipment only. Null = default brass accent. */
  accentColor: AccentSwatch | null
}

/** Maintenance ticket on the kanban board. */
export interface Ticket {
  id: number
  userEquipmentId: number
  /** Set for catalog motorcycle tickets. Paired with intervalSlug. */
  catalogSlug: string | null
  /** Slug of the catalog interval this ticket tracks. */
  intervalSlug: string | null
  /** Set for custom motorcycle tickets. */
  customIntervalId: number | null
  operation: string
  status: TicketStatus
  /** Odometer/hour value at which the operation is due. */
  targetValue: number | null
  targetDate: string | null
  doneValue: number | null
  doneAt: string | null
  /** User-overridden recurrence in value units (supersedes catalogue interval). */
  customValue: number | null
  /** User-overridden recurrence in days (supersedes catalogue interval). */
  customDays: number | null
  /** Base64 data URI of the photo attached to a done ticket, or null. */
  photoBase64: string | null
}

/** Predictive velocity derived from the user's usage history. */
export interface VelocityResult {
  /** Average value (km/hours) accrued per day over the sliding window. */
  valuePerDay: number
  /** Number of usage readings used in this computation (max 10). */
  dataPoints: number
  /** Calendar days spanned by the sliding window. */
  periodDays: number
}

export interface CreateTicketPayload {
  userEquipmentId: number
  operation: string
  catalogSlug?: string
  intervalSlug?: string
  targetValue?: number
  targetDate?: string
}

export interface UpdateTicketIntervalPayload {
  customValue?: number | null
  customDays?: number | null
  operation?: string
}

export interface TicketPart {
  id: number
  ticketId: number
  name: string
  brand: string | null
  reference: string | null
  quantity: number
  url: string | null
}

export interface CreatePartPayload {
  name: string
  brand?: string
  reference?: string
  quantity?: number
  url?: string
}

/** One row of imported maintenance history, normalized from CSV or JSON before POSTing. */
export interface HistoryImportEntry {
  operation: string
  doneAt: string
  doneValue: number
  catalogSlug?: string
  intervalSlug?: string
  customIntervalId?: number
  photoBase64?: string
}
