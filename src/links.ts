import type { GeoPoint } from './types.ts'

function mapsDir(params: Record<string, string>): string {
  return `https://www.google.com/maps/dir/?${new URLSearchParams(params).toString()}`
}

export function mapsRouteUrl(origin: string, destination: string): string {
  return mapsDir({
    api: '1',
    origin,
    destination,
    travelmode: 'driving',
  })
}

export function mapsDestinationUrl(destination: string): string {
  return mapsDir({
    api: '1',
    destination,
    travelmode: 'driving',
  })
}

export function coordPair(point: GeoPoint): string {
  return `${point.lat.toFixed(6)},${point.lng.toFixed(6)}`
}
