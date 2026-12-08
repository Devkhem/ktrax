import { DEFAULT_SETTINGS } from './defaults.ts'
import { isHttpUrl } from './format.ts'
import type { BackupFile, Database, FuelFill, GeoPoint, Job, JobStatus, MapPoint, Settings, Truck } from './types.ts'

const STATUSES: readonly JobStatus[] = ['received', 'enroute', 'towing', 'delivered']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isStatus(value: unknown): value is JobStatus {
  return typeof value === 'string' && STATUSES.includes(value as JobStatus)
}

function readGeo(value: unknown): GeoPoint | null | undefined {
  if (value == null) return null
  if (!isRecord(value)) return undefined
  const { lat, lng, accuracy, timestamp } = value
  if (typeof lat !== 'number' || !Number.isFinite(lat)) return undefined
  if (typeof lng !== 'number' || !Number.isFinite(lng)) return undefined
  if (typeof timestamp !== 'string') return undefined
  if (accuracy != null && (typeof accuracy !== 'number' || !Number.isFinite(accuracy))) return undefined
  return {
    lat,
    lng,
    accuracy: typeof accuracy === 'number' ? accuracy : null,
    timestamp,
  }
}

export function normalizeSettings(value: unknown): Settings | null {
  if (!isRecord(value)) return null
  const businessName = value.businessName
  const phone = value.phone
  const lineId = value.lineId
  const facebookUrl = value.facebookUrl
  const area = value.area
  if (typeof businessName !== 'string' || !businessName.trim()) return null
  if (typeof phone !== 'string' || !phone.trim()) return null
  if (typeof lineId !== 'string' || !lineId.trim()) return null
  if (typeof facebookUrl !== 'string' || !isHttpUrl(facebookUrl.trim())) return null
  return {
    businessName: businessName.trim(),
    phone: phone.trim(),
    lineId: lineId.trim(),
    facebookUrl: facebookUrl.trim(),
    area: typeof area === 'string' ? area.trim() : DEFAULT_SETTINGS.area,
    defaultKmPerLitre: optionalPositive(value.defaultKmPerLitre),
    dieselBahtPerLitre: optionalNonNegative(value.dieselBahtPerLitre),
  }
}

function optionalPositive(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return null
  return value
}

function optionalNonNegative(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null
  return value
}

function readMapPoint(value: unknown): MapPoint | null {
  if (!isRecord(value)) return null
  if (typeof value.lat !== 'number' || typeof value.lng !== 'number') return null
  if (Math.abs(value.lat) > 90 || Math.abs(value.lng) > 180) return null
  return { lat: value.lat, lng: value.lng }
}

function normalizeTruck(value: unknown): Truck | null {
  if (!isRecord(value)) return null
  const { id, plate, name, createdAt } = value
  if (typeof id !== 'string' || !id.trim()) return null
  if (typeof plate !== 'string' || !plate.trim()) return null
  if (typeof name !== 'string' || !name.trim()) return null
  if (typeof createdAt !== 'string') return null
  return { id, plate: plate.trim(), name: name.trim(), createdAt }
}

function normalizeJob(value: unknown): Job | null {
  if (!isRecord(value)) return null
  const { id, truckId, pickup, dropoff, price, status, createdAt } = value
  if (typeof id !== 'string' || !id) return null
  if (typeof truckId !== 'string' || !truckId) return null
  if (typeof pickup !== 'string' || typeof dropoff !== 'string') return null
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) return null
  if (!isStatus(status)) return null
  if (typeof createdAt !== 'string') return null
  const startGeo = readGeo(value.startGeo)
  const endGeo = readGeo(value.endGeo)
  if (startGeo === undefined || endGeo === undefined) return null
  return {
    id,
    truckId,
    customerName: typeof value.customerName === 'string' ? value.customerName : '',
    customerPhone: typeof value.customerPhone === 'string' ? value.customerPhone : '',
    pickup,
    dropoff,
    price,
    status,
    startGeo,
    endGeo,
    startOdometer: optionalNonNegative(value.startOdometer),
    endOdometer: optionalNonNegative(value.endOdometer),
    pickupPoint: readMapPoint(value.pickupPoint),
    dropoffPoint: readMapPoint(value.dropoffPoint),
    pickupShare: typeof value.pickupShare === 'string' ? value.pickupShare : '',
    dropoffShare: typeof value.dropoffShare === 'string' ? value.dropoffShare : '',
    createdAt,
    updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : createdAt,
    deliveredAt: typeof value.deliveredAt === 'string' ? value.deliveredAt : null,
  }
}

