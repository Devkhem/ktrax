import { useEffect, useState, type ChangeEvent } from 'react'
import { ConfirmDialog } from '../components/Dialog.tsx'
import { parseBackup, toBackup } from '../backup.ts'
import { jobsToCsv } from '../csv.ts'
import { DEFAULT_SETTINGS } from '../defaults.ts'
import { downloadText } from '../download.ts'
import { isHttpUrl } from '../format.ts'
import { useStore } from '../store.tsx'
import { bangkokDateKey } from '../time.ts'
import type { Settings as SettingsData } from '../types.ts'

export function Settings() {
  const { db, saveSettings, importBackup, clearJobsAndTrucks } = useStore()
  const [draft, setDraft] = useState<SettingsData>(db.settings)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [confirmClear, setConfirmClear] = useState(false)
  const [offlineReady, setOfflineReady] = useState(false)
  const [kmPerL, setKmPerL] = useState(db.settings.defaultKmPerLitre?.toString() ?? '')
  const [dieselPrice, setDieselPrice] = useState(db.settings.dieselBahtPerLitre?.toString() ?? '')

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    navigator.serviceWorker.getRegistration().then((registration) => {
      setOfflineReady(Boolean(registration?.active))
    }).catch(() => undefined)
  }, [])

  function update<K extends keyof SettingsData>(key: K, value: SettingsData[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function optionalRate(raw: string): number | null | 'bad' {
    const cleaned = raw.trim().replace(/,/g, '')
    if (!cleaned) return null
    const value = Number(cleaned)
    if (!Number.isFinite(value) || value <= 0) return 'bad'
    return value
  }

  function save() {
    const kmValue = optionalRate(kmPerL)
    const dieselValue = optionalRate(dieselPrice)
    if (kmValue === 'bad') return fail('กม.ต่อลิตรต้องเป็นตัวเลขมากกว่า 0')
    if (dieselValue === 'bad') return fail('ราคาดีเซลต้องเป็นตัวเลขมากกว่า 0')
    const next: SettingsData = {
      businessName: draft.businessName.trim(),
      area: draft.area.trim(),
      phone: draft.phone.trim(),
      lineId: draft.lineId.trim(),
      facebookUrl: draft.facebookUrl.trim(),
      defaultKmPerLitre: kmValue,
      dieselBahtPerLitre: dieselValue,
    }
    if (!next.businessName) return fail('ใส่ชื่อร้าน')
    if (next.phone.replace(/\D/g, '').length < 9) return fail('เบอร์โทรยังไม่ครบ')
    if (!next.lineId) return fail('ใส่ LINE ID')
    if (!isHttpUrl(next.facebookUrl)) return fail('ลิงก์ Facebook ต้องขึ้นต้นด้วย http:// หรือ https://')
    const ok = saveSettings(next)
    if (!ok) return fail('บันทึกการตั้งค่าไม่สำเร็จ')
    setDraft(next)
    setError(null)
    setMessage('บันทึกแล้ว')
  }

  function fail(text: string) {
    setMessage(null)
    setError(text)
  }

  function exportCsv() {
    const stamp = bangkokDateKey(new Date())
    downloadText(`ktrax-jobs-${stamp}.csv`, jobsToCsv(db.jobs, db.trucks, db.fuels, db.settings), 'text/csv;charset=utf-8')
    setError(null)
    setMessage('ส่งออก CSV แล้ว เปิดด้วย Excel ได้ ภาษาไทยจะไม่เพี้ยน')
  }

  function exportJson() {
    const stamp = bangkokDateKey(new Date())
    downloadText(
      `ktrax-backup-${stamp}.json`,
      JSON.stringify(toBackup(db), null, 2),
      'application/json',
    )
    setError(null)
    setMessage('สำรอง JSON แล้ว เก็บไฟล์นี้ไว้ก่อนเปลี่ยนเครื่อง')
  }

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const text = await file.text()
    const parsed = parseBackup(text)
    if (!parsed.ok) return fail(parsed.error)
    const ok = importBackup(parsed.data, mode)
    if (!ok) return fail('นำเข้าไม่สำเร็จ')
    setDraft(parsed.data.settings)
    setKmPerL(parsed.data.settings.defaultKmPerLitre?.toString() ?? '')
    setDieselPrice(parsed.data.settings.dieselBahtPerLitre?.toString() ?? '')
    setError(null)
    setMessage(`นำเข้าแล้ว รถ ${parsed.data.trucks.length} คัน งาน ${parsed.data.jobs.length} งาน`)
  }

  return (
    <section className="stack">
      <div className="page-head">
        <h2>ตั้งค่าร้าน</h2>
        <p className="hint">ชื่อและเบอร์นี้ไปโผล่ที่แถบติดต่อด้านล่าง</p>
      </div>
      <div className="card stack">
        <label className="field">
          ชื่อร้าน
          <input value={draft.businessName} onChange={(event) => update('businessName', event.target.value)} />
        </label>
        <label className="field">
          พื้นที่
          <input value={draft.area} onChange={(event) => update('area', event.target.value)} />
        </label>
        <label className="field">
          เบอร์โทร
          <input value={draft.phone} onChange={(event) => update('phone', event.target.value)} inputMode="tel" />
        </label>
        <label className="field">
          LINE ID
          <input value={draft.lineId} onChange={(event) => update('lineId', event.target.value)} autoCapitalize="none" />
        </label>
        <label className="field">
          ลิงก์ Facebook
          <input value={draft.facebookUrl} onChange={(event) => update('facebookUrl', event.target.value)} inputMode="url" />
        </label>
        <label className="field">
          กม.ต่อลิตรมาตรฐาน (ไม่บังคับ)
          <input value={kmPerL} onChange={(event) => setKmPerL(event.target.value)} inputMode="decimal" placeholder="เช่น 8" />
        </label>
        <label className="field">
          ราคาดีเซล บาทต่อลิตร (ไม่บังคับ)
          <input value={dieselPrice} onChange={(event) => setDieselPrice(event.target.value)} inputMode="decimal" placeholder="เช่น 32" />
        </label>
        <p className="hint">ใช้เมื่อยังไม่มีบิลเติมที่คิดบาท/กม.ได้ ค่าน้ำมันของงานจะถูกระบุว่าเป็นประมาณการ</p>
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
        <button type="button" className="btn-primary" onClick={save}>
          บันทึกการตั้งค่า
        </button>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setDraft({ ...DEFAULT_SETTINGS })
            setKmPerL('')
            setDieselPrice('')
            setMessage(null)
            setError(null)
          }}
        >
          เติมค่าเริ่มต้น
        </button>
      </div>
      <div className="card stack">
        <h3>ข้อมูลในเครื่อง</h3>
        <p className="hint">งานและรถอยู่ในโทรศัพท์เครื่องนี้เท่านั้น ไม่ได้ส่งขึ้นเซิร์ฟเวอร์</p>
        <p className="hint">
          {offlineReady
            ? 'พร้อมใช้งานออฟไลน์บนเครื่องนี้'
            : 'โหมดออฟไลน์จะทำงานหลังจากเปิดจากเว็บที่โฮสต์แล้วอย่างน้อยหนึ่งครั้ง'}
        </p>
        <button type="button" className="btn-secondary" onClick={exportCsv}>
          ส่งออกงานทั้งหมดเป็น CSV
        </button>
        <button type="button" className="btn-secondary" onClick={exportJson}>
          สำรองข้อมูลเป็น JSON
        </button>
        <fieldset className="import-mode">
          <legend>วิธีนำเข้า</legend>
          <label>
            <input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
            รวมกับข้อมูลเดิม
          </label>
          <label>
            <input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
            แทนที่ทั้งหมด
          </label>
        </fieldset>
        <label className="btn-secondary file-btn">
          นำเข้า JSON
          <input data-testid="import-json" className="file-input" type="file" accept="application/json,.json" onChange={(event) => void onImport(event)} />
        </label>
        <button type="button" className="btn-danger" onClick={() => setConfirmClear(true)}>
          ลบงานและรถทั้งหมด
        </button>
      </div>
      <details className="help">
        <summary>ติดตั้งลงหน้าจอโทรศัพท์</summary>
        <ol>
          <li>เปิดหน้านี้ใน Chrome บน Android</li>
          <li>แตะเมนู ⋮ มุมขวาบน</li>
          <li>เลือก ติดตั้งแอป หรือ เพิ่มไปที่หน้าจอหลัก</li>
          <li>เปิดจากไอคอนได้แม้ไม่มีสัญญาณ หลังจากเปิดตอนมีเน็ตอย่างน้อยหนึ่งครั้ง</li>
        </ol>
      </details>
      {confirmClear && (
        <ConfirmDialog
          title="ลบงานและรถทั้งหมด?"
          confirmLabel="ลบทั้งหมด"
          danger
          onClose={() => setConfirmClear(false)}
          onConfirm={() => {
            clearJobsAndTrucks()
            setConfirmClear(false)
            setError(null)
            setMessage('ลบงานและรถแล้ว การตั้งค่าติดต่อยังอยู่')
          }}
        >
          ควรสำรอง JSON ก่อน ข้อมูลที่ลบกู้คืนไม่ได้ถ้าไม่มีไฟล์สำรอง
        </ConfirmDialog>
      )}
    </section>
  )
}
