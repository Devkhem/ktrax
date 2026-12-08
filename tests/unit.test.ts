import assert from 'node:assert/strict'
import test from 'node:test'
import { applyBackup, parseBackup } from '../src/backup.ts'
import { jobsToCsv } from '../src/csv.ts'
import { DEFAULT_SETTINGS } from '../src/defaults.ts'
import { formatNumber, formatThb, lineHref, parsePrice, telHref } from '../src/format.ts'
import { haversineKm, straightLineKm } from '../src/geo.ts'
import { parseTruckQr, truckQrPayload } from '../src/qr.ts'
import { nextStatus } from '../src/status.ts'
import { summarize } from '../src/stats.ts'
import { bangkokDateKey, inPeriod, periodEnd, periodStart } from '../src/time.ts'
import type { BackupFile, Job, Truck } from '../src/types.ts'

const tuesdayNoon = new Date('2026-11-24T05:00:00.000Z')

test('Bangkok calendar does not follow the UTC date', () => {
  const justAfterMidnight = new Date('2026-11-23T17:30:00.000Z')
  assert.equal(bangkokDateKey(justAfterMidnight), '2026-11-24')
  assert.equal(periodStart('today', justAfterMidnight).toISOString(), '2026-11-23T17:00:00.000Z')
  assert.equal(bangkokDateKey(new Date('2026-12-31T16:30:00.000Z')), '2026-12-31')
  assert.equal(bangkokDateKey(new Date('2026-12-31T17:30:00.000Z')), '2027-01-01')
})

test('today, week, and month boundaries use Asia/Bangkok', () => {
  assert.equal(periodStart('today', tuesdayNoon).toISOString(), '2026-11-23T17:00:00.000Z')
  assert.equal(periodEnd('today', tuesdayNoon).toISOString(), '2026-11-24T17:00:00.000Z')
  assert.equal(periodStart('week', tuesdayNoon).toISOString(), '2026-11-22T17:00:00.000Z')
  assert.equal(periodStart('week', new Date('2026-11-29T05:00:00.000Z')).toISOString(), '2026-11-22T17:00:00.000Z')
  assert.equal(periodStart('week', new Date('2026-11-22T17:00:00.000Z')).toISOString(), '2026-11-22T17:00:00.000Z')
  assert.equal(periodStart('month', tuesdayNoon).toISOString(), '2026-10-31T17:00:00.000Z')
  assert.equal(periodEnd('month', new Date('2026-12-15T05:00:00.000Z')).toISOString(), '2026-12-31T17:00:00.000Z')

  assert.equal(inPeriod('2026-11-24T16:30:00.000Z', 'today', tuesdayNoon), true)
  assert.equal(inPeriod('2026-11-24T17:30:00.000Z', 'today', tuesdayNoon), false)
  assert.equal(inPeriod('2026-11-23T16:30:00.000Z', 'today', tuesdayNoon), false)
  assert.equal(inPeriod('2026-11-23T16:30:00.000Z', 'week', tuesdayNoon), true)
  assert.equal(inPeriod('2026-08-01T03:00:00.000Z', 'month', tuesdayNoon), false)
})

test('haversine distance is straight-line kilometres', () => {
  const km = haversineKm({ lat: 14.02, lng: 100.62 }, { lat: 14.07, lng: 100.62 })
  assert.ok(Math.abs(km - 5.5598) < 0.001, String(km))
  assert.equal(haversineKm({ lat: 14.02, lng: 100.62 }, { lat: 14.02, lng: 100.62 }), 0)
  assert.equal(straightLineKm({ startGeo: null, endGeo: null }), null)
})

test('money, phone, LINE, and QR payload helpers', () => {
  assert.equal(formatNumber(1500, 0), '1,500')
  assert.equal(formatNumber(5.5598, 2), '5.56')
  assert.equal(formatThb(1500), '1,500 บาท')
  assert.equal(parsePrice('1,500'), 1500)
  assert.equal(parsePrice('1500.50'), 1500.5)
  assert.equal(parsePrice('1500 บาท'), 1500)
  assert.equal(parsePrice('-5'), null)
  assert.equal(parsePrice(''), null)
  assert.equal(telHref('082-893-6696'), 'tel:0828936696')
  assert.equal(lineHref(' KHEM '), 'https://line.me/ti/p/~KHEM')
  assert.equal(lineHref('~KHEM'), 'https://line.me/ti/p/~KHEM')
  const id = '11111111-1111-1111-1111-111111111111'
  assert.equal(truckQrPayload(id).startsWith('ktrax:truck:'), true)
  assert.equal(parseTruckQr(truckQrPayload(id)), id)
  assert.equal(parseTruckQr(`ktrack:truck:${id}`), id)
  assert.equal(parseTruckQr('https://example.com'), null)
  assert.equal(nextStatus('received'), 'enroute')
  assert.equal(nextStatus('delivered'), null)
})

