import assert from 'node:assert/strict'
import test from 'node:test'
import { DEFAULT_SETTINGS } from '../src/defaults.ts'
import { fuelLegs, jobFuelCost, latestBahtPerKm, settingsBahtPerKm } from '../src/fuel.ts'
import { parseMapsPaste } from '../src/mapsPaste.ts'
import { decodePlusCode } from '../src/plusCode.ts'
import { summarize } from '../src/stats.ts'
import type { FuelFill, Job, Settings } from '../src/types.ts'

function fill(partial: Partial<FuelFill> & Pick<FuelFill, 'id' | 'odometer' | 'baht'>): FuelFill {
  return {
    truckId: 'truck',
    filledAt: '2026-12-08T12:00:00+07:00',
    litres: null,
    bahtPerLitre: null,
    createdAt: '2026-12-08T12:00:00+07:00',
    ...partial,
  }
}

function job(partial: Partial<Job> = {}): Job {
  return {
    id: 'job',
    truckId: 'truck',
    customerName: '',
    customerPhone: '',
    pickup: 'a',
    dropoff: 'b',
    price: 1500,
    status: 'delivered',
    startGeo: { lat: 14.02, lng: 100.62, accuracy: null, timestamp: '2026-12-08T01:00:00.000Z' },
    endGeo: { lat: 14.07, lng: 100.62, accuracy: null, timestamp: '2026-12-08T02:00:00.000Z' },
    startOdometer: null,
    endOdometer: null,
    pickupPoint: null,
    dropoffPoint: null,
    pickupShare: '',
    dropoffShare: '',
    createdAt: '2026-12-08T01:00:00.000Z',
    updatedAt: '2026-12-08T02:00:00.000Z',
    deliveredAt: '2026-12-08T02:00:00.000Z',
    ...partial,
  }
}

const settings: Settings = { ...DEFAULT_SETTINGS, defaultKmPerLitre: 10, dieselBahtPerLitre: 32 }

test('consecutive fill-ups produce km/L and baht/km', () => {
  const fills = [
    fill({ id: 'a', odometer: 1000, baht: 500, litres: 15 }),
    fill({ id: 'b', odometer: 1200, baht: 800, litres: 20 }),
  ]
  const legs = fuelLegs(fills, 'truck')
  assert.equal(legs.length, 1)
  assert.equal(legs[0].km, 200)
  assert.equal(legs[0].kmPerLitre, 10)
  assert.equal(legs[0].bahtPerKm, 4)
  assert.equal(latestBahtPerKm(fills, 'truck'), 4)
  assert.equal(settingsBahtPerKm(settings), 3.2)
})

test('job fuel prefers odometer km and fill-up rate, else estimates', () => {
  const fills = [
    fill({ id: 'a', odometer: 1000, baht: 500, litres: 15 }),
    fill({ id: 'b', odometer: 1200, baht: 800, litres: 20 }),
  ]
  const measured = jobFuelCost(job({ startOdometer: 1000, endOdometer: 1100 }), fills, settings)
  assert.ok(measured)
  assert.equal(measured.kmSource, 'odometer')
  assert.equal(measured.rateSource, 'fillups')
  assert.equal(measured.baht, 400)

  const estimated = jobFuelCost(job(), [], settings)
  assert.ok(estimated)
  assert.equal(estimated.kmSource, 'straight')
  assert.equal(estimated.rateSource, 'settings')
  assert.ok(Math.abs(estimated.baht - 5.5598 * 3.2) < 0.01)

  const now = new Date('2026-12-08T05:00:00.000Z')
  const summary = summarize([job({ startOdometer: 1000, endOdometer: 1100 })], 'today', now, fills, settings)
  assert.equal(summary.fuelSpent, 1300)
  assert.equal(summary.jobFuel, 400)
  assert.equal(summary.net, 1100)
  assert.equal(summary.jobFuelEstimated, 0)
})

