import { useState } from 'react'
import { ConfirmDialog } from '../components/Dialog.tsx'
import { takeFlash } from '../flash.ts'
import { formatNumber, formatPhone, formatThb, parsePrice, telHref } from '../format.ts'
import { fuelCostIsEstimate, jobFuelCost, jobRoadKm } from '../fuel.ts'
import { straightLineKm } from '../geo.ts'
import { coordPair, mapsDestinationUrl, mapsRouteUrl } from '../links.ts'
import { capturePosition, geoErrorMessage } from '../locate.ts'
import { nextStatus, prevStatus, STATUS_LABEL, STATUS_ORDER } from '../status.ts'
import { useStore } from '../store.tsx'
import { formatWhen } from '../time.ts'
import type { GeoPoint } from '../types.ts'

type Props = {
  id: string
  onBack: () => void
}

export function JobDetail({ id, onBack }: Props) {
  const { db, updateJob, deleteJob } = useStore()
  const job = db.jobs.find((item) => item.id === id)
  const [message, setMessage] = useState<string | null>(() => takeFlash())
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)
  const [endOdo, setEndOdo] = useState(job?.endOdometer?.toString() ?? '')
  const [draft, setDraft] = useState({
    truckId: job?.truckId ?? '',
    customerName: job?.customerName ?? '',
    customerPhone: job?.customerPhone ?? '',
    pickup: job?.pickup ?? '',
    dropoff: job?.dropoff ?? '',
    price: job ? (Number.isInteger(job.price) ? String(job.price) : job.price.toFixed(2)) : '',
  })

  if (!job) {
    return (
      <section>
        <h2>ไม่พบงานนี้</h2>
        <button type="button" className="btn-secondary" onClick={onBack}>
          กลับไปรายการ
        </button>
      </section>
    )
  }

  const truck = db.trucks.find((item) => item.id === job.truckId)
  const km = straightLineKm(job)
  const next = nextStatus(job.status)
  const previous = prevStatus(job.status)
  const currentIndex = STATUS_ORDER.indexOf(job.status)

  async function recapture(which: 'start' | 'end') {
    setBusy(true)
    setMessage(null)
    try {
      const geo = await capturePosition()
      const patch = which === 'start' ? { startGeo: geo } : { endGeo: geo }
      const ok = updateJob(job!.id, patch)
      setMessage(ok ? 'บันทึกพิกัดแล้ว' : 'บันทึกพิกัดไม่สำเร็จ')
    } catch (error) {
      setMessage(geoErrorMessage(error))
    } finally {
      setBusy(false)
    }
  }

  async function advance() {
    if (!next || busy) return
    setBusy(true)
    setMessage(null)
    try {
      if (next === 'delivered') {
        let endGeo: GeoPoint | null = null
        let warning: string | null = null
        try {
          endGeo = await capturePosition()
        } catch (error) {
          warning = geoErrorMessage(error)
        }
        const ok = updateJob(job!.id, {
          status: 'delivered',
          endGeo,
          deliveredAt: new Date().toISOString(),
        })
        if (ok) setMessage(warning ?? 'บันทึกว่าส่งรถแล้ว')
      } else {
        updateJob(job!.id, { status: next, endGeo: null, deliveredAt: null })
      }
    } finally {
      setBusy(false)
    }
  }

  function goBackStatus() {
    if (!previous) return
    updateJob(job!.id, { status: previous, endGeo: null, deliveredAt: null })
    setMessage(null)
  }

  function saveEdit() {
    const priceValue = parsePrice(draft.price)
    if (!draft.pickup.trim() || !draft.dropoff.trim() || priceValue === null) {
      setEditError('ใส่จุดรับ จุดส่ง และราคาให้ครบ')
      return
    }
    if (!db.trucks.some((item) => item.id === draft.truckId)) {
      setEditError('เลือกรถที่มีในเครื่อง')
      return
    }
    const ok = updateJob(job!.id, {
      truckId: draft.truckId,
      customerName: draft.customerName.trim(),
      customerPhone: draft.customerPhone.trim(),
      pickup: draft.pickup.trim(),
      dropoff: draft.dropoff.trim(),
      price: priceValue,
    })
    if (!ok) {
      setEditError('บันทึกไม่สำเร็จ')
      return
    }
    setEditing(false)
    setEditError(null)
    setMessage('บันทึกรายละเอียดแล้ว')
  }

  function pointLine(label: string, point: GeoPoint | null, testId: string) {
    if (!point) return <p className="hint">ยังไม่มีพิกัด{label}</p>
    const accuracy = point.accuracy != null && point.accuracy > 0 ? ` · ± ${Math.round(point.accuracy)} ม.` : ''
    return (
      <p>
        <span className="meta">{label}</span>
        <br />
        <span data-testid={testId}>
          {point.lat.toFixed(5)}, {point.lng.toFixed(5)}
        </span>
        {accuracy}
        <br />
        <span className="meta">{formatWhen(point.timestamp)}</span>
      </p>
    )
  }

  return (
    <section className="stack">
      <div className="page-head">
        <h2>ใบงาน</h2>
        <p className="meta">{formatWhen(job.createdAt)}</p>
      </div>
      <div className="card stack">
        <div className="job-row-top">
          <span className={`chip chip-${job.status}`} data-testid="job-status">
            {STATUS_LABEL[job.status]}
          </span>
          <strong>{formatThb(job.price)}</strong>
        </div>
        <p className="plate">{truck ? truck.plate : 'ไม่พบรถ'}</p>
        <p className="hint">{truck ? truck.name : 'รถถูกลบจากเครื่อง แต่ประวัติงานยังอยู่'}</p>
        <p className="route">
          {job.pickup} → {job.dropoff}
        </p>
        {job.customerName && <p>ลูกค้า {job.customerName}</p>}
        {job.customerPhone && (
          <a className="text-link" href={telHref(job.customerPhone)}>
            โทรหาลูกค้า {formatPhone(job.customerPhone)}
          </a>
        )}
      </div>
      <ol className="stepper">
        {STATUS_ORDER.map((status, index) => {
          const state = index < currentIndex ? 'done' : index === currentIndex ? 'on' : ''
          return (
            <li key={status} className={`step ${state}`}>
              <span className="bar" />
              {STATUS_LABEL[status]}
            </li>
          )
        })}
      </ol>
      {next && (
        <button type="button" className="btn-primary" onClick={() => void advance()} disabled={busy}>
          {busy ? 'กำลังจับพิกัด…' : `ไปขั้นถัดไป: ${STATUS_LABEL[next]}`}
        </button>
      )}
      {message && (
        <p className={message.includes('แล้ว') && !message.includes('ไม่') ? 'alert alert-ok' : 'alert alert-warn'} role="status">
          {message}
        </p>
      )}
      <div className="card stack">
        <h3>พิกัด</h3>
        {pointLine('เริ่มงาน', job.startGeo, 'start-coord')}
        <button type="button" className="btn-secondary" onClick={() => void recapture('start')} disabled={busy}>
          {job.startGeo ? 'จับพิกัดเริ่มอีกครั้ง' : 'จับพิกัดเริ่ม'}
        </button>
        {pointLine('ส่งรถ', job.endGeo, 'end-coord')}
        {job.status === 'delivered' && (
          <button type="button" className="btn-secondary" onClick={() => void recapture('end')} disabled={busy}>
            {job.endGeo ? 'จับพิกัดจบอีกครั้ง' : 'จับพิกัดจบ'}
          </button>
        )}
        <div className="callout" data-testid="straight-line">
          {km === null ? (
            'ยังคำนวณระยะทางเส้นตรงไม่ได้ เพราะต้องมีทั้งพิกัดเริ่มและพิกัดจบ'
          ) : (
            <>
              ระยะทางเส้นตรง <strong data-testid="straight-km">{formatNumber(km, 2)}</strong> กม. ไม่ใช่ระยะทางตามถนน
            </>
          )}
        </div>
      </div>
      <div className="card stack">
        <h3>ไมล์และน้ำมัน</h3>
        <p className="hint">ไมล์เริ่ม {job.startOdometer == null ? 'ยังไม่ใส่' : formatNumber(job.startOdometer, 0)}</p>
        <label className="field">
          เลขไมล์ตอนจบ
          <input value={endOdo} onChange={(event) => setEndOdo(event.target.value)} inputMode="decimal" />
        </label>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const value = endOdo.trim() ? Number(endOdo.replace(/,/g, '')) : null
            if (endOdo.trim() && (value === null || !Number.isFinite(value) || value < 0)) {
              setMessage('เลขไมล์ตอนจบต้องเป็นตัวเลข')
              return
            }
            updateJob(job.id, { endOdometer: value })
            setMessage('บันทึกไมล์แล้ว')
          }}
        >
          บันทึกไมล์จบ
        </button>
        {jobRoadKm(job) != null && (
          <p>
            ระยะตามไมล์ <strong data-testid="road-km">{formatNumber(jobRoadKm(job) ?? 0, 1)}</strong> กม.
          </p>
        )}
        {(() => {
          const cost = jobFuelCost(job, db.fuels, db.settings)
          if (!cost) {
            return <p className="hint">ยังคิดค่าน้ำมันของงานนี้ไม่ได้ ใส่ไมล์หรือมีพิกัดครบ และมีอัตราบาท/กม.</p>
          }
          const estimate = fuelCostIsEstimate(cost)
          return (
            <p className="callout" data-testid="job-fuel-cost">
              ค่าน้ำมัน {formatNumber(cost.baht, 0)} บาท
              {estimate ? ' (ประมาณการ)' : ''}
              {' · '}
              {cost.kmSource === 'odometer' ? 'ใช้ระยะตามไมล์' : 'ใช้ระยะเส้นตรง'}
              {' · '}
              {cost.rateSource === 'fillups' ? 'อัตราจากบิลเติม' : 'อัตราจากค่าที่ตั้งไว้'}
              {` · ${formatNumber(cost.bahtPerKm, 2)} บาท/กม.`}
            </p>
          )
        })()}
      </div>
      <div className="card stack">
        <h3>นำทาง</h3>
        <a className="btn-secondary" href={mapsRouteUrl(job.pickup, job.dropoff)} target="_blank" rel="noopener noreferrer">
          เปิดเส้นทางจุดรับ → จุดส่ง
        </a>
        <a className="btn-secondary" href={mapsDestinationUrl(job.pickup)} target="_blank" rel="noopener noreferrer">
          นำทางไปจุดรับ
        </a>
        <a className="btn-secondary" href={mapsDestinationUrl(job.dropoff)} target="_blank" rel="noopener noreferrer">
          นำทางไปจุดส่ง
        </a>
        {job.pickupPoint && (
          <a
            className="btn-secondary"
            href={mapsDestinationUrl(`${job.pickupPoint.lat},${job.pickupPoint.lng}`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            นำทางจุดรับ
          </a>
        )}
        {job.dropoffPoint && (
          <a
            className="btn-secondary"
            href={mapsDestinationUrl(`${job.dropoffPoint.lat},${job.dropoffPoint.lng}`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            นำทางจุดส่ง
          </a>
        )}
        {job.pickupPoint && job.dropoffPoint && (
          <a
            className="btn-secondary"
            href={mapsRouteUrl(`${job.pickupPoint.lat},${job.pickupPoint.lng}`, `${job.dropoffPoint.lat},${job.dropoffPoint.lng}`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            เปิดเส้นทางจุดรับ → จุดส่งตามพิกัด
          </a>
        )}
        {job.startGeo && job.endGeo && (
          <a
            className="btn-secondary"
            href={mapsRouteUrl(coordPair(job.startGeo), coordPair(job.endGeo))}
            target="_blank"
            rel="noopener noreferrer"
          >
            เปิดเส้นทางตามพิกัดที่บันทึก
          </a>
        )}
        <p className="hint">เปิดใน Google Maps จากลิงก์ธรรมดา ไม่ได้ใช้กุญแจ API ระยะในแอปยังเป็นเส้นตรง</p>
      </div>
      {editing ? (
        <div className="card stack">
          <h3>แก้ไขรายละเอียด</h3>
          <label className="field">
            รถ
            <select value={draft.truckId} onChange={(event) => setDraft({ ...draft, truckId: event.target.value })}>
              {db.trucks.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.plate} · {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            ชื่อลูกค้า (ไม่บังคับ)
            <input
              value={draft.customerName}
              onChange={(event) => setDraft({ ...draft, customerName: event.target.value })}
            />
          </label>
          <label className="field">
            เบอร์ลูกค้า (ไม่บังคับ)
            <input
              value={draft.customerPhone}
              onChange={(event) => setDraft({ ...draft, customerPhone: event.target.value })}
              inputMode="tel"
            />
          </label>
          <label className="field">
            จุดรับรถ
            <textarea value={draft.pickup} onChange={(event) => setDraft({ ...draft, pickup: event.target.value })} rows={2} />
          </label>
          <label className="field">
            จุดส่งรถ
            <textarea value={draft.dropoff} onChange={(event) => setDraft({ ...draft, dropoff: event.target.value })} rows={2} />
          </label>
          <label className="field">
            ราคาที่ตกลง (บาท)
            <input
              value={draft.price}
              onChange={(event) => setDraft({ ...draft, price: event.target.value })}
              inputMode="decimal"
            />
          </label>
          {editError && (
            <p className="alert" role="alert">
              {editError}
            </p>
          )}
          <div className="row">
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              ยกเลิก
            </button>
            <button type="button" className="btn-primary" onClick={saveEdit}>
              บันทึกการแก้ไข
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setDraft({
              truckId: job.truckId,
              customerName: job.customerName,
              customerPhone: job.customerPhone,
              pickup: job.pickup,
              dropoff: job.dropoff,
              price: Number.isInteger(job.price) ? String(job.price) : job.price.toFixed(2),
            })
            setEditing(true)
          }}
        >
          แก้ไขรายละเอียด
        </button>
      )}
      <div className="row">
        {previous && (
          <button type="button" className="btn-ghost" onClick={goBackStatus}>
            ย้อนสถานะ
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(true)}>
          ลบงาน
        </button>
      </div>
      <button type="button" className="btn-secondary" onClick={onBack}>
        กลับไปรายการ
      </button>
      {confirmDelete && (
        <ConfirmDialog
          title="ลบงานนี้?"
          confirmLabel="ลบงาน"
          danger
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteJob(job.id)
            onBack()
          }}
        >
          งานจะหายจากเครื่องนี้ถาวร ถ้าต้องเก็บไว้ให้ส่งออก CSV หรือ JSON ก่อน
        </ConfirmDialog>
      )}
    </section>
  )
}
