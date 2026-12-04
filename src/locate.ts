import type { GeoPoint } from './types.ts'

function toPoint(position: GeolocationPosition): GeoPoint {
  return {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
    timestamp: new Date(position.timestamp).toISOString(),
  }
}

function readPosition(options: PositionOptions): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(toPoint(position)),
      (error) => reject(error),
      options,
    )
  })
}

export async function capturePosition(): Promise<GeoPoint> {
  if (!('geolocation' in navigator)) throw new Error('unsupported')
  try {
    return await readPosition({ enableHighAccuracy: true, timeout: 8_000, maximumAge: 0 })
  } catch (error) {
    const code = typeof error === 'object' && error && 'code' in error ? Number(error.code) : 0
    if (code === 1) throw error
    return readPosition({ enableHighAccuracy: false, timeout: 8_000, maximumAge: 60_000 })
  }
}

export function geoErrorMessage(error: unknown): string {
  const code = typeof error === 'object' && error && 'code' in error ? Number(error.code) : 0
  if (code === 1) return 'ยังไม่ได้อนุญาตให้ใช้ตำแหน่ง เปิด GPS แล้วกดจับพิกัดอีกครั้ง'
  if (code === 2) return 'จับพิกัดไม่ได้ในตอนนี้'
  if (code === 3) return 'จับพิกัดนานเกินไป ลองอีกครั้ง'
  if (error instanceof Error && error.message === 'unsupported') return 'เบราว์เซอร์นี้ไม่รองรับ GPS'
  return 'จับพิกัดไม่สำเร็จ'
}
