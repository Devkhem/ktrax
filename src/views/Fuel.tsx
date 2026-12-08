import { useState, type FormEvent } from 'react'
import { fuelLegs, litresOf } from '../fuel.ts'
import { formatNumber } from '../format.ts'
import { useStore } from '../store.tsx'
import { bangkokDateKey, formatWhen } from '../time.ts'

export function Fuel() {
  const { db, addFuel, deleteFuel } = useStore()
  const [truckId, setTruckId] = useState(db.trucks[0]?.id ?? '')
  const [date, setDate] = useState(bangkokDateKey(new Date()))
  const [baht, setBaht] = useState('')
  const [litres, setLitres] = useState('')
  const [pricePerLitre, setPricePerLitre] = useState('')
  const [odometer, setOdometer] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  function optionalNumber(raw: string): number | null {
    const cleaned = raw.trim().replace(/,/g, '')
    if (!cleaned) return null
    const value = Number(cleaned)
    if (!Number.isFinite(value) || value < 0) return null
    return value
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    const amount = optionalNumber(baht)
    if (!truckId) return setError('เลือกรถก่อน')
    if (amount === null) return setError('ใส่จำนวนเงินเป็นบาท')
    const litreValue = optionalNumber(litres)
    const priceValue = optionalNumber(pricePerLitre)
    const odoValue = optionalNumber(odometer)
    if (litres.trim() && litreValue === null) return setError('ลิตรต้องเป็นตัวเลข')
    if (pricePerLitre.trim() && (priceValue === null || priceValue <= 0)) return setError('บาทต่อลิตรต้องมากกว่า 0')
    if (odometer.trim() && odoValue === null) return setError('เลขไมล์ต้องเป็นตัวเลข')
    const derivedLitres =
      litreValue ?? (priceValue && priceValue > 0 && amount > 0 ? amount / priceValue : null)
    const result = addFuel({
      truckId,
      filledAt: `${date}T12:00:00+07:00`,
      baht: amount,
      litres: derivedLitres,
      bahtPerLitre: priceValue ?? (derivedLitres && derivedLitres > 0 ? amount / derivedLitres : null),
      odometer: odoValue,
    })
    if (!result.ok) return setError(result.error)
    setBaht('')
    setLitres('')
    setPricePerLitre('')
    setOdometer('')
    setError(null)
    setMessage('บันทึกการเติมแล้ว')
  }

  const fills = [...db.fuels].sort((a, b) => b.filledAt.localeCompare(a.filledAt))

  return (
    <section className="stack">
      <div className="page-head">
        <h2>น้ำมัน</h2>
        <p className="hint">บันทึกการเติมดีเซลของแต่ละคัน กม./ลิตรคิดจากเลขไมล์สองครั้งที่ติดกัน</p>
      </div>
      {db.trucks.length === 0 ? (
        <div className="empty">
          <p className="empty-title">ยังไม่มีรถ</p>
          <p className="hint">เพิ่มรถก่อน แล้วค่อยบันทึกการเติม</p>
        </div>
      ) : (
        <form className="card stack" onSubmit={submit}>
          <label className="field">
            รถ
            <select value={truckId} onChange={(event) => setTruckId(event.target.value)}>
              {db.trucks.map((truck) => (
                <option key={truck.id} value={truck.id}>
                  {truck.plate} · {truck.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            วันที่เติม
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
          </label>
          <label className="field">
            จำนวนเงิน (บาท)
            <input value={baht} onChange={(event) => setBaht(event.target.value)} inputMode="decimal" placeholder="เช่น 800" />
          </label>
          <label className="field">
            ลิตร (ไม่บังคับ)
            <input value={litres} onChange={(event) => setLitres(event.target.value)} inputMode="decimal" placeholder="หรือใส่บาท/ลิตรด้านล่าง" />
          </label>
          <label className="field">
            บาทต่อลิตร (ไม่บังคับ)
            <input value={pricePerLitre} onChange={(event) => setPricePerLitre(event.target.value)} inputMode="decimal" placeholder="เช่น 32.50" />
          </label>
          <label className="field">
            เลขไมล์ (กม.)
            <input value={odometer} onChange={(event) => setOdometer(event.target.value)} inputMode="decimal" placeholder="เช่น 120340" />
          </label>
          {error && <p className="alert" role="alert">{error}</p>}
          {message && <p className="alert alert-ok" role="status">{message}</p>}
          <button type="submit" className="btn-primary">บันทึกการเติม</button>
        </form>
      )}
      {fills.length === 0 ? (
        <div className="empty">
          <p className="empty-title">ยังไม่มีการเติม</p>
          <p className="hint">เติมสองครั้งพร้อมเลขไมล์ แอปจะคิดกม./ลิตรและบาท/กม.ให้</p>
        </div>
      ) : (
        <div className="stack">
          {fills.map((fill) => {
            const truck = db.trucks.find((item) => item.id === fill.truckId)
            const leg = fuelLegs(db.fuels, fill.truckId).find((item) => item.fillId === fill.id)
            const litres = litresOf(fill)
            return (
              <article key={fill.id} className="card stack">
                <div className="job-row-top">
                  <strong>{truck ? truck.plate : 'ไม่พบรถ'}</strong>
                  <span>{formatNumber(fill.baht, Number.isInteger(fill.baht) ? 0 : 2)} บาท</span>
                </div>
                <p className="meta">{formatWhen(fill.filledAt)}</p>
                <p>
                  {litres == null ? 'ไม่ได้ระบุลิตร' : `${formatNumber(litres, 2)} ลิตร`}
                  {fill.odometer == null ? '' : ` · ไมล์ ${formatNumber(fill.odometer, 0)}`}
                </p>
                {leg && (
                  <p className="callout" data-testid={`fuel-leg-${fill.id}`}>
                    จากไมล์ก่อนหน้า {formatNumber(leg.km, 1)} กม.
                    {leg.kmPerLitre == null ? '' : ` · ${formatNumber(leg.kmPerLitre, 2)} กม./ลิตร`}
                    {` · ${formatNumber(leg.bahtPerKm, 2)} บาท/กม.`}
                  </p>
                )}
                <button type="button" className="btn-ghost" onClick={() => deleteFuel(fill.id)}>
                  ลบบิลนี้
                </button>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