test('old backups without fuel fields still load', async () => {
  const { parseBackup } = await import('../src/backup.ts')
  const parsed = parseBackup(JSON.stringify({
    app: 'ktrax',
    version: 1,
    exportedAt: '2026-12-01T00:00:00.000Z',
    settings: { ...DEFAULT_SETTINGS },
    trucks: [],
    jobs: [{
      id: 'old',
      truckId: 't',
      customerName: '',
      customerPhone: '',
      pickup: 'ตลาด',
      dropoff: 'บ้าน',
      price: 100,
      status: 'received',
      startGeo: null,
      endGeo: null,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
      deliveredAt: null,
    }],
  }))
  assert.equal(parsed.ok, true)
  if (!parsed.ok) return
  assert.equal(parsed.data.fuels.length, 0)
  assert.equal(parsed.data.jobs[0].startOdometer, null)
  assert.equal(parsed.data.jobs[0].pickup, 'ตลาด')
  assert.equal(parsed.data.settings.defaultKmPerLitre, null)
})

test('plus code decodes a known full code', () => {
  const point = decodePlusCode('849VCWC8+R9')
  assert.ok(point)
  assert.ok(Math.abs(point.lat - 37.422) < 0.01)
  assert.ok(Math.abs(point.lng - -122.084) < 0.01)
})

test('maps paste accepts common Google formats and leaves short links unresolved', () => {
  const pin = parseMapsPaste('ลูกค้า: https://www.google.com/maps/place/X/@13.100000,100.100000,17z/data=!3d14.020000!4d100.620000')
  assert.equal(pin.kind, 'coords')
  if (pin.kind === 'coords') {
    assert.equal(pin.source, 'pin')
    assert.equal(pin.lat, 14.02)
    assert.equal(pin.lng, 100.62)
  }

  const query = parseMapsPaste('https://www.google.com/maps?q=13.756300,100.501800')
  assert.equal(query.kind, 'coords')
  if (query.kind === 'coords') assert.equal(query.source, 'query')

  const ll = parseMapsPaste('https://maps.google.com/maps?ll=14.020800,100.616700')
  assert.equal(ll.kind, 'coords')

  const destination = parseMapsPaste('https://www.google.com/maps/dir/?api=1&destination=14.070000,100.620000&travelmode=driving')
  assert.equal(destination.kind, 'coords')
  if (destination.kind === 'coords') {
    assert.equal(destination.lat, 14.07)
    assert.equal(destination.lng, 100.62)
  }

  const search = parseMapsPaste('https://www.google.com/maps/search/?api=1&query=13.750000,100.500000')
  assert.equal(search.kind, 'coords')

  const at = parseMapsPaste('https://www.google.com/maps/@13.989700,100.618200,17z')
  assert.equal(at.kind, 'coords')
  if (at.kind === 'coords') assert.equal(at.source, 'at')

  const geo = parseMapsPaste('geo:13.756300,100.501800')
  assert.equal(geo.kind, 'coords')
  if (geo.kind === 'coords') assert.equal(geo.source, 'geo')

  const geoQuery = parseMapsPaste('geo:13.756300,100.501800?q=13.756300,100.501800')
  assert.equal(geoQuery.kind, 'coords')

  const plain = parseMapsPaste('เดี๋ยวไปรับที่ 13.756300, 100.501800 นะครับ')
  assert.equal(plain.kind, 'coords')
  if (plain.kind === 'coords') {
    assert.equal(plain.source, 'plain')
    assert.equal(plain.lat, 13.7563)
    assert.equal(plain.lng, 100.5018)
  }

  const plus = parseMapsPaste('plus code 849VCWC8+R9')
  assert.equal(plus.kind, 'coords')
  if (plus.kind === 'coords') assert.equal(plus.source, 'plus')

  const shortPlus = parseMapsPaste('WC8F+6W')
  assert.equal(shortPlus.kind, 'short-plus')

  const short = parseMapsPaste('ดูแผนที่ https://maps.app.goo.gl/abcDEF123')
  assert.equal(short.kind, 'short-link')
  if (short.kind === 'short-link') assert.match(short.url, /maps\.app\.goo\.gl/)

  const goo = parseMapsPaste('https://goo.gl/maps/xyz123')
  assert.equal(goo.kind, 'short-link')

  const nameless = parseMapsPaste('https://www.google.com/maps?q=Future+Park+Rangsit')
  assert.equal(nameless.kind, 'unparsed-link')

  assert.equal(parseMapsPaste('   ').kind, 'empty')
  assert.equal(parseMapsPaste('ไม่มีแผนที่').kind, 'empty')
})
