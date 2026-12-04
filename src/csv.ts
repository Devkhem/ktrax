import { straightLineKm } from './geo.ts'
import { STATUS_LABEL } from './status.ts'
import type { Job, Truck } from './types.ts'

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

export function jobsToCsv(jobs: Job[], trucks: Truck[]): string {
  const lines = [HEADERS.join(',')]
  const ordered = [...jobs].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  for (const job of ordered) {
    const truck = trucks.find((item) => item.id === job.truckId)
    const km = straightLineKm(job)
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
    ]
    lines.push(cells.join(','))
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`
}
