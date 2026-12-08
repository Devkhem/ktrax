import { useState, type ChangeEvent, type FormEvent } from 'react'
import { PlaceShare } from '../components/PlaceShare.tsx'
import { Scanner } from '../components/Scanner.tsx'
import { setFlash } from '../flash.ts'
import { parsePrice } from '../format.ts'
import { capturePosition, geoErrorMessage } from '../locate.ts'
import { mapsRouteUrl } from '../links.ts'
import { parseTruckQr } from '../qr.ts'
import { scanQrFromFile } from '../scan.ts'
import { useStore } from '../store.tsx'
import type { GeoPoint, MapPoint } from '../types.ts'

type Props = {
  initialTruckId?: string
  onCreated: (id: string) => void
  onManageTrucks: () => void
}

export function JobForm({ initialTruckId, onCreated, onManageTrucks }: Props) {
  const { db, addJob } = useStore()
  const [truckId, setTruckId] = useState(() => {
    if (initialTruckId && db.trucks.some((truck) => truck.id === initialTruckId)) return initialTruckId
    if (db.trucks.length === 1) return db.trucks[0].id
    return ''
  })
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [pickup, setPickup] = useState('')
  const [dropoff, setDropoff] = useState('')
  const [price, setPrice] = useState('')
  const [startOdo, setStartOdo] = useState('')
  const [pickupShare, setPickupShare] = useState('')
  const [dropoffShare, setDropoffShare] = useState('')
  const [pickupPoint, setPickupPoint] = useState<MapPoint | null>(null)
  const [dropoffPoint, setDropoffPoint] = useState<MapPoint | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [scanOpen, setScanOpen] = useState(false)
  const [scanNote, setScanNote] = useState<string | null>(null)

  function applyScan(text: string) {
    const id = parseTruckQr(text)
    if (!id) {
      setScanNote('QR นี้ไม่ใช่รหัสรถของ Ktrax')
      return
    }
    const truck = db.trucks.find((item) => item.id === id)
    if (!truck) {
      setScanNote('ไม่พบรถนี้ในเครื่อง เพิ่มรถก่อน แล้วพิมพ์ QR จากเครื่องนี้')
      return
    }
    setTruckId(truck.id)
    setScanNote(`เลือกรถ ${truck.plate} · ${truck.name}`)
  }

  async function onQrFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setScanNote('กำลังอ่านรูป QR…')
    try {
      applyScan(await scanQrFromFile(file))
    } catch {
      setScanNote('อ่าน QR จากรูปไม่สำเร็จ ลองรูปที่ชัดกว่า หรือเลือกรถจากรายการ')
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    const nextErrors: string[] = []
    if (!db.trucks.some((truck) => truck.id === truckId)) nextErrors.push('เลือกรถก่อน')
    const pickupValue = pickup.trim()
    const dropoffValue = dropoff.trim()
    if (!pickupValue) nextErrors.push('ใส่จุดรับรถ')
    if (!dropoffValue) nextErrors.push('ใส่จุดส่งรถ')
    if (pickupValue.length > 800 || dropoffValue.length > 800) nextErrors.push('จุดรับหรือจุดส่งยาวเกินไป')
    const odometer = startOdo.trim() ? Number(startOdo.replace(/,/g, '')) : null
    if (startOdo.trim() && (odometer === null || !Number.isFinite(odometer) || odometer < 0)) {
      nextErrors.push('เลขไมล์ตอนเริ่มต้องเป็นตัวเลข')
    }
    if (customerName.trim().length > 80) nextErrors.push('ชื่อลูกค้ายาวเกินไป')
    const priceValue = parsePrice(price)
    if (priceValue === null) nextErrors.push('ใส่ราคาเป็นตัวเลข เช่น 1500')
    if (nextErrors.length || priceValue === null) {
      setErrors(nextErrors)
      return
    }
    setBusy(true)
    setErrors([])
    let startGeo: GeoPoint | null = null
    let warning: string | null = null
    try {
      startGeo = await capturePosition()
    } catch (error) {
      warning = geoErrorMessage(error)
    }
    const job = addJob({
      truckId,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      pickup: pickupValue,
      dropoff: dropoffValue,
      price: priceValue,
      startGeo,
      startOdometer: odometer,
      pickupPoint,
      dropoffPoint,
      pickupShare,
      dropoffShare,
    })
    setBusy(false)
    if (!job) {
      setErrors(['บันทึกงานไม่สำเร็จ'])
      return
    }
    setFlash(warning)
    onCreated(job.id)
  }

  return (
    <section>
      <div className="page-head">
        <h2>เริ่มงาน</h2>
        <p className="hint">เลือกรถจากรายการ หรือสแกน QR ที่แปะไว้บนรถ</p>
      </div>
      <form className="stack" onSubmit={(event) => void submit(event)}>
        <div className="actions">
          <button type="button" className="btn-secondary" onClick={() => setScanOpen(true)}>
            สแกน QR บนรถ
          </button>
          <label className="btn-secondary file-btn">
            อัปโหลดรูป QR
            <input data-testid="qr-file" className="file-input" type="file" accept="image/*" onChange={(event) => void onQrFile(event)} />
          </label>
        </div>
        {scanNote && (
          <p className={scanNote.startsWith('เลือก') ? 'alert alert-ok' : 'alert alert-warn'} role="status">
            {scanNote}
          </p>
        )}
        {db.trucks.length === 0 ? (
          <div className="empty">
            <p className="empty-title">ยังไม่มีรถในเครื่อง</p>
            <p className="hint">เพิ่มทะเบียนก่อน แล้วพิมพ์ QR ไปแปะที่รถ</p>
            <button type="button" className="btn-primary" onClick={onManageTrucks}>
              ไปเพิ่มรถ
            </button>
          </div>
        ) : (
          <fieldset className="truck-pick">
            <legend>เลือกรถ</legend>
            {db.trucks.map((truck) => (
              <label key={truck.id} className="pick">
                <input
                  type="radio"
                  name="truck"
                  value={truck.id}
                  checked={truckId === truck.id}
                  onChange={() => setTruckId(truck.id)}
                />
                <span className="plate">{truck.plate}</span>
                <span>{truck.name}</span>
              </label>
            ))}
          </fieldset>
        )}
        <label className="field">
          ชื่อลูกค้า (ไม่บังคับ)
          <input value={customerName} onChange={(event) => setCustomerName(event.target.value)} autoComplete="name" />
        </label>
        <label className="field">
          เบอร์ลูกค้า (ไม่บังคับ)
          <input
            value={customerPhone}
            onChange={(event) => setCustomerPhone(event.target.value)}
            inputMode="tel"
            autoComplete="tel"
          />
        </label>
        <label className="field">
          จุดรับรถ
          <textarea value={pickup} onChange={(event) => setPickup(event.target.value)} rows={2} />
        </label>
        <PlaceShare
          title="จุดรับ"
          share={pickupShare}
          point={pickupPoint}
          onShare={(text, point, label) => {
            setPickupShare(text)
            setPickupPoint(point)
            if (label && (pickup.trim() === '' || pickup.trim().startsWith('http'))) setPickup(label)
          }}
        />
        <label className="field">
          จุดส่งรถ
          <textarea value={dropoff} onChange={(event) => setDropoff(event.target.value)} rows={2} />
        </label>
        <PlaceShare
          title="จุดส่ง"
          share={dropoffShare}
          point={dropoffPoint}
          onShare={(text, point, label) => {
            setDropoffShare(text)
            setDropoffPoint(point)
            if (label && (dropoff.trim() === '' || dropoff.trim().startsWith('http'))) setDropoff(label)
          }}
        />
        {pickupPoint && dropoffPoint && (
          <a
            className="btn-secondary"
            href={mapsRouteUrl(`${pickupPoint.lat},${pickupPoint.lng}`, `${dropoffPoint.lat},${dropoffPoint.lng}`)}
            target="_blank"
            rel="noopener noreferrer"
          >
            เปิดเส้นทางจุดรับ → จุดส่งตามพิกัด
          </a>
        )}
        <label className="field">
          เลขไมล์ตอนเริ่ม (ไม่บังคับ)
          <input value={startOdo} onChange={(event) => setStartOdo(event.target.value)} inputMode="decimal" placeholder="เช่น 120000" />
        </label>
        <label className="field">
          ราคาที่ตกลง (บาท)
          <input
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            inputMode="decimal"
            placeholder="เช่น 1500"
          />
        </label>
        {errors.length > 0 && (
          <div className="alert" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        )}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'กำลังจับพิกัด…' : 'เริ่มงาน'}
        </button>
        <p className="hint">กดเริ่มงานแล้วแอปจะบันทึกพิกัด GPS และเวลาของจุดที่กด</p>
      </form>
      {scanOpen && <Scanner onClose={() => setScanOpen(false)} onScan={(text) => { setScanOpen(false); applyScan(text) }} />}
    </section>
  )
}
