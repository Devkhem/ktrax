import { straightLineKm } from './geo.ts'
import type { FuelFill, Job, Settings } from './types.ts'

export interface FuelLeg {
  fillId: string
  km: number
  litres: number | null
  kmPerLitre: number | null
  bahtPerKm: number
}

export function litresOf(fill: FuelFill): number | null {
  if (fill.litres != null && fill.litres > 0) return fill.litres
  if (fill.bahtPerLitre != null && fill.bahtPerLitre > 0 && fill.baht > 0) {
    return fill.baht / fill.bahtPerLitre
  }
  return null
}

export function fuelLegs(fills: FuelFill[], truckId: string): FuelLeg[] {
  const rows = fills
    .filter((fill) => fill.truckId === truckId && fill.odometer != null)
    .sort((a, b) => (a.odometer ?? 0) - (b.odometer ?? 0) || a.filledAt.localeCompare(b.filledAt))
  const legs: FuelLeg[] = []
  for (let index = 1; index < rows.length; index += 1) {
    const previous = rows[index - 1]
    const current = rows[index]
    const km = (current.odometer ?? 0) - (previous.odometer ?? 0)
    if (km <= 0) continue
    const litres = litresOf(current)
    legs.push({
      fillId: current.id,
      km,
      litres,
      kmPerLitre: litres ? km / litres : null,
      bahtPerKm: current.baht / km,
    })
  }
  return legs
}

export function latestBahtPerKm(fills: FuelFill[], truckId: string): number | null {
  const legs = fuelLegs(fills, truckId)
  if (legs.length === 0) return null
  return legs[legs.length - 1].bahtPerKm
}

export function settingsBahtPerKm(settings: Settings): number | null {
  const kmPerLitre = settings.defaultKmPerLitre
  const price = settings.dieselBahtPerLitre
  if (kmPerLitre == null || price == null || kmPerLitre <= 0 || price < 0) return null
  return price / kmPerLitre
}

export function jobRoadKm(job: Pick<Job, 'startOdometer' | 'endOdometer'>): number | null {
  if (job.startOdometer == null || job.endOdometer == null) return null
  const km = job.endOdometer - job.startOdometer
  return km > 0 ? km : null
}

export interface FuelCost {
  baht: number
  km: number
  bahtPerKm: number
  kmSource: 'odometer' | 'straight'
  rateSource: 'fillups' | 'settings'
}

export function jobFuelCost(job: Job, fills: FuelFill[], settings: Settings): FuelCost | null {
  const road = jobRoadKm(job)
  const straight = straightLineKm(job)
  const km = road ?? straight
  if (km == null || km <= 0) return null
  const fromFills = latestBahtPerKm(fills, job.truckId)
  const fromSettings = settingsBahtPerKm(settings)
  const rate = fromFills ?? fromSettings
  if (rate == null) return null
  return {
    baht: km * rate,
    km,
    bahtPerKm: rate,
    kmSource: road != null ? 'odometer' : 'straight',
    rateSource: fromFills != null ? 'fillups' : 'settings',
  }
}

export function fuelCostIsEstimate(cost: FuelCost): boolean {
  return cost.kmSource === 'straight' || cost.rateSource === 'settings'
}
