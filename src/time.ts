export const TZ = 'Asia/Bangkok'

export type Period = 'today' | 'week' | 'month'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function bangkokDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

function zonedMidnight(key: string): Date {
  return new Date(`${key}T00:00:00+07:00`)
}

function weekdayIndex(date: Date): number {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: TZ,
    weekday: 'short',
  }).format(date)
  const index = WEEKDAYS.indexOf(label)
  if (index < 0) return 0
  return index
}

export function periodStart(period: Period, now = new Date()): Date {
  const key = bangkokDateKey(now)
  if (period === 'today') return zonedMidnight(key)
  if (period === 'month') return zonedMidnight(`${key.slice(0, 8)}01`)
  const midnight = zonedMidnight(key)
  const weekday = weekdayIndex(now)
  const sinceMonday = weekday === 0 ? 6 : weekday - 1
  return new Date(midnight.getTime() - sinceMonday * 86_400_000)
}

export function periodEnd(period: Period, now = new Date()): Date {
  if (period === 'today') return new Date(periodStart('today', now).getTime() + 86_400_000)
  if (period === 'week') return new Date(periodStart('week', now).getTime() + 7 * 86_400_000)
  const key = bangkokDateKey(now)
  const [yearText, monthText] = key.split('-')
  const year = Number(yearText)
  const month = Number(monthText)
  const nextKey = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`
  return zonedMidnight(nextKey)
}

export function inPeriod(iso: string, period: Period, now = new Date()): boolean {
  const time = new Date(iso).getTime()
  if (Number.isNaN(time)) return false
  return time >= periodStart(period, now).getTime() && time < periodEnd(period, now).getTime()
}

const dateOptions = {
  timeZone: TZ,
  calendar: 'buddhist',
  numberingSystem: 'latn',
} as const

export function formatWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('th-TH', {
    ...dateOptions,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

export function formatLongDay(date: Date): string {
  return new Intl.DateTimeFormat('th-TH', {
    ...dateOptions,
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatShortDay(date: Date): string {
  return new Intl.DateTimeFormat('th-TH', {
    ...dateOptions,
    day: 'numeric',
    month: 'short',
  }).format(date)
}

export function formatMonth(date: Date): string {
  return new Intl.DateTimeFormat('th-TH', {
    ...dateOptions,
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function periodCaption(period: Period, now = new Date()): string {
  if (period === 'today') return formatLongDay(now)
  if (period === 'month') return formatMonth(now)
  return `${formatShortDay(periodStart('week', now))} – ${formatShortDay(now)}`
}
