const MS_PER_DAY = 1000 * 60 * 60 * 24
const VELOCITY_WINDOW_SIZE = 10

export interface UsageEntry {
  value: number
  recordedAt: Date
}

export interface VelocityResult {
  valuePerDay: number
  dataPoints: number
  periodDays: number
}

export function computeVelocity(entries: UsageEntry[], windowSize = VELOCITY_WINDOW_SIZE): VelocityResult | null {
  if (entries.length < 2) return null
  const sorted = [...entries].sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime())
  const window = sorted.slice(-windowSize)

  if (window.length < 2) return null

  const first = window[0]
  const last = window[window.length - 1]

  const periodMs = last.recordedAt.getTime() - first.recordedAt.getTime()
  const periodDays = periodMs / MS_PER_DAY

  // < 1 guards against two entries minutes apart inflating valuePerDay to millions
  if (periodDays < 1) return null

  const valuePerDay = (last.value - first.value) / periodDays

  return {
    valuePerDay: Math.round(valuePerDay * 100) / 100,
    dataPoints: window.length,
    periodDays: Math.round(periodDays * 10) / 10,
  }
}
