import { readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { toBuffer } from 'qrcode'
import { DEFAULT_SETTINGS } from '../src/defaults.ts'

const BASE = 'http://127.0.0.1:43991'

async function qrPng(payload: string): Promise<string> {
  const png = await toBuffer(payload, { width: 420, margin: 1, errorCorrectionLevel: 'M' })
  const path = join(tmpdir(), `ktrax-${Date.now()}-${Math.random().toString(16).slice(2)}.png`)
  writeFileSync(path, png)
  return path
}

async function clickVisible(locator: Locator) {
  await locator.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'nearest' })
    if (element instanceof HTMLElement) element.click()
  })
}

async function addTruck(page: Page, plate: string, name: string) {
  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await page.getByLabel('ทะเบียน').fill(plate)
  await page.getByLabel('ชื่อรถ').fill(name)
  await page.getByRole('button', { name: 'เพิ่มรถ' }).click()
  await expect(page.getByRole('heading', { name: plate })).toBeVisible()
}

test('quick bar stays pinned and links to the real contact channels', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(DEFAULT_SETTINGS.businessName)
  const call = page.getByRole('link', { name: /โทรด่วน 24 ชม/ })
  await expect(call).toHaveAttribute('href', 'tel:0828936696')
  await expect(page.getByRole('link', { name: /LINE/ })).toHaveAttribute('href', 'https://line.me/ti/p/~KHEM')
  await expect(page.getByRole('link', { name: /Facebook/ })).toHaveAttribute(
    'href',
    'https://www.facebook.com/profile.php?id=61595262760907',
  )

  const bar = page.getByRole('contentinfo', { name: 'ติดต่อด่วน' })
  const before = await bar.boundingBox()
  expect(before).not.toBeNull()
  expect(before!.y).toBeGreaterThan(680)
  expect(before!.height).toBeGreaterThan(70)
  expect(before!.y + before!.height).toBeGreaterThan(820)

  await page.locator('.content').evaluate((node) => {
    const filler = document.createElement('div')
    filler.style.height = '1400px'
    node.appendChild(filler)
    node.scrollTop = 900
  })
  const after = await bar.boundingBox()
  expect(after?.y).toBe(before!.y)

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  const manifest = await page.request.get(new URL(manifestHref!, page.url()).toString())
  expect(manifest.ok()).toBeTruthy()
  const json = await manifest.json()
  expect(json.name).toContain('Ktrax')
  expect(json.short_name).toBe('Ktrax')
  expect(json.display).toBe('standalone')
  const icon = await page.request.get(new URL('icons/icon-192.png', page.url()).toString())
  expect(icon.ok()).toBeTruthy()
  const worker = await page.request.get(new URL('sw.js', page.url()).toString())
  expect(worker.ok()).toBeTruthy()
})

test('settings keep the business contacts on this device', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'ตั้งค่า', exact: true }).click()
  await expect(page.getByLabel('ชื่อร้าน')).toHaveValue(DEFAULT_SETTINGS.businessName)
  await expect(page.getByLabel('เบอร์โทร')).toHaveValue('0828936696')
  await expect(page.getByLabel('LINE ID')).toHaveValue('KHEM')
  await page.getByLabel('เบอร์โทร').fill('081-222-3344')
  await page.getByLabel('LINE ID').fill('khem2')
  await page.getByRole('button', { name: 'บันทึกการตั้งค่า' }).click()
  await expect(page.getByRole('status')).toContainText('บันทึกแล้ว')
  await expect(page.getByRole('link', { name: /โทรด่วน 24 ชม/ })).toHaveAttribute('href', 'tel:0812223344')
  await expect(page.getByRole('link', { name: /LINE/ })).toHaveAttribute('href', 'https://line.me/ti/p/~khem2')
  await page.reload()
  await expect(page.getByRole('link', { name: /โทรด่วน 24 ชม/ })).toHaveAttribute('href', 'tel:0812223344')
})

