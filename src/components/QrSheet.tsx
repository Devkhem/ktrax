import { useEffect, useState } from 'react'
import { toDataURL } from 'qrcode'
import { truckQrPayload } from '../qr.ts'
import type { Truck } from '../types.ts'

type Props = {
  truck: Truck
  businessName: string
  onClose: () => void
}

export function QrSheet({ truck, businessName, onClose }: Props) {
  const payload = truckQrPayload(truck.id)
  const [src, setSrc] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    document.body.classList.add('modal-open')
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.classList.remove('modal-open')
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  useEffect(() => {
    let cancelled = false
    toDataURL(payload, {
      width: 640,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#1b140e', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setSrc(url)
      })
      .catch(() => {
        if (!cancelled) setError('สร้าง QR ไม่สำเร็จ')
      })
    return () => {
      cancelled = true
    }
  }, [payload])

  return (
    <div className="backdrop no-print-backdrop">
      <div className="sheet qr-print" role="dialog" aria-modal="true" aria-labelledby="qr-title">
        <p className="kicker">Ktrax</p>
        <h2 id="qr-title">QR ติดรถ</h2>
        <p className="print-business">{businessName}</p>
        {src ? (
          <img className="qr-image" src={src} width={280} height={280} alt={`QR รถทะเบียน ${truck.plate}`} />
        ) : (
          <p className="hint">กำลังสร้าง QR…</p>
        )}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <p className="plate plate-lg">{truck.plate}</p>
        <p className="truck-title">{truck.name}</p>
        <p className="hint">สแกนในแอป Ktrax ตอนเริ่มงาน แอปจะเลือกรถคันนี้ให้</p>
        <p className="payload" data-testid="qr-payload">
          {payload}
        </p>
        <p className="hint">QR ผูกกับรหัสรถในเครื่องนี้ ถ้ามีหลายเครื่อง ให้นำเข้าไฟล์ JSON ชุดเดียวกัน</p>
        <div className="actions no-print">
          <button type="button" className="btn-primary" onClick={() => window.print()}>
            พิมพ์หรือบันทึก PDF
          </button>
          <button type="button" className="btn-secondary" onClick={onClose}>
            ปิด
          </button>
        </div>
      </div>
    </div>
  )
}
