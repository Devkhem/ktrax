import { DEFAULT_SETTINGS } from './defaults.ts'
import { fuelCostIsEstimate, jobFuelCost } from './fuel.ts'
import { straightLineKm } from './geo.ts'
import { inPeriod, type Period } from './time.ts'
import type { FuelFill, Job, Settings } from './types.ts'

export interface Summary {
  count: number
  delivered: number
  revenue: number
  km: number
  kmJobs: number
  fuelSpent: number
  jobFuel: number
  jobFuelCount: number
  jobFuelEstimated: number
  net: number
}

export function summarize(
  jobs: Job[],
  period: Period,
  now = new Date(),
  fills: FuelFill[] = [],
  settings: Settings = DEFAULT_SETTINGS,
): Summary {
  let count = 0
  let delivered = 0
  let revenue = 0
  let km = 0
  let kmJobs = 0
  let jobFuel = 0
  let jobFuelCount = 0
  let jobFuelEstimated = 0
  for (const job of jobs) {
    if (!inPeriod(job.createdAt, period, now)) continue
    count += 1
    revenue += job.price
    if (job.status === 'delivered') delivered += 1
    const distance = straightLineKm(job)
    if (distance !== null) {
      km += distance
      kmJobs += 1
    }
    const cost = jobFuelCost(job, fills, settings)
    if (!cost) continue
    jobFuel += cost.baht
    jobFuelCount += 1
    if (fuelCostIsEstimate(cost)) jobFuelEstimated += 1
  }
  let fuelSpent = 0
  for (const fill of fills) {
    if (!inPeriod(fill.filledAt, period, now)) continue
    fuelSpent += fill.baht
  }
  return {
    count,
    delivered,
    revenue,
    km,
    kmJobs,
    fuelSpent,
    jobFuel,
    jobFuelCount,
    jobFuelEstimated,
    net: revenue - jobFuel,
  }
}
