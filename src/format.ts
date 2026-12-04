export function formatNumber(value: number, digits: number): string {
  const negative = value < 0
  const [whole, fraction] = Math.abs(value).toFixed(digits).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  const body = fraction ? `${grouped}.${fraction}` : grouped
  return negative ? `-${body}` : body
}

export function formatThb(value: number): string {
  const digits = Number.isInteger(value) ? 0 : 2
  return `${formatNumber(value, digits)} บาท`
}

export function parsePrice(raw: string): number | null {
  const cleaned = raw.trim().replace(/บาท/g, '').replace(/,/g, '').replace(/\s+/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value > 10_000_000) return null
  return value
}

export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
  return phone.trim()
}

export function telHref(phone: string): string {
  const cleaned = phone.trim().replace(/[^\d+]/g, '')
  return `tel:${cleaned}`
}

export function lineHref(lineId: string): string {
  const id = lineId.trim().replace(/^@/, '').replace(/^~/, '')
  return `https://line.me/ti/p/~${encodeURIComponent(id)}`
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export function normalizePlate(plate: string): string {
  return plate.trim().replace(/\s+/g, '').toLocaleLowerCase('th')
}
