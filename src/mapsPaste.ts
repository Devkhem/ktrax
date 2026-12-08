import { decodePlusCode, findPlusCode } from './plusCode.ts'
import type { MapPoint } from './types.ts'

export type MapsPaste =
  | { kind: 'coords'; lat: number; lng: number; source: 'pin' | 'query' | 'at' | 'geo' | 'plain' | 'plus' }
  | { kind: 'short-link'; url: string }
  | { kind: 'unparsed-link'; url: string }
  | { kind: 'short-plus'; code: string }
  | { kind: 'empty' }

const SHORT_LINK = /https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps)\/[^\s)]+/i
const URL_IN_TEXT = /https?:\/\/[^\s)]+/gi
const GEO_IN_TEXT = /geo:-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?[^\s)]*/gi

function validPoint(lat: number, lng: number): MapPoint | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null
  return { lat, lng }
}

function pairFromText(text: string, requireDecimal: boolean): MapPoint | null {
  const match = text.trim().match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,，]\s*(-?\d{1,3}(?:\.\d+)?)$/)
  if (!match) return null
  if (requireDecimal && !text.includes('.')) return null
  return validPoint(Number(match[1]), Number(match[2]))
}

function coordsFromUrl(urlString: string): { point: MapPoint; source: 'pin' | 'query' | 'at' } | null {
  let url: URL
  try {
    url = new URL(urlString)
  } catch {
    return null
  }
  const pin = url.href.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/)
  if (pin) {
    const point = validPoint(Number(pin[1]), Number(pin[2]))
    if (point) return { point, source: 'pin' }
  }
  for (const key of ['q', 'query', 'll', 'sll', 'destination', 'daddr']) {
    const value = url.searchParams.get(key)
    if (!value) continue
    const point = pairFromText(value, false)
    if (point) return { point, source: 'query' }
  }
  const at = url.href.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
  if (at) {
    const point = validPoint(Number(at[1]), Number(at[2]))
    if (point) return { point, source: 'at' }
  }
  return null
}

function firstUrl(text: string): string | null {
  const match = text.match(URL_IN_TEXT)
  return match ? match[0] : null
}

export function parseMapsPaste(input: string): MapsPaste {
  const text = input.trim()
  if (!text) return { kind: 'empty' }

  const url = firstUrl(text)
  if (url) {
    const parsed = coordsFromUrl(url)
    if (parsed) return { kind: 'coords', ...parsed.point, source: parsed.source }
  }

  const geo = text.match(GEO_IN_TEXT)
  if (geo) {
    const body = geo[0].slice(4).split('?')[0]
    const point = pairFromText(body, false)
    if (point) return { kind: 'coords', ...point, source: 'geo' }
  }

  const plus = findPlusCode(text)
  if (plus?.full) {
    const decoded = decodePlusCode(plus.code)
    if (decoded) return { kind: 'coords', lat: decoded.lat, lng: decoded.lng, source: 'plus' }
  } else if (plus) {
    return { kind: 'short-plus', code: plus.code }
  }

  const plain = text.match(/(-?\d{1,2}\.\d+)\s*[,，]\s*(-?\d{1,3}\.\d+)/)
  if (plain) {
    const point = validPoint(Number(plain[1]), Number(plain[2]))
    if (point) return { kind: 'coords', ...point, source: 'plain' }
  }

  const short = text.match(SHORT_LINK)
  if (short) return { kind: 'short-link', url: short[0] }
  if (url && /google\.|maps\./i.test(url)) return { kind: 'unparsed-link', url }
  return { kind: 'empty' }
}

export function formatMapPoint(point: MapPoint): string {
  return `${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`
}
