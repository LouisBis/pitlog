import { describe, it, expect } from 'vitest'
import { computeVelocity } from '../lib/velocity.js'

const day = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000)

describe('computeVelocity', () => {
  it('returns null with 0 entries', () => {
    expect(computeVelocity([])).toBeNull()
  })

  it('returns null with a single entry', () => {
    expect(computeVelocity([{ value: 10000, recordedAt: day(0) }])).toBeNull()
  })

  it('returns null when all entries share the same date', () => {
    const now = day(0)
    expect(
      computeVelocity([
        { value: 10000, recordedAt: now },
        { value: 10500, recordedAt: now },
      ]),
    ).toBeNull()
  })

  it('returns null when entries are less than 1 day apart', () => {
    const base = new Date()
    const fiveMinutesLater = new Date(base.getTime() + 5 * 60 * 1000)
    expect(
      computeVelocity([
        { value: 10000, recordedAt: base },
        { value: 10500, recordedAt: fiveMinutesLater },
      ]),
    ).toBeNull()
  })

  it('computes value/day from two entries', () => {
    const result = computeVelocity([
      { value: 10000, recordedAt: day(-10) },
      { value: 10100, recordedAt: day(0) },
    ])
    expect(result).not.toBeNull()
    expect(result!.valuePerDay).toBe(10)
    expect(result!.dataPoints).toBe(2)
    expect(result!.periodDays).toBe(10)
  })

  it('uses the last windowSize entries when more are provided', () => {
    const entries = [
      { value: 1000, recordedAt: day(-100) }, // outside window of 3
      { value: 5000, recordedAt: day(-20) },
      { value: 5200, recordedAt: day(-10) },
      { value: 5500, recordedAt: day(0) },
    ]
    const result = computeVelocity(entries, 3)
    expect(result).not.toBeNull()
    expect(result!.dataPoints).toBe(3)
    // 500 over 20 days = 25/day
    expect(result!.valuePerDay).toBe(25)
  })

  it('sorts entries by date regardless of input order', () => {
    const result = computeVelocity([
      { value: 10100, recordedAt: day(0) },
      { value: 10000, recordedAt: day(-10) },
    ])
    expect(result).not.toBeNull()
    expect(result!.valuePerDay).toBe(10)
  })
})
