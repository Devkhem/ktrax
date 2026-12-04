import { useState } from 'react'
import { formatNumber, formatThb } from '../format.ts'
import { straightLineKm } from '../geo.ts'
import { STATUS_LABEL } from '../status.ts'
import { useStore } from '../store.tsx'
import { formatWhen, inPeriod } from '../time.ts'

type Filter = 'all' | 'open' | 'today'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'open', label: 'ยังไม่จบ' },
  { id: 'today', label: 'วันนี้' },
]

type Props = { onOpen: (id: string) => void }

export function JobList({ onOpen }: Props) {
  const { db } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const jobs = [...db.jobs]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .filter((job) => {
      if (filter === 'open') return job.status !== 'delivered'
      if (filter === 'today') return inPeriod(job.createdAt, 'today')
      return true
    })

  return (
    <section>
      <div className="page-head">
        <h2>รายการงาน</h2>
        <p className="hint">งานทั้งหมดที่บันทึกไว้ในเครื่องนี้</p>
      </div>
      <div className="segment" role="group" aria-label="กรองงาน">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {jobs.length === 0 ? (
        <div className="empty">
          <p className="empty-title">ยังไม่มีงานในตัวกรองนี้</p>
          <p className="hint">เริ่มงานจากแท็บเริ่ม เมื่อรับสายลูกค้า</p>
        </div>
      ) : (
        <div className="stack">
          {jobs.map((job) => {
            const truck = db.trucks.find((item) => item.id === job.truckId)
            const km = straightLineKm(job)
            return (
              <button key={job.id} type="button" className="job-row" onClick={() => onOpen(job.id)}>
                <span className="job-row-top">
                  <span className={`chip chip-${job.status}`}>{STATUS_LABEL[job.status]}</span>
                  <strong>{formatThb(job.price)}</strong>
                </span>
                <span className="route">
                  {job.pickup} → {job.dropoff}
                </span>
                <span className="meta">
                  {truck ? `${truck.plate} · ${truck.name}` : 'รถถูกลบจากเครื่อง'} · {formatWhen(job.createdAt)}
                  {km !== null ? ` · เส้นตรง ${formatNumber(km, 2)} กม.` : ''}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
