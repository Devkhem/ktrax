import { useEffect, useRef, useState } from 'react'

type Props = {
  onScan: (text: string) => void
  onClose: () => void
}

export function Scanner({ onScan, onClose }: Props) {
  const [error, setError] = useState<string | null>(null)
  const onScanRef = useRef(onScan)
  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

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
    let scanner: { stop: () => Promise<void> } | null = null
    let cancelled = false

    const start = async () => {
      try {
        const { Html5Qrcode } = await import('html5-qrcode')
        if (cancelled) return
        const instance = new Html5Qrcode('qr-camera', { verbose: false })
        scanner = instance
        await instance.start(
          { facingMode: 'environment' },
          { fps: 8, qrbox: { width: 230, height: 230 } },
          (text) => {
            if (cancelled) return
            cancelled = true
            instance
              .stop()
              .catch(() => undefined)
              .finally(() => onScanRef.current(text))
          },
          () => undefined,
        )
        if (cancelled) await instance.stop().catch(() => undefined)
      } catch {
        if (!cancelled) setError('เปิดกล้องไม่ได้ ปิดหน้านี้แล้วอัปโหลดรูป QR หรือเลือกรถจากรายการ')
      }
    }

    void start()
    return () => {
      cancelled = true
      scanner?.stop().catch(() => undefined)
    }
  }, [])

  return (
    <div className="backdrop" role="dialog" aria-modal="true" aria-labelledby="scan-title">
      <div className="sheet">
        <h2 id="scan-title">สแกน QR รถ</h2>
        <div id="qr-camera" />
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <p className="hint">หันกล้องไปที่ QR ที่แปะไว้บนรถ ถ้ากล้องใช้ไม่ได้ ให้เลือกรถเอง</p>
        <button type="button" className="btn-secondary" onClick={onClose}>
          ปิดกล้อง
        </button>
      </div>
    </div>
  )
}
