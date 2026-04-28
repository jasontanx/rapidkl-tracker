import { describe, it, expect } from 'vitest'
import { sortedDates, dateAtIndex, formatDateLabel } from './dateUtils'

describe('sortedDates', () => {
  it('returns dates in ascending order', () => {
    const result = sortedDates({
      '2026-03-15': { total_arrivals: 1, origins: [] },
      '2026-03-01': { total_arrivals: 2, origins: [] },
      '2026-03-10': { total_arrivals: 3, origins: [] },
    })
    expect(result).toEqual(['2026-03-01', '2026-03-10', '2026-03-15'])
  })

  it('returns empty array for empty input', () => {
    expect(sortedDates({})).toEqual([])
  })
})

describe('dateAtIndex', () => {
  it('returns date at the given index', () => {
    expect(dateAtIndex(['a', 'b', 'c'], 1)).toBe('b')
  })

  it('clamps index above length to last date', () => {
    expect(dateAtIndex(['a', 'b', 'c'], 99)).toBe('c')
  })

  it('clamps negative index to first date', () => {
    expect(dateAtIndex(['a', 'b', 'c'], -1)).toBe('a')
  })

  it('returns empty string for empty list', () => {
    expect(dateAtIndex([], 0)).toBe('')
  })
})

describe('formatDateLabel', () => {
  it('formats ISO date as weekday + month + day + year', () => {
    expect(formatDateLabel('2026-03-15')).toBe('Sunday, March 15, 2026')
  })

  it('returns input on invalid date', () => {
    expect(formatDateLabel('not-a-date')).toBe('not-a-date')
  })
})
