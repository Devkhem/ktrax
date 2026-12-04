import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const base = process.env.KTRAX_URL ?? 'http://127.0.0.1:43123'
const out = '/tmp/ktrax-shots'
mkdirSync(out, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'th-TH',
  timezoneId: 'Asia/Bangkok',
  permissions: ['geolocation'],
  geolocation: { latitude: 14.02, longitude: 100.62 },
  userAgent:
    'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
})
const page = await context.newPage()

async function tap(locator) {
  await locator.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'nearest' })
    if (element instanceof HTMLElement) element.click()
  })
}

async function shot(name) {
  await page.screenshot({ path: `${out}/${name}.png` })
}

await page.goto(base)
await page.getByRole('button', { name: 'รถ', exact: true }).click()
await page.getByLabel('ทะเบียน').fill('1กท 8891')
await page.getByLabel('ชื่อรถ').fill('สไลด์ใหญ่')
await page.getByRole('button', { name: 'เพิ่มรถ' }).click()
await page.getByLabel('ทะเบียน').fill('8กท 2210')
await page.getByLabel('ชื่อรถ').fill('สไลด์เล็ก')
await page.getByRole('button', { name: 'เพิ่มรถ' }).click()
await shot('trucks')

await page.getByRole('button', { name: 'พิมพ์ QR 1กท 8891' }).click()
await page.getByTestId('qr-payload').waitFor()
await shot('truck_qr')
await page.getByRole('button', { name: 'ปิด' }).click()

await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
await shot('new_job')
await page.getByRole('radio', { name: /1กท 8891/ }).evaluate((element) => {
  if (element instanceof HTMLElement) element.click()
})
await page.getByLabel('ชื่อลูกค้า (ไม่บังคับ)').fill('คุณสมศรี')
await page.getByLabel('เบอร์ลูกค้า (ไม่บังคับ)').fill('0891234567')
await page.getByLabel('จุดรับรถ').fill('ฟิวเจอร์พาร์ค รังสิต')
await page.getByLabel('จุดส่งรถ').fill('เซียร์รังสิต')
await page.getByLabel('ราคาที่ตกลง (บาท)').fill('1800')
await tap(page.getByRole('button', { name: 'เริ่มงาน', exact: true }))
await page.getByTestId('job-status').waitFor()
await tap(page.getByRole('button', { name: 'ไปขั้นถัดไป: กำลังไปรับ' }))
await tap(page.getByRole('button', { name: 'ไปขั้นถัดไป: กำลังลาก' }))
await context.setGeolocation({ latitude: 14.07, longitude: 100.62 })
await tap(page.getByRole('button', { name: 'ไปขั้นถัดไป: ส่งรถแล้ว' }))
await page.getByTestId('straight-km').waitFor()
await page.getByTestId('straight-line').evaluate((element) => element.scrollIntoView({ block: 'center' }))
await shot('job_detail')

await page.getByRole('button', { name: 'เริ่ม', exact: true }).click()
await page.getByRole('radio', { name: /8กท 2210/ }).evaluate((element) => {
  if (element instanceof HTMLElement) element.click()
})
await page.getByLabel('ชื่อลูกค้า (ไม่บังคับ)').fill('คุณวิชัย')
await page.getByLabel('จุดรับรถ').fill('ตลาดรังสิต')
await page.getByLabel('จุดส่งรถ').fill('คลองหลวง')
await page.getByLabel('ราคาที่ตกลง (บาท)').fill('2500')
await context.setGeolocation({ latitude: 14.03, longitude: 100.63 })
await tap(page.getByRole('button', { name: 'เริ่มงาน', exact: true }))
await page.getByTestId('job-status').waitFor()
await tap(page.getByRole('button', { name: 'ไปขั้นถัดไป: กำลังไปรับ' }))
await tap(page.getByRole('button', { name: 'ไปขั้นถัดไป: กำลังลาก' }))

await page.getByRole('button', { name: 'ภาพรวม', exact: true }).click()
await page.getByTestId('stat-jobs').waitFor()
await shot('dashboard')

await page.getByRole('button', { name: 'งาน', exact: true }).click()
await shot('job_list')

await page.getByRole('button', { name: 'ตั้งค่า', exact: true }).click()
await shot('settings')

const overlap = await page.evaluate(() => {
  const bar = document.querySelector('.quick-bar')
  const rect = bar?.getBoundingClientRect()
  const hit = rect ? document.elementFromPoint(rect.left + 20, rect.top + 20)?.className : null
  return { top: rect?.top, bottom: rect?.bottom, height: rect?.height, hit }
})
console.log(JSON.stringify(overlap))
console.log(out)

await browser.close()
