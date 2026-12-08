import { useState } from 'react'
import { formatNumber, formatThb } from '../format.ts'
import { STATUS_LABEL } from '../status.ts'
import { summarize } from '../stats.ts'
import { useStore } from '../store.tsx'
import { periodCaption, type Period } from '../time.ts'

const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'วันนี้' },
  { id: 'week', label: 'สัปดาห์นี้' },
  { id: 'month', label: 'เดือนนี้' },
]

type Props = {
  onNew: () => void
  onOpenJob: (id: string) => void
}

export function Dashboard({ onNew, onOpenJob }: Props) {
  const { db } = useStore()
  const [period, setPeriod] = useState<Period>('today')
  const summary = summarize(db.jobs, period, new Date(), db.fuels, db.settings)
  const openJobs = db.jobs
    .filter((job) => job.status !== 'delivered')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  return (
    <section>
      <div className="page-head">
        <h2>ภาพรวมงาน</h2>
        <p className="hint">บันทึกงานรถสไลด์ไว้ในเครื่องนี้</p>
      </div>
      <button type="button" className="btn-primary" onClick={onNew}>
        เริ่มงานใหม่
      </button>
      <div className="segment" role="group" aria-label="ช่วงเวลา">
        {PERIODS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={period === item.id}
            onClick={() => setPeriod(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="period-caption">{periodCaption(period)}</p>
      <div className="stats">
        <div className="stat">
          <span className="num" data-testid="stat-jobs">
            {summary.count}
          </span>
          <span className="label">งาน</span>
        </div>
        <div className="stat">
          <span className="num" data-testid="stat-revenue">
            {formatNumber(summary.revenue, Number.isInteger(summary.revenue) ? 0 : 2)}
          </span>
          <span className="label">บาท ที่ตกลง</span>
        </div>
        <div className="stat">
          <span className="num" data-testid="stat-km">
            {summary.kmJobs === 0 ? '—' : formatNumber(summary.km, 2)}
          </span>
          <span className="label">กม. เส้นตรง</span>
        </div>
        <div className="stat">
          <span className="num" data-testid="stat-fuel-spent">
            {formatNumber(summary.fuelSpent, Number.isInteger(summary.fuelSpent) ? 0 : 2)}
          </span>
          <span className="label">บาท น้ำมันที่เติม</span>
        </div>
        <div className="stat">
          <span className="num" data-testid="stat-job-fuel">
            {summary.jobFuelCount === 0 ? '—' : formatNumber(summary.jobFuel, 0)}
          </span>
          <span className="label">บาท ค่าน้ำมันงาน (ประมาณ)</span>
        </div>
        <div className="stat">
          <span className="num" data-testid="stat-net">
            {formatNumber(summary.net, 0)}
          </span>
          <span className="label">บาท กำไรหลังหักน้ำมัน</span>
        </div>
      </div>
      <p className="hint">
        ส่งแล้ว {summary.delivered} จาก {summary.count}
        {summary.kmJobs > 0 ? ` · กม.จาก ${summary.kmJobs} งานที่มีพิกัดครบ` : ''}
        {' · '}
        ระยะทางเป็นเส้นตรง ไม่ใช่ระยะทางตามถนน
        {' · '}
        กำไร = ยอดที่ตกลง − ค่าน้ำมันของงาน
        {summary.jobFuelCount === 0
          ? ' (ยังไม่มีอัตราน้ำมัน จึงยังไม่หัก)'
          : summary.jobFuelEstimated > 0
            ? ` (ประมาณจาก ${summary.jobFuelEstimated} งาน ที่ใช้ระยะเส้นตรงหรืออัตราที่ตั้งไว้)`
            : ' (ใช้ไมล์จริงและอัตราจากบิลเติม)'}
      </p>
      <h3 className="section-title">งานที่ยังไม่จบ</h3>
      {openJobs.length === 0 ? (
        <div className="empty">
          <p className="empty-title">ไม่มีงานค้าง</p>
          <p className="hint">เมื่อมีลูกค้าเรียก กดเริ่มงาน แล้วกรอกจุดรับ จุดส่ง และราคา</p>
        </div>
      ) : (
        <div className="stack">
          {openJobs.map((job) => {
            const truck = db.trucks.find((item) => item.id === job.truckId)
            return (
              <button key={job.id} type="button" className="job-row" onClick={() => onOpenJob(job.id)}>
                <span className="job-row-top">
                  <span className={`chip chip-${job.status}`}>{STATUS_LABEL[job.status]}</span>
                  <strong>{formatThb(job.price)}</strong>
                </span>
                <span className="route">
                  {truck ? truck.plate : 'ไม่พบรถ'} · {job.pickup} → {job.dropoff}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
