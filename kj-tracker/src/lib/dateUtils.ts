export interface DateBucket {
  total_arrivals: number
  origins: Array<{ station_id: string; station_name: string; lat: number; lon: number; volume: number }>
}

export function sortedDates(dates: Record<string, DateBucket>): string[] {
  return Object.keys(dates).sort()
}

export function dateAtIndex(dates: string[], index: number): string {
  if (dates.length === 0) return ''
  const clamped = Math.max(0, Math.min(dates.length - 1, index))
  return dates[clamped]
}

export function formatDateLabel(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  if (isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
