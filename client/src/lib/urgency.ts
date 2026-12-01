import type { Ticket } from '@/types'

export type Urgency = 'urgent' | 'warning' | 'ok'

const MS_PER_DAY = 1000 * 60 * 60 * 24

// Thresholds: ≤14 days / ≤200 value units = urgent, ≤30 days / ≤500 value units = warning
function urgencyFromDays(days: number): Urgency {
  if (days <= 14) return 'urgent'
  if (days <= 30) return 'warning'
  return 'ok'
}

/** Returns the more severe of two urgency levels.
 *  Used when both a value deadline and a date deadline apply to the same ticket. */
function maxUrgency(a: Urgency, b: Urgency): Urgency {
  const rank: Record<Urgency, number> = { urgent: 2, warning: 1, ok: 0 }
  return rank[a] >= rank[b] ? a : b
}

/** Computes the urgency level for a ticket given the current value and optional velocity. */
export function getUrgency(ticket: Ticket, currentValue: number, valuePerDay?: number | null): Urgency {
  if (ticket.status === 'done') return 'ok'

  let urgency: Urgency = 'ok'

  if (ticket.targetValue !== null) {
    const remaining = ticket.targetValue - currentValue
    if (remaining <= 200) urgency = maxUrgency(urgency, 'urgent')
    else if (remaining <= 500) urgency = maxUrgency(urgency, 'warning')

    // If velocity is known, also derive urgency from estimated arrival time
    if (valuePerDay && valuePerDay > 0) {
      const estimatedDays = remaining / valuePerDay
      urgency = maxUrgency(urgency, urgencyFromDays(estimatedDays))
    }
  }

  if (ticket.targetDate !== null) {
    const daysUntil = (new Date(ticket.targetDate).getTime() - Date.now()) / MS_PER_DAY
    urgency = maxUrgency(urgency, urgencyFromDays(daysUntil))
  }

  return urgency
}

/** Returns the value remaining until the ticket is due, or null if not applicable. */
export function getValueRemaining(ticket: Ticket, currentValue: number): number | null {
  if (ticket.status === 'done' || ticket.targetValue === null) return null
  return ticket.targetValue - currentValue
}

/** Returns the estimated number of days until due based on velocity, or null if not computable. */
export function getEstimatedDays(ticket: Ticket, currentValue: number, valuePerDay: number): number | null {
  if (ticket.status === 'done' || ticket.targetValue === null || valuePerDay <= 0) return null
  const days = Math.round((ticket.targetValue - currentValue) / valuePerDay)
  return days <= 0 ? null : days
}
