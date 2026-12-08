import { DEFAULT_SETTINGS } from './defaults.ts'
import { fuelCostIsEstimate, jobFuelCost, jobRoadKm } from './fuel.ts'
import { straightLineKm } from './geo.ts'
import { STATUS_LABEL } from './status.ts'
import type { FuelFill, Job, Settings, Truck } from './types.ts'

const HEADERS = [
  'รหัสงาน',
  'สร้างเมื่อ',
  'สถานะ',
  'ทะเบียน',
  'ชื่อรถ',
  'ลูกค้า',
  'เบอร์ลูกค้า',
  'จุดรับ',
  'จุดส่ง',
  'ราคา_บาท',
  'เริ่ม_ละติจูด',
  'เริ่ม_ลองจิจูด',
  'เริ่ม_ความแม่นยำ_ม',
  'เริ่ม_เวลา',
  'จบ_ละติจูด',
  'จบ_ลองจิจูด',
  'จบ_ความแม่นยำ_ม',
  'จบ_เวลา',
  'ส่งเมื่อ',
  'ระยะทางเส้นตรง_กม',
  'ไมล์เริ่ม',
  'ไมล์จบ',
  'ระยะตามไมล์_กม',
  'จุดรับ_ละติจูด',
  'จุดรับ_ลองจิจูด',
  'จุดส่ง_ละติจูด',
  'จุดส่ง_ลองจิจูด',
  'ค่าน้ำมันงาน_บาท',
  'ค่าน้ำมันเป็นประมาณการ',
]

function csvText(value: string): string {
  let text = value
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

function csvNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return ''
  return String(value)
}

const FUEL_HEADERS = ['รหัสเติม', 'วันที่เติม', 'ทะเบียน', 'ชื่อรถ', 'บาท', 'ลิตร', 'บาทต่อลิตร', 'เลขไมล์']

export function jobsToCsv(
  jobs: Job[],
  trucks: Truck[],
  fills: FuelFill[] = [],
  settings: Settings = DEFAULT_SETTINGS,
): string {
  const lines = [HEADERS.join(',')]
  const ordered = [...jobs].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  for (const job of ordered) {
    const truck = trucks.find((item) => item.id === job.truckId)
    const km = straightLineKm(job)
    const road = jobRoadKm(job)
    const fuel = jobFuelCost(job, fills, settings)
    const cells = [
      csvText(job.id),
      csvText(job.createdAt),
      csvText(STATUS_LABEL[job.status]),
      csvText(truck?.plate ?? ''),
      csvText(truck?.name ?? ''),
      csvText(job.customerName),
      csvText(job.customerPhone),
      csvText(job.pickup),
      csvText(job.dropoff),
      csvNumber(job.price),
      csvNumber(job.startGeo?.lat),
      csvNumber(job.startGeo?.lng),
      csvNumber(job.startGeo?.accuracy),
      csvText(job.startGeo?.timestamp ?? ''),
      csvNumber(job.endGeo?.lat),
      csvNumber(job.endGeo?.lng),
      csvNumber(job.endGeo?.accuracy),
      csvText(job.endGeo?.timestamp ?? ''),
      csvText(job.deliveredAt ?? ''),
      km === null ? '' : csvNumber(Number(km.toFixed(3))),
      csvNumber(job.startOdometer),
      csvNumber(job.endOdometer),
      road === null ? '' : csvNumber(Number(road.toFixed(3))),
      csvNumber(job.pickupPoint?.lat),
      csvNumber(job.pickupPoint?.lng),
      csvNumber(job.dropoffPoint?.lat),
      csvNumber(job.dropoffPoint?.lng),
      fuel === null ? '' : csvNumber(Number(fuel.baht.toFixed(2))),
      fuel === null ? '' : fuelCostIsEstimate(fuel) ? 'ใช่' : 'ไม่',
    ]
    lines.push(cells.join(','))
  }
  lines.push('')
  lines.push(FUEL_HEADERS.join(','))
  const fuelRows = [...fills].sort((a, b) => a.filledAt.localeCompare(b.filledAt))
  for (const fill of fuelRows) {
    const truck = trucks.find((item) => item.id === fill.truckId)
    lines.push(
      [
        csvText(fill.id),
        csvText(fill.filledAt),
        csvText(truck?.plate ?? ''),
        csvText(truck?.name ?? ''),
        csvNumber(fill.baht),
        csvNumber(fill.litres),
        csvNumber(fill.bahtPerLitre),
        csvNumber(fill.odometer),
      ].join(','),
    )
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
