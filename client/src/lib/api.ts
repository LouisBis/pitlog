import log from './logger'
import type {
  AccentSwatch,
  AddEquipmentPayload,
  CatalogEntry,
  CatalogSummary,
  CreateTicketPayload,
  UpdateTicketIntervalPayload,
  Ticket,
  TicketPart,
  TicketStatus,
  UserEquipment,
  VelocityResult,
  CreatePartPayload,
  HistoryImportEntry,
} from '@/types'

export interface UpdateTicketPayload {
  operation?: string
  targetValue?: number | null
}

// --- HTTP primitives ---

/** Typed error that carries the HTTP status and parsed response body.
 *  Lets callers branch on status code without parsing the error message. */
export class ApiError extends Error {
  readonly status: number
  readonly statusText: string
  readonly body: unknown

  constructor(status: number, statusText: string, body: unknown = null) {
    super(`${status} ${statusText}`)
    this.name = 'ApiError'
    this.status = status
    this.statusText = statusText
    this.body = body
  }
}

const BASE = import.meta.env.VITE_API_URL ?? ''

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...init?.headers },
    ...init,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => null)
    log.error(`[api] ${init?.method ?? 'GET'} ${path} → ${res.status} ${res.statusText}`, body)
    throw new ApiError(res.status, res.statusText, body)
  }
  // res.json() throws a SyntaxError on a 204 No Content response (empty body)
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

// --- API endpoints ---

export const api = {
  getUserEquipment: () => request<UserEquipment[]>('/api/v1/user-equipment'),

  addEquipment: (data: AddEquipmentPayload) =>
    request<UserEquipment>('/api/v1/user-equipment', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getTickets: (userEquipmentId: number) => request<Ticket[]>(`/api/v1/tickets?userEquipmentId=${userEquipmentId}`),

  createTicket: (data: CreateTicketPayload) =>
    request<Ticket>('/api/v1/tickets', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  patchTicketStatus: (id: number, status: TicketStatus) =>
    request<Ticket>(`/api/v1/tickets/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getVelocity: (userEquipmentId: number) =>
    request<VelocityResult | null>(`/api/v1/user-equipment/${userEquipmentId}/velocity`),

  importIntervals: (userEquipmentId: number) =>
    request<{ created: number }>(`/api/v1/user-equipment/${userEquipmentId}/import-intervals`, {
      method: 'POST',
    }),

  updateValue: (userEquipmentId: number, value: number) =>
    request<{ id: number; currentValue: number }>(`/api/v1/user-equipment/${userEquipmentId}/value`, {
      method: 'PATCH',
      body: JSON.stringify({ value }),
    }),

  setAccentColor: (userEquipmentId: number, accentColor: AccentSwatch | null) =>
    request<{ id: number; accentColor: AccentSwatch | null }>(
      `/api/v1/user-equipment/${userEquipmentId}/accent-color`,
      { method: 'PATCH', body: JSON.stringify({ accentColor }) },
    ),

  patchTicketInterval: (id: number, data: UpdateTicketIntervalPayload) =>
    request<Ticket>(`/api/v1/tickets/${id}/interval`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  updateTicket: (id: number, data: UpdateTicketPayload) =>
    request<Ticket>(`/api/v1/tickets/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteTicket: (id: number) => request<void>(`/api/v1/tickets/${id}`, { method: 'DELETE' }),

  deleteEquipment: (userEquipmentId: number) =>
    request<void>(`/api/v1/user-equipment/${userEquipmentId}`, {
      method: 'DELETE',
    }),

  importHistory: (userEquipmentId: number, entries: HistoryImportEntry[]) =>
    request<{ created: number; regenerated: number }>(`/api/v1/user-equipment/${userEquipmentId}/history/import`, {
      method: 'POST',
      body: JSON.stringify({ entries }),
    }),

  getTicketParts: (ticketId: number) => request<TicketPart[]>(`/api/v1/tickets/${ticketId}/parts`),

  addTicketPart: (ticketId: number, data: CreatePartPayload) =>
    request<TicketPart>(`/api/v1/tickets/${ticketId}/parts`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteTicketPart: (ticketId: number, partId: number) =>
    request<void>(`/api/v1/tickets/${ticketId}/parts/${partId}`, {
      method: 'DELETE',
    }),

  updateTicketPhoto: (id: number, photoBase64: string) =>
    request<Ticket>(`/api/v1/tickets/${id}/photo`, {
      method: 'PUT',
      body: JSON.stringify({ photoBase64 }),
    }),

  deleteTicketPhoto: (id: number) => request<void>(`/api/v1/tickets/${id}/photo`, { method: 'DELETE' }),

  getCatalogSummaries: () => request<CatalogSummary[]>('/api/v1/catalog'),

  getCatalogEntry: (slug: string) => request<CatalogEntry>(`/api/v1/catalog/${slug}`),
}
