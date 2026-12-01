import { http, HttpResponse } from 'msw'
import type {
  CreatePartPayload,
  CreateTicketPayload,
  TicketStatus,
  UpdateTicketIntervalPayload,
  HistoryImportEntry,
  UserEquipment,
} from '@/types'
import {
  mockCatalogEntries,
  mockCatalogSummaries,
  mockUserEquipment,
  mockTickets,
  mockParts,
  mockVelocity,
  nextId,
  nextMockPartId,
} from './data'
import type { UpdateTicketPayload } from '@/lib/api'

export const handlers = [
  http.get('*/api/v1/catalog', () => {
    return HttpResponse.json(mockCatalogSummaries)
  }),

  http.get('*/api/v1/catalog/:slug', ({ params }) => {
    const entry = mockCatalogEntries.find((e) => e.slug === params.slug)
    if (!entry) return new HttpResponse(null, { status: 404 })
    return HttpResponse.json(entry)
  }),

  http.get('*/api/v1/user-equipment', () => {
    return HttpResponse.json(mockUserEquipment)
  }),

  http.get('*/api/v1/user-equipment/:id/velocity', ({ params }) => {
    const id = Number(params.id)
    if (!mockUserEquipment.find((m) => m.id === id)) {
      return new HttpResponse(null, { status: 404 })
    }
    return HttpResponse.json(mockVelocity)
  }),

  http.patch('*/api/v1/user-equipment/:id/value', async ({ params, request }) => {
    const id = Number(params.id)
    const equip = mockUserEquipment.find((m) => m.id === id)
    if (!equip) return new HttpResponse(null, { status: 404 })
    const body = (await request.json()) as { value: number }
    if (body.value <= equip.currentValue) return new HttpResponse(null, { status: 400 })
    equip.currentValue = body.value
    return HttpResponse.json({ id: equip.id, currentValue: equip.currentValue })
  }),

  http.patch('*/api/v1/user-equipment/:id/accent-color', async ({ params, request }) => {
    const id = Number(params.id)
    const equip = mockUserEquipment.find((m) => m.id === id)
    if (!equip) return new HttpResponse(null, { status: 404 })
    if (!equip.isCustom) return new HttpResponse(null, { status: 422 })
    const body = (await request.json()) as { accentColor: UserEquipment['accentColor'] }
    equip.accentColor = body.accentColor
    return HttpResponse.json({ id: equip.id, accentColor: equip.accentColor })
  }),

  http.delete('*/api/v1/user-equipment/:id', ({ params }) => {
    const id = Number(params.id)
    const idx = mockUserEquipment.findIndex((m) => m.id === id)
    if (idx === -1) return new HttpResponse(null, { status: 404 })
    const ticketIds = mockTickets.filter((t) => t.userEquipmentId === id).map((t) => t.id)
    ticketIds.forEach((tid) => {
      const pi = mockParts.findIndex((p) => p.ticketId === tid)
      if (pi !== -1) mockParts.splice(pi, 1)
    })
    mockTickets.splice(0, mockTickets.length, ...mockTickets.filter((t) => t.userEquipmentId !== id))
    mockUserEquipment.splice(idx, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  http.post('*/api/v1/user-equipment', async ({ request }) => {
    const body = (await request.json()) as { brand: string; model: string; year?: number; currentValue?: number }
    const equip: UserEquipment = {
      id: nextId(),
      currentValue: body.currentValue ?? 0,
      unit: 'km',
      acquiredAt: new Date().toISOString(),
      equipmentId: nextId(),
      brand: body.brand,
      model: body.model,
      year: body.year ?? null,
      equipmentType: 'other',
      isCustom: true,
      catalogSlug: null,
      accentColor: null,
    }
    mockUserEquipment.push(equip)
    return HttpResponse.json(equip, { status: 201 })
  }),

  http.post('*/api/v1/user-equipment/:id/import-intervals', ({ params }) => {
    const id = Number(params.id)
    if (!mockUserEquipment.find((m) => m.id === id)) {
      return new HttpResponse(null, { status: 404 })
    }
    return HttpResponse.json({ created: 0 })
  }),

  http.post('*/api/v1/user-equipment/:id/history/import', async ({ params, request }) => {
    const id = Number(params.id)
    if (!mockUserEquipment.find((m) => m.id === id)) {
      return new HttpResponse(null, { status: 404 })
    }
    const body = (await request.json()) as { entries: HistoryImportEntry[] }
    if (body.entries.length === 0) {
      return new HttpResponse(null, { status: 400 })
    }
    for (const e of body.entries) {
      mockTickets.push({
        id: nextId(),
        userEquipmentId: id,
        catalogSlug: e.catalogSlug ?? null,
        intervalSlug: e.intervalSlug ?? null,
        customIntervalId: e.customIntervalId ?? null,
        operation: e.operation,
        status: 'done',
        targetValue: null,
        targetDate: null,
        doneValue: e.doneValue,
        doneAt: e.doneAt,
        customValue: null,
        customDays: null,
        photoBase64: e.photoBase64 ?? null,
      })
    }
    return HttpResponse.json({ created: body.entries.length, regenerated: 0 }, { status: 201 })
  }),

  http.get('*/api/v1/tickets', ({ request }) => {
    const url = new URL(request.url)
    const userEquipmentId = Number(url.searchParams.get('userEquipmentId'))
    return HttpResponse.json(mockTickets.filter((t) => t.userEquipmentId === userEquipmentId))
  }),

  http.post('*/api/v1/tickets', async ({ request }) => {
    const body = (await request.json()) as CreateTicketPayload
    const ticket = {
      id: nextId(),
      userEquipmentId: body.userEquipmentId,
      catalogSlug: body.catalogSlug ?? null,
      intervalSlug: body.intervalSlug ?? null,
      customIntervalId: null,
      operation: body.operation,
      status: 'todo' as TicketStatus,
      targetValue: body.targetValue ?? null,
      targetDate: body.targetDate ?? null,
      doneValue: null,
      doneAt: null,
      customValue: null,
      customDays: null,
      photoBase64: null,
    }
    mockTickets.push(ticket)
    return HttpResponse.json(ticket, { status: 201 })
  }),

  http.patch('*/api/v1/tickets/:id/status', async ({ params, request }) => {
    const id = Number(params.id)
    const body = (await request.json()) as { status: TicketStatus }
    const ticket = mockTickets.find((t) => t.id === id)
    if (!ticket) return new HttpResponse(null, { status: 404 })

    ticket.status = body.status

    if (body.status === 'done') {
      const equip = mockUserEquipment.find((m) => m.id === ticket.userEquipmentId)
      ticket.doneValue = equip?.currentValue ?? null
      ticket.doneAt = new Date().toISOString()

      if (ticket.catalogSlug && ticket.intervalSlug && ticket.doneValue !== null) {
        const entry = mockCatalogEntries.find((e) => e.slug === ticket.catalogSlug)
        const interval = entry?.categories.flatMap((c) => c.intervals).find((i) => i.slug === ticket.intervalSlug)
        if (interval) {
          const nextTargetValue = interval.km !== null ? ticket.doneValue + interval.km : null
          const nextTargetDate =
            interval.days !== null
              ? new Date(Date.now() + interval.days * 24 * 60 * 60 * 1000).toISOString()
              : null
          mockTickets.push({
            id: nextId(),
            userEquipmentId: ticket.userEquipmentId,
            catalogSlug: ticket.catalogSlug,
            intervalSlug: ticket.intervalSlug,
            customIntervalId: null,
            operation: ticket.operation,
            status: 'todo',
            targetValue: nextTargetValue,
            targetDate: nextTargetDate,
            doneValue: null,
            doneAt: null,
            customValue: null,
            customDays: null,
            photoBase64: null,
          })
        }
      }
    }

    return HttpResponse.json(ticket)
  }),

  http.patch('*/api/v1/tickets/:id/interval', async ({ params, request }) => {
    const id = Number(params.id)
    const body = (await request.json()) as UpdateTicketIntervalPayload
    const ticket = mockTickets.find((t) => t.id === id)
    if (!ticket) return new HttpResponse(null, { status: 404 })
    ticket.customValue = body.customValue ?? null
    ticket.customDays = body.customDays ?? null
    if (body.operation !== undefined) ticket.operation = body.operation
    return HttpResponse.json(ticket)
  }),

  http.patch('*/api/v1/tickets/:id', async ({ params, request }) => {
    const id = Number(params.id)
    const body = (await request.json()) as UpdateTicketPayload
    const ticket = mockTickets.find((t) => t.id === id)
    if (!ticket) return new HttpResponse(null, { status: 404 })
    if (body.operation !== undefined) ticket.operation = body.operation
    if (body.targetValue !== undefined) ticket.targetValue = body.targetValue
    return HttpResponse.json(ticket)
  }),

  http.delete('*/api/v1/tickets/:id', ({ params }) => {
    const id = Number(params.id)
    const idx = mockTickets.findIndex((t) => t.id === id)
    if (idx === -1) return new HttpResponse(null, { status: 404 })
    mockParts.splice(0, mockParts.length, ...mockParts.filter((p) => p.ticketId !== id))
    mockTickets.splice(idx, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  http.get('*/api/v1/tickets/:id/parts', ({ params }) => {
    const ticketId = Number(params.id)
    if (!mockTickets.find((t) => t.id === ticketId)) {
      return new HttpResponse(null, { status: 404 })
    }
    return HttpResponse.json(mockParts.filter((p) => p.ticketId === ticketId))
  }),

  http.post('*/api/v1/tickets/:id/parts', async ({ params, request }) => {
    const ticketId = Number(params.id)
    if (!mockTickets.find((t) => t.id === ticketId)) {
      return new HttpResponse(null, { status: 404 })
    }
    const body = (await request.json()) as CreatePartPayload
    const part = {
      id: nextMockPartId(),
      ticketId,
      name: body.name,
      brand: body.brand ?? null,
      reference: body.reference ?? null,
      quantity: body.quantity ?? 1,
      url: body.url ?? null,
    }
    mockParts.push(part)
    return HttpResponse.json(part, { status: 201 })
  }),

  http.delete('*/api/v1/tickets/:id/parts/:partId', ({ params }) => {
    const ticketId = Number(params.id)
    const partId = Number(params.partId)
    const idx = mockParts.findIndex((p) => p.id === partId && p.ticketId === ticketId)
    if (idx === -1) return new HttpResponse(null, { status: 404 })
    mockParts.splice(idx, 1)
    return new HttpResponse(null, { status: 204 })
  }),

  http.put('*/api/v1/tickets/:id/photo', async ({ params, request }) => {
    const id = Number(params.id)
    const ticket = mockTickets.find((t) => t.id === id)
    if (!ticket) return new HttpResponse(null, { status: 404 })
    if (ticket.status !== 'done') return new HttpResponse(null, { status: 409 })
    const body = (await request.json()) as { photoBase64: string }
    ticket.photoBase64 = body.photoBase64
    return HttpResponse.json(ticket)
  }),

  http.delete('*/api/v1/tickets/:id/photo', ({ params }) => {
    const id = Number(params.id)
    const ticket = mockTickets.find((t) => t.id === id)
    if (!ticket) return new HttpResponse(null, { status: 404 })
    ticket.photoBase64 = null
    return new HttpResponse(null, { status: 204 })
  }),
]