test('empty job form explains what is missing', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
  await page.getByRole('button', { name: 'เริ่มงาน', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('เลือกรถก่อน')
  await expect(page.getByRole('alert')).toContainText('ใส่จุดรับรถ')
  await expect(page.getByRole('alert')).toContainText('ราคา')
})

test('records mocked GPS at start and end and labels the straight-line distance', async ({ page, context }) => {
  await context.setGeolocation({ latitude: 14.02, longitude: 100.62 })
  await page.goto('/')
  await addTruck(page, '1กท 8891', 'สไลด์ใหญ่')
  await addTruck(page, '8กท 2210', 'สไลด์เล็ก')
  await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
  await page.getByRole('radio', { name: /8กท 2210/ }).check()
  await page.getByLabel('จุดรับรถ').fill('ฟิวเจอร์พาร์ค รังสิต')
  await page.getByLabel('จุดส่งรถ').fill('เซียร์รังสิต')
  await page.getByLabel('ราคาที่ตกลง (บาท)').fill('1500')
  await clickVisible(page.getByRole('button', { name: 'เริ่มงาน', exact: true }))

  await expect(page.getByTestId('job-status')).toHaveText('รับงาน')
  await expect(page.getByTestId('start-coord')).toHaveText('14.02000, 100.62000')
  await expect(page.getByText('8กท 2210')).toBeVisible()

  await page.getByRole('button', { name: 'ไปขั้นถัดไป: กำลังไปรับ' }).click()
  await expect(page.getByTestId('job-status')).toHaveText('กำลังไปรับ')
  await page.getByRole('button', { name: 'ไปขั้นถัดไป: กำลังลาก' }).click()
  await expect(page.getByTestId('job-status')).toHaveText('กำลังลาก')

  await context.setGeolocation({ latitude: 14.07, longitude: 100.62 })
  await page.getByRole('button', { name: 'ไปขั้นถัดไป: ส่งรถแล้ว' }).click()
  await expect(page.getByTestId('job-status')).toHaveText('ส่งรถแล้ว')
  await expect(page.getByTestId('end-coord')).toHaveText('14.07000, 100.62000')
  await expect(page.getByTestId('straight-line')).toContainText('ระยะทางเส้นตรง')
  await expect(page.getByTestId('straight-line')).toContainText('ไม่ใช่ระยะทางตามถนน')
  await expect(page.getByTestId('straight-km')).toHaveText('5.56')

  const route = page.getByRole('link', { name: 'เปิดเส้นทางจุดรับ → จุดส่ง' })
  const routeUrl = new URL((await route.getAttribute('href'))!)
  expect(routeUrl.origin + routeUrl.pathname).toBe('https://www.google.com/maps/dir/')
  expect(routeUrl.searchParams.get('api')).toBe('1')
  expect(routeUrl.searchParams.get('travelmode')).toBe('driving')
  expect(routeUrl.searchParams.get('origin')).toBe('ฟิวเจอร์พาร์ค รังสิต')
  expect(routeUrl.searchParams.get('destination')).toBe('เซียร์รังสิต')
  expect(routeUrl.searchParams.has('key')).toBeFalsy()

  const recorded = new URL((await page.getByRole('link', { name: 'เปิดเส้นทางตามพิกัดที่บันทึก' }).getAttribute('href'))!)
  expect(recorded.searchParams.get('origin')).toBe('14.020000,100.620000')
  expect(recorded.searchParams.get('destination')).toBe('14.070000,100.620000')

  await page.getByRole('button', { name: 'ภาพรวม', exact: true }).click()
  await expect(page.getByTestId('stat-jobs')).toHaveText('1')
  await expect(page.getByTestId('stat-revenue')).toHaveText('1,500')
  await expect(page.getByTestId('stat-km')).toHaveText('5.56')
  await expect(page.getByText('ไม่ใช่ระยะทางตามถนน')).toBeVisible()

  await page.getByRole('button', { name: 'ตั้งค่า', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    clickVisible(page.getByRole('button', { name: 'ส่งออกงานทั้งหมดเป็น CSV' })),
  ])
  const file = await download.path()
  expect(file).toBeTruthy()
  const bytes = readFileSync(file!)
  expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
  const csv = bytes.toString('utf8')
  expect(csv).toContain('ระยะทางเส้นตรง_กม')
  expect(csv).toContain('ฟิวเจอร์พาร์ค รังสิต')
  expect(csv).toContain('8กท 2210')

  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await page.getByRole('button', { name: 'ลบรถ 8กท 2210' }).click()
  await page.getByRole('button', { name: 'ลบรถ', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('มีงานบันทึกไว้')
})

test('a photo of the truck QR selects that truck', async ({ page }) => {
  await page.goto('/')
  await addTruck(page, '70-1234', 'สไลด์สาม')
  await page.getByRole('button', { name: 'พิมพ์ QR 70-1234' }).click()
  const payload = (await page.getByTestId('qr-payload').textContent())?.trim() ?? ''
  expect(payload.startsWith('ktrax:truck:')).toBeTruthy()
  await page.getByRole('button', { name: 'ปิด' }).click()

  await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
  await page.getByTestId('qr-file').setInputFiles(await qrPng(payload))
  await expect(page.getByRole('radio', { name: /70-1234/ })).toBeChecked()
  await expect(page.getByRole('status')).toContainText('70-1234')

  await page.getByTestId('qr-file').setInputFiles(await qrPng('hello'))
  await expect(page.getByRole('status')).toContainText('ไม่ใช่รหัสรถของ Ktrax')
  await page.getByTestId('qr-file').setInputFiles(await qrPng('ktrack:truck:missing-truck'))
  await expect(page.getByRole('status')).toContainText('ไม่พบรถนี้ในเครื่อง')
})

test('today excludes older jobs, and JSON backup can restore them', async ({ page }) => {
  const now = new Date().toISOString()
  const old = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
  const backup = {
    app: 'ktrax',
    version: 1,
    exportedAt: now,
    settings: { ...DEFAULT_SETTINGS },
    trucks: [{ id: 'truck-rangsit', plate: '9กท 1001', name: 'คันเก่า', createdAt: old }],
    jobs: [
      {
        id: 'job-old',
        truckId: 'truck-rangsit',
        customerName: 'คุณสมชาย',
        customerPhone: '',
        pickup: 'ตลาดไท',
        dropoff: 'ดอนเมือง',
        price: 9000,
        status: 'delivered',
        startGeo: { lat: 14.02, lng: 100.62, accuracy: 8, timestamp: old },
        endGeo: { lat: 13.9, lng: 100.5, accuracy: 8, timestamp: old },
        createdAt: old,
        updatedAt: old,
        deliveredAt: old,
      },
      {
        id: 'job-today',
        truckId: 'truck-rangsit',
        customerName: '',
        customerPhone: '',
        pickup: 'ฟิวเจอร์พาร์ค',
        dropoff: 'เซียร์รังสิต',
        price: 1800,
        status: 'received',
        startGeo: { lat: 14.02, lng: 100.62, accuracy: 8, timestamp: now },
        endGeo: { lat: 14.07, lng: 100.62, accuracy: 8, timestamp: now },
        createdAt: now,
        updatedAt: now,
        deliveredAt: null,
      },
    ],
  }
  const path = join(tmpdir(), `ktrax-backup-${Date.now()}.json`)
  writeFileSync(path, JSON.stringify(backup))

  await page.goto('/')
  await page.getByRole('button', { name: 'ตั้งค่า', exact: true }).click()
  await clickVisible(page.getByRole('radio', { name: 'แทนที่ทั้งหมด' }))
  await page.getByTestId('import-json').setInputFiles(path)
  await expect(page.getByRole('status')).toContainText('นำเข้าแล้ว')

  await page.getByRole('button', { name: 'ภาพรวม', exact: true }).click()
  await page.getByRole('button', { name: 'วันนี้', exact: true }).click()
  await expect(page.getByTestId('stat-jobs')).toHaveText('1')
  await expect(page.getByTestId('stat-revenue')).toHaveText('1,800')
  await expect(page.getByTestId('stat-km')).toHaveText('5.56')

  await page.getByRole('button', { name: 'งาน', exact: true }).click()
  await page.getByRole('button', { name: 'วันนี้', exact: true }).click()
  await expect(page.getByText('ฟิวเจอร์พาร์ค')).toBeVisible()
  await expect(page.getByText('ตลาดไท')).toHaveCount(0)
  await page.getByRole('button', { name: 'ทั้งหมด', exact: true }).click()
  await expect(page.getByText('ตลาดไท')).toBeVisible()

  await page.getByRole('button', { name: 'ตั้งค่า', exact: true }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    clickVisible(page.getByRole('button', { name: 'สำรองข้อมูลเป็น JSON' })),
  ])
  const exported = JSON.parse(readFileSync((await download.path())!, 'utf8')) as { jobs: { id: string }[] }
  expect(exported.jobs.map((job) => job.id).sort()).toEqual(['job-old', 'job-today'])

  await clickVisible(page.getByRole('button', { name: 'ลบงานและรถทั้งหมด' }))
  await page.getByRole('button', { name: 'ลบทั้งหมด' }).click()
  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await expect(page.getByText('ยังไม่มีรถ')).toBeVisible()

  await page.getByRole('button', { name: 'ตั้งค่า', exact: true }).click()
  await page.getByTestId('import-json').setInputFiles((await download.path())!)
  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await expect(page.getByRole('heading', { name: '9กท 1001' })).toBeVisible()
})

test('a job can be saved when GPS is denied', async ({ browser }) => {
  const context = await browser.newContext({
    baseURL: BASE,
    viewport: { width: 390, height: 844 },
    locale: 'th-TH',
    timezoneId: 'Asia/Bangkok',
  })
  const page = await context.newPage()
  await page.addInitScript(() => {
    const denied = {
      code: 1,
      message: 'denied',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    }
    navigator.geolocation.getCurrentPosition = (_success, failure) => {
      if (failure) failure(denied as GeolocationPositionError)
    }
  })
  await page.goto('/')
  await addTruck(page, '1กท 0001', 'ทดลอง')
  await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
  await page.getByLabel('จุดรับรถ').fill('ตลาดรังสิต')
  await page.getByLabel('จุดส่งรถ').fill('คลองหลวง')
  await page.getByLabel('ราคาที่ตกลง (บาท)').fill('0')
  await clickVisible(page.getByRole('button', { name: 'เริ่มงาน', exact: true }))
  await expect(page.getByTestId('job-status')).toHaveText('รับงาน')
  await expect(page.getByText('ยังไม่มีพิกัดเริ่ม')).toBeVisible()
  await expect(page.getByTestId('straight-line')).toContainText('ระยะทางเส้นตรง')
  await context.close()
})

test('fuel fill-ups and odometer km show on the dashboard', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await page.getByLabel('ทะเบียน').fill('1กท 4455')
  await page.getByLabel('ชื่อรถ').fill('สไลด์น้ำมัน')
  await page.getByRole('button', { name: 'เพิ่มรถ' }).click()
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  await page.getByRole('button', { name: 'น้ำมัน', exact: true }).click()
  await page.getByLabel('วันที่เติม').fill(today)
  await page.getByLabel('จำนวนเงิน (บาท)').fill('500')
  await page.getByLabel('ลิตร (ไม่บังคับ)', { exact: true }).fill('15')
  await page.getByLabel('เลขไมล์ (กม.)').fill('1000')
  await clickVisible(page.getByRole('button', { name: 'บันทึกการเติม' }))
  await page.getByLabel('จำนวนเงิน (บาท)').fill('800')
  await page.getByLabel('ลิตร (ไม่บังคับ)', { exact: true }).fill('20')
  await page.getByLabel('เลขไมล์ (กม.)').fill('1200')
  await clickVisible(page.getByRole('button', { name: 'บันทึกการเติม' }))
  await expect(page.getByText('10.00 กม./ลิตร')).toBeVisible()
  await expect(page.getByText('4.00 บาท/กม.')).toBeVisible()

  await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
  await page.getByLabel('จุดรับรถ').fill('ฟิวเจอร์พาร์ค')
  await page.getByLabel('จุดส่งรถ').fill('เซียร์')
  await page.getByLabel('ราคาที่ตกลง (บาท)').fill('1500')
  await page.getByLabel('เลขไมล์ตอนเริ่ม (ไม่บังคับ)').fill('1000')
  await clickVisible(page.getByRole('button', { name: 'เริ่มงาน', exact: true }))
  await page.getByLabel('เลขไมล์ตอนจบ').fill('1100')
  await clickVisible(page.getByRole('button', { name: 'บันทึกไมล์จบ' }))
  await expect(page.getByTestId('road-km')).toHaveText('100.0')
  await expect(page.getByTestId('job-fuel-cost')).toContainText('400')
  await expect(page.getByTestId('job-fuel-cost')).toContainText('ใช้ระยะตามไมล์')

  await page.getByRole('button', { name: 'ภาพรวม', exact: true }).click()
  await expect(page.getByTestId('stat-fuel-spent')).toHaveText('1,300')
  await expect(page.getByTestId('stat-job-fuel')).toHaveText('400')
  await expect(page.getByTestId('stat-net')).toHaveText('1,100')
})

test('pasted Google Maps text fills coordinates and a directions link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await page.getByLabel('ทะเบียน').fill('9กท 3003')
  await page.getByLabel('ชื่อรถ').fill('สไลด์แผนที่')
  await page.getByRole('button', { name: 'เพิ่มรถ' }).click()
  await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
  await page.evaluate(() => navigator.clipboard.writeText('https://www.google.com/maps?q=14.020000,100.620000'))
  await page.getByRole('button', { name: 'วางจากคลิปบอร์ด (จุดรับ)' }).click()
  await expect(page.getByText('พิกัด 14.020000, 100.620000')).toBeVisible()
  const pickupNav = new URL((await page.getByRole('link', { name: 'นำทางจุดรับ' }).getAttribute('href'))!)
  expect(pickupNav.searchParams.get('destination')).toBe('14.02,100.62')
  expect(pickupNav.searchParams.get('travelmode')).toBe('driving')

  await page.getByLabel('วางลิงก์หรือพิกัดจุดส่ง').fill('ลูกค้าส่งมา https://maps.app.goo.gl/abcDEF123')
  await expect(page.getByText('ยังไม่มีพิกัด')).toBeVisible()
  await expect(page.getByRole('link', { name: 'นำทางจุดส่ง' })).toHaveAttribute('href', 'https://maps.app.goo.gl/abcDEF123')

  await page.getByLabel('วางลิงก์หรือพิกัดจุดส่ง').fill('ไปส่ง 14.070000, 100.620000')
  await expect(page.getByRole('link', { name: 'เปิดเส้นทางจุดรับ → จุดส่งตามพิกัด' })).toBeVisible()
})

