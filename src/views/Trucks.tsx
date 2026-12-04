import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '../components/Dialog.tsx'
import { QrSheet } from '../components/QrSheet.tsx'
import { useStore } from '../store.tsx'
import type { Truck } from '../types.ts'

type Props = {
  onStartJob: (truckId: string) => void
}

export function Trucks({ onStartJob }: Props) {
  const { db, addTruck, deleteTruck } = useStore()
  const [plate, setPlate] = useState('')
  const [name, setName] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [qrTruck, setQrTruck] = useState<Truck | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Truck | null>(null)

  function submit(event: FormEvent) {
    event.preventDefault()
    const result = addTruck({ plate, name })
    if (!result.ok) {
      setError(result.error)
      setMessage(null)
      return
    }
    setPlate('')
    setName('')
    setError(null)
    setMessage(`เพิ่มรถ ${result.truck.plate} แล้ว`)
  }

  return (
    <section className="stack">
      <div className="page-head">
        <h2>รถในสังกัด</h2>
        <p className="hint">เพิ่มทะเบียน แล้วพิมพ์ QR ไปแปะในรถ เวลาเริ่มงานสแกนได้เลย</p>
      </div>
      <form className="card stack" onSubmit={submit}>
        <label className="field">
          ทะเบียน
          <input
            value={plate}
            onChange={(event) => setPlate(event.target.value)}
            autoCapitalize="characters"
            autoCorrect="off"
            placeholder="เช่น 1กท 8891"
          />
        </label>
        <label className="field">
          ชื่อรถ
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="เช่น สไลด์ใหญ่"
          />
        </label>
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {message && (
          <p className="alert alert-ok" role="status">
            {message}
          </p>
        )}
        <button type="submit" className="btn-primary">
          เพิ่มรถ
        </button>
      </form>
      {db.trucks.length === 0 ? (
        <div className="empty">
          <p className="empty-title">ยังไม่มีรถ</p>
          <p className="hint">ใส่ทะเบียนกับชื่อเรียกในร้าน แล้วกดเพิ่มรถ</p>
        </div>
      ) : (
        <div className="stack">
          {db.trucks.map((truck) => (
            <article key={truck.id} className="card stack">
              <h3 className="plate">{truck.plate}</h3>
              <p>{truck.name}</p>
              <div className="actions">
                <button type="button" className="btn-secondary" aria-label={`พิมพ์ QR ${truck.plate}`} onClick={() => setQrTruck(truck)}>
                  พิมพ์ QR
                </button>
                <button type="button" className="btn-secondary" onClick={() => onStartJob(truck.id)}>
                  เริ่มงานคันนี้
                </button>
                <button type="button" className="btn-ghost" aria-label={`ลบรถ ${truck.plate}`} onClick={() => setPendingDelete(truck)}>
                  ลบ
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {qrTruck && (
        <QrSheet truck={qrTruck} businessName={db.settings.businessName} onClose={() => setQrTruck(null)} />
      )}
      {pendingDelete && (
        <ConfirmDialog
          title={`ลบรถ ${pendingDelete.plate}?`}
          confirmLabel="ลบรถ"
          danger
          onClose={() => setPendingDelete(null)}
          onConfirm={() => {
            const result = deleteTruck(pendingDelete.id)
            setPendingDelete(null)
            if (!result.ok) {
              setError(result.error)
              setMessage(null)
              return
            }
            setError(null)
            setMessage('ลบรถแล้ว')
          }}
        >
          ใช้เมื่อลงทะเบียนผิด และรถคันนี้ยังไม่มีงาน
        </ConfirmDialog>
      )}
    </section>
  )
}
