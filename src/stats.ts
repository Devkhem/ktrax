import { straightLineKm } from './geo.ts'
import { inPeriod, type Period } from './time.ts'
import type { Job } from './types.ts'

export interface Summary {
  count: number
  delivered: number
  revenue: number
  km: number
  kmJobs: number
}

export function summarize(jobs: Job[], period: Period, now = new Date()): Summary {
  let count = 0
  let delivered = 0
  let revenue = 0
  let km = 0
  let kmJobs = 0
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
  }
  return { count, delivered, revenue, km, kmJobs }
}