function normalizeFuel(value: unknown): FuelFill | null {
  if (!isRecord(value)) return null
  const { id, truckId, filledAt, baht, createdAt } = value
  if (typeof id !== 'string' || !id) return null
  if (typeof truckId !== 'string' || !truckId) return null
  if (typeof filledAt !== 'string') return null
  if (typeof baht !== 'number' || !Number.isFinite(baht) || baht < 0) return null
  return {
    id,
    truckId,
    filledAt,
    baht,
    litres: optionalPositive(value.litres),
    bahtPerLitre: optionalPositive(value.bahtPerLitre),
    odometer: optionalNonNegative(value.odometer),
    createdAt: typeof createdAt === 'string' ? createdAt : filledAt,
  }
}

function readFuels(value: unknown): FuelFill[] {
  if (!Array.isArray(value)) return []
  const fuels: FuelFill[] = []
  for (const item of value) {
    const fuel = normalizeFuel(item)
    if (fuel) fuels.push(fuel)
  }
  return fuels
}

export type ParseResult = { ok: true; data: BackupFile } | { ok: false; error: string }

export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'ไฟล์นี้ไม่ใช่ JSON' }
  }
  if (!isRecord(raw)) return { ok: false, error: 'รูปแบบไฟล์ไม่ถูกต้อง' }
  if ((raw.app !== 'ktrax' && raw.app !== 'ktrack') || raw.version !== 1) {
    return { ok: false, error: 'ไฟล์นี้ไม่ใช่ข้อมูลสำรองของ Ktrax' }
  }
  const settings = normalizeSettings(raw.settings)
  if (!settings) return { ok: false, error: 'การตั้งค่าในไฟล์ไม่ครบหรือลิงก์ไม่ถูกต้อง' }
  if (!Array.isArray(raw.trucks) || !Array.isArray(raw.jobs)) {
    return { ok: false, error: 'ไฟล์สำรองไม่มีรายการรถหรืองาน' }
  }
  const trucks: Truck[] = []
  for (const item of raw.trucks) {
    const truck = normalizeTruck(item)
    if (!truck) return { ok: false, error: 'มีรถในไฟล์ที่อ่านไม่ได้ ยกเลิกการนำเข้า' }
    trucks.push(truck)
  }
  const jobs: Job[] = []
  for (const item of raw.jobs) {
    const job = normalizeJob(item)
    if (!job) return { ok: false, error: 'มีงานในไฟล์ที่อ่านไม่ได้ ยกเลิกการนำเข้า' }
    jobs.push(job)
  }
  return {
    ok: true,
    data: {
      app: 'ktrax',
      version: 1,
      exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : new Date().toISOString(),
      settings,
      trucks,
      jobs,
      fuels: readFuels(raw.fuels),
    },
  }
}

export function coerceDatabase(value: unknown): Database | null {
  if (!isRecord(value) || value.version !== 1) return null
  const settings = normalizeSettings(value.settings)
  if (!settings || !Array.isArray(value.trucks) || !Array.isArray(value.jobs)) return null
  const trucks: Truck[] = []
  for (const item of value.trucks) {
    const truck = normalizeTruck(item)
    if (truck) trucks.push(truck)
  }
  const jobs: Job[] = []
  for (const item of value.jobs) {
    const job = normalizeJob(item)
    if (job) jobs.push(job)
  }
  return { version: 1, settings, trucks, jobs, fuels: readFuels(value.fuels) }
}

export function toBackup(db: Database, now = new Date()): BackupFile {
  return {
    app: 'ktrax',
    version: 1,
    exportedAt: now.toISOString(),
    settings: db.settings,
    trucks: db.trucks,
    jobs: db.jobs,
    fuels: db.fuels,
  }
}

export function applyBackup(current: Database, incoming: BackupFile, mode: 'merge' | 'replace'): Database {
  if (mode === 'replace') {
    return {
      version: 1,
      settings: incoming.settings,
      trucks: incoming.trucks,
      jobs: incoming.jobs,
      fuels: incoming.fuels,
    }
  }
  const trucks = new Map(current.trucks.map((truck) => [truck.id, truck]))
  for (const truck of incoming.trucks) trucks.set(truck.id, truck)
  const jobs = new Map(current.jobs.map((job) => [job.id, job]))
  for (const job of incoming.jobs) jobs.set(job.id, job)
  const fuels = new Map(current.fuels.map((fill) => [fill.id, fill]))
  for (const fill of incoming.fuels) fuels.set(fill.id, fill)
  return {
    version: 1,
    settings: incoming.settings,
    trucks: [...trucks.values()],
    jobs: [...jobs.values()],
    fuels: [...fuels.values()],
  }
}