test('keeps jobs saved under the old ktrack key', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    localStorage.setItem(
      'ktrack.db.v1',
      JSON.stringify({
        version: 1,
        settings: {
          businessName: 'ขวัญใจ สไลด์ออน Power by KTH',
          area: 'รังสิต',
          phone: '0828936696',
          lineId: 'KHEM',
          facebookUrl: 'https://www.facebook.com/profile.php?id=61595262760907',
        },
        trucks: [{ id: 'legacy-truck', plate: '1กท 7777', name: 'คันเดิม', createdAt: '2026-11-01T00:00:00.000Z' }],
        jobs: [],
      }),
    )
  })
  await page.reload()
  await page.getByRole('button', { name: 'รถ', exact: true }).click()
  await expect(page.getByRole('heading', { name: '1กท 7777' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ktrax.db.v1'))).toContain('1กท 7777')
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ktrack.db.v1'))).toBeNull()
})

test('service worker serves the app offline', async ({ page, context }) => {
  test.skip(process.env.KTRAX_PREVIEW !== '1', 'the service worker is registered on the production build')
  await page.goto('/')
  await page.waitForFunction(async () => {
    const registration = await navigator.serviceWorker.getRegistration()
    return Boolean(registration?.active && navigator.serviceWorker.controller)
  })
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ขวัญใจ')
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ขวัญใจ')
  await expect(page.getByRole('link', { name: /โทรด่วน 24 ชม/ })).toBeVisible()
})