test('CSV is UTF-8 with BOM and escapes spreadsheet formulas', () => {
  const truck: Truck = { id: 't1', plate: '1กท 8891', name: 'สไลด์ใหญ่', createdAt: '2026-11-24T01:00:00.000Z' }
  const job: Job = {
    id: 'j1',
    truckId: 't1',
    customerName: '=1+1',
    customerPhone: '0891234567',
    pickup: 'ฟิวเจอร์พาร์ค, รังสิต',
    dropoff: 'เซียร์รังสิต',
    price: 1500,
    status: 'delivered',
    startGeo: { lat: 14.02, lng: 100.62, accuracy: 12, timestamp: '2026-11-24T01:00:00.000Z' },
    endGeo: { lat: 14.07, lng: 100.62, accuracy: 10, timestamp: '2026-11-24T02:00:00.000Z' },
    createdAt: '2026-11-24T01:00:00.000Z',
    updatedAt: '2026-11-24T02:00:00.000Z',
    deliveredAt: '2026-11-24T02:00:00.000Z',
  }
  const csv = jobsToCsv([job], [truck])
  assert.ok(csv.startsWith('\uFEFF'))
  assert.ok(csv.includes('ระยะทางเส้นตรง_กม'))
  assert.ok(csv.includes('ฟิวเจอร์พาร์ค, รังสิต') || csv.includes('"ฟิวเจอร์พาร์ค, รังสิต"'))
  assert.ok(csv.includes("'=1+1"))
  assert.ok(csv.includes('5.560') || csv.includes('5.56'))
})

function backup(jobs: Job[], trucks: Truck[] = []): BackupFile {
  return {
    app: 'ktrax',
    version: 1,
    exportedAt: '2026-11-24T00:00:00.000Z',
    settings: { ...DEFAULT_SETTINGS },
    trucks,
    jobs,
    fuels: [],
  }
}

test('backup JSON is rejected unless it is a Ktrax file', () => {
  assert.equal(parseBackup('not json').ok, false)
  assert.equal(parseBackup('{"hello":1}').ok, false)
  const bad = backup([
    {
      id: 'j',
      truckId: 't',
      customerName: '',
      customerPhone: '',
      pickup: 'a',
      dropoff: 'b',
      price: -1,
      status: 'received',
      startGeo: null,
      endGeo: null,
      createdAt: '2026-11-24T01:00:00.000Z',
      updatedAt: '2026-11-24T01:00:00.000Z',
      deliveredAt: null,
    },
  ])
  assert.equal(parseBackup(JSON.stringify(bad)).ok, false)
  const good = parseBackup(JSON.stringify(backup([])))
  assert.equal(good.ok, true)
  const legacy = parseBackup(JSON.stringify({ ...backup([]), app: 'ktrack' }))
  assert.equal(legacy.ok, true)
  if (legacy.ok) assert.equal(legacy.data.app, 'ktrax')
})

test('dashboard totals ignore jobs outside the period', () => {
  const jobs: Job[] = [
    {
      id: 'today',
      truckId: 't',
      customerName: '',
      customerPhone: '',
      pickup: 'a',
      dropoff: 'b',
      price: 1800,
      status: 'received',
      startGeo: { lat: 14.02, lng: 100.62, accuracy: null, timestamp: '2026-11-24T01:00:00.000Z' },
      endGeo: { lat: 14.07, lng: 100.62, accuracy: null, timestamp: '2026-11-24T02:00:00.000Z' },
      createdAt: '2026-11-24T01:00:00.000Z',
      updatedAt: '2026-11-24T01:00:00.000Z',
      deliveredAt: null,
    },
    {
      id: 'old',
      truckId: 't',
      customerName: '',
      customerPhone: '',
      pickup: 'c',
      dropoff: 'd',
      price: 9000,
      status: 'delivered',
      startGeo: { lat: 14.02, lng: 100.62, accuracy: null, timestamp: '2026-08-01T01:00:00.000Z' },
      endGeo: { lat: 13.5, lng: 100.62, accuracy: null, timestamp: '2026-08-01T02:00:00.000Z' },
      createdAt: '2026-08-01T01:00:00.000Z',
      updatedAt: '2026-08-01T02:00:00.000Z',
      deliveredAt: '2026-08-01T02:00:00.000Z',
    },
  ]
  const today = summarize(jobs, 'today', tuesdayNoon)
  assert.equal(today.count, 1)
  assert.equal(today.revenue, 1800)
  assert.equal(today.kmJobs, 1)
  assert.ok(Math.abs(today.km - 5.5598) < 0.001)
  const month = summarize(jobs, 'month', tuesdayNoon)
  assert.equal(month.count, 1)
  assert.equal(month.revenue, 1800)
})

test('merge keeps other trucks and replace drops them', () => {
  const current = {
    version: 1 as const,
    settings: { ...DEFAULT_SETTINGS },
    trucks: [{ id: 'keep', plate: '1', name: 'เดิม', createdAt: '2026-11-01T00:00:00.000Z' }],
    jobs: [],
    fuels: [],
  }
  const incoming = backup([], [{ id: 'new', plate: '2', name: 'ใหม่', createdAt: '2026-11-02T00:00:00.000Z' }])
  const merged = applyBackup(current, incoming, 'merge')
  assert.deepEqual(merged.trucks.map((truck) => truck.id).sort(), ['keep', 'new'])
  const replaced = applyBackup(current, incoming, 'replace')
  assert.deepEqual(replaced.trucks.map((truck) => truck.id), ['new'])
})
