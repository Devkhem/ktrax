import type { JobStatus } from './types.ts'

export const STATUS_ORDER: readonly JobStatus[] = ['received', 'enroute', 'towing', 'delivered']

export const STATUS_LABEL: Record<JobStatus, string> = {
  received: 'รับงาน',
  enroute: 'กำลังไปรับ',
  towing: 'กำลังลาก',
  delivered: 'ส่งรถแล้ว',
}

export function nextStatus(status: JobStatus): JobStatus | null {
  const index = STATUS_ORDER.indexOf(status)
  if (index < 0 || index >= STATUS_ORDER.length - 1) return null
  return STATUS_ORDER[index + 1]
}

export function prevStatus(status: JobStatus): JobStatus | null {
  const index = STATUS_ORDER.indexOf(status)
  if (index <= 0) return null
  return STATUS_ORDER[index - 1]
}
