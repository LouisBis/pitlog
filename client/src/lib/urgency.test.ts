import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { getUrgency, getValueRemaining, getEstimatedDays } from './urgency'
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
    targetValue: null,
    targetDate: null,
    doneValue: null,
    doneAt: null,
    customValue: null,
    customDays: null,
    photoBase64: null,
    ...overrides,
  }
}

// Fixed "now" for all date-based tests
const NOW = new Date('2026-01-01T00:00:00Z')

describe('getUrgency', () => {
  beforeEach(() => vi.setSystemTime(NOW))
  afterEach(() => vi.useRealTimers())

  it('returns ok for a done ticket regardless of km or date', () => {
    const ticket = makeTicket({
      status: 'done',
      targetValue: 100,
      targetDate: '2026-01-02',
    })
    expect(getUrgency(ticket, 5000)).toBe('ok')
  })

  it('returns ok when no targetKm and no targetDate', () => {
    expect(getUrgency(makeTicket(), 5000)).toBe('ok')
  })

  describe('km-based urgency', () => {
    it('returns urgent when remaining ≤ 200 km', () => {
      expect(getUrgency(makeTicket({ targetValue: 5100 }), 5000)).toBe('urgent')
      expect(getUrgency(makeTicket({ targetValue: 5200 }), 5000)).toBe('urgent')
    })

    it('returns warning when remaining between 201 and 500 km', () => {
      expect(getUrgency(makeTicket({ targetValue: 5201 }), 5000)).toBe('warning')
      expect(getUrgency(makeTicket({ targetValue: 5500 }), 5000)).toBe('warning')
    })

    it('returns ok when remaining > 500 km', () => {
      expect(getUrgency(makeTicket({ targetValue: 5501 }), 5000)).toBe('ok')
    })

    it('returns urgent when already overdue (remaining < 0)', () => {
      expect(getUrgency(makeTicket({ targetValue: 4900 }), 5000)).toBe('urgent')
    })
  })

  describe('estimated days via kmPerDay', () => {
    it('returns urgent when estimated days ≤ 14', () => {
      // 300 km remaining at 30 km/day = 10 days
      expect(getUrgency(makeTicket({ targetValue: 5300 }), 5000, 30)).toBe('urgent')
    })

    it('returns warning when estimated days between 15 and 30', () => {
      // 300 km remaining at 15 km/day = 20 days
      expect(getUrgency(makeTicket({ targetValue: 5300 }), 5000, 15)).toBe('warning')
    })

    it('ignores kmPerDay when 0 or negative', () => {
      expect(getUrgency(makeTicket({ targetValue: 5300 }), 5000, 0)).toBe('warning')
      expect(getUrgency(makeTicket({ targetValue: 5300 }), 5000, -5)).toBe('warning')
    })
  })

  describe('date-based urgency', () => {
    it('returns urgent when targetDate is within 14 days', () => {
      expect(getUrgency(makeTicket({ targetDate: '2026-01-10' }), 5000)).toBe('urgent')
    })

    it('returns warning when targetDate is between 15 and 30 days', () => {
      expect(getUrgency(makeTicket({ targetDate: '2026-01-20' }), 5000)).toBe('warning')
    })

    it('returns ok when targetDate is more than 30 days away', () => {
      expect(getUrgency(makeTicket({ targetDate: '2026-02-15' }), 5000)).toBe('ok')
    })
  })

  describe('maxUrgency — worst signal wins', () => {
    it('returns urgent when km is warning but date is urgent', () => {
      // 400 km remaining → warning; date in 5 days → urgent
      const ticket = makeTicket({ targetValue: 5400, targetDate: '2026-01-06' })
      expect(getUrgency(ticket, 5000)).toBe('urgent')
    })

    it('returns urgent when date is ok but km is urgent', () => {
      const ticket = makeTicket({ targetValue: 5100, targetDate: '2026-02-15' })
      expect(getUrgency(ticket, 5000)).toBe('urgent')
    })
  })
})

describe('getValueRemaining', () => {
  it('returns null for a done ticket', () => {
    expect(getValueRemaining(makeTicket({ status: 'done', targetValue: 5500 }), 5000)).toBeNull()
  })

  it('returns null when targetKm is null', () => {
    expect(getValueRemaining(makeTicket(), 5000)).toBeNull()
  })

  it('returns positive remaining km', () => {
    expect(getValueRemaining(makeTicket({ targetValue: 5500 }), 5000)).toBe(500)
  })

  it('returns 0 when exactly at target', () => {
    expect(getValueRemaining(makeTicket({ targetValue: 5000 }), 5000)).toBe(0)
  })

  it('returns negative value when overdue', () => {
    expect(getValueRemaining(makeTicket({ targetValue: 4800 }), 5000)).toBe(-200)
  })
})

describe('getEstimatedDays', () => {
  it('returns null for a done ticket', () => {
    expect(getEstimatedDays(makeTicket({ status: 'done', targetValue: 5500 }), 5000, 20)).toBeNull()
  })

  it('returns null when targetKm is null', () => {
    expect(getEstimatedDays(makeTicket(), 5000, 20)).toBeNull()
  })

  it('returns null when kmPerDay is 0 or negative', () => {
    expect(getEstimatedDays(makeTicket({ targetValue: 5500 }), 5000, 0)).toBeNull()
    expect(getEstimatedDays(makeTicket({ targetValue: 5500 }), 5000, -10)).toBeNull()
  })

  it('returns null when already overdue (days ≤ 0)', () => {
    expect(getEstimatedDays(makeTicket({ targetValue: 4900 }), 5000, 20)).toBeNull()
  })

  it('returns rounded estimated days', () => {
    // 500 km at 20 km/day = 25 days
    expect(getEstimatedDays(makeTicket({ targetValue: 5500 }), 5000, 20)).toBe(25)
  })

  it('rounds to nearest day', () => {
    // 100 km at 30 km/day = 3.33 → 3
    expect(getEstimatedDays(makeTicket({ targetValue: 5100 }), 5000, 30)).toBe(3)
  })
})
