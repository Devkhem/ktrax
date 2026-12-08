import { useState } from 'react'
import { formatMapPoint, parseMapsPaste } from '../mapsPaste.ts'
import { mapsDestinationUrl } from '../links.ts'
import type { MapPoint } from '../types.ts'

type Props = {
  title: string
  share: string
  point: MapPoint | null
  onShare: (share: string, point: MapPoint | null, suggestedLabel: string | null) => void
}

export function PlaceShare({ title, share, point, onShare }: Props) {
  const [clipboardNote, setClipboardNote] = useState<string | null>(null)
  const parsed = share.trim() ? parseMapsPaste(share) : { kind: 'empty' as const }

  function apply(text: string) {
    const result = parseMapsPaste(text)
    if (result.kind === 'coords') {
      onShare(text, { lat: result.lat, lng: result.lng }, formatMapPoint(result))
      return
    }
    onShare(text, null, result.kind === 'short-link' || result.kind === 'unparsed-link' ? result.url : null)
  }

  async function pasteClipboard() {
    if (!navigator.clipboard?.readText) {
      setClipboardNote('เบราว์เซอร์นี้วางจากคลิปบอร์ดไม่ได้ ให้วางในช่องเอง')
      return
    }
    try {
      setClipboardNote(null)
      apply(await navigator.clipboard.readText())
    } catch {
      setClipboardNote('อ่านคลิปบอร์ดไม่ได้ อนุญาตการวาง หรือวางในช่องเอง')
    }
  }

  const openHref =
    point != null
      ? mapsDestinationUrl(`${point.lat},${point.lng}`)
      : parsed.kind === 'short-link' || parsed.kind === 'unparsed-link'
        ? parsed.url
        : null

  return (
    <div className="stack place-share">
      <label className="field">
        วางลิงก์หรือพิกัด{title}
        <textarea
          rows={2}
          value={share}
          placeholder="ลิงก์ Google Maps, พิกัด lat, lng หรือข้อความจาก LINE"
          onChange={(event) => apply(event.target.value)}
        />
      </label>
      <button type="button" className="btn-secondary" onClick={() => void pasteClipboard()}>
        วางจากคลิปบอร์ด ({title})
      </button>
      {clipboardNote && <p className="hint">{clipboardNote}</p>}
      {point && (
        <p className="alert alert-ok" role="status">
          พิกัด {formatMapPoint(point)}
        </p>
      )}
      {!point && parsed.kind === 'short-link' && (
        <p className="alert alert-warn" role="status">
          ยังไม่มีพิกัด ลิงก์สั้นเปิดใน Google Maps ได้ แต่แอปอ่านตำแหน่งจากลิงก์นี้ไม่ได้
        </p>
      )}
      {!point && parsed.kind === 'unparsed-link' && (
        <p className="alert alert-warn" role="status">
          ยังไม่มีพิกัด ในลิงก์นี้ไม่มีตัวเลขตำแหน่ง
        </p>
      )}
      {!point && parsed.kind === 'short-plus' && (
        <p className="alert alert-warn" role="status">
          ยังไม่มีพิกัด Plus Code สั้นต้องมีพื้นที่อ้างอิง ใช้รหัสเต็มหรือวางพิกัด lat, lng
        </p>
      )}
      {openHref && (
        <a className="btn-secondary" href={openHref} target="_blank" rel="noopener noreferrer">
          นำทาง{title}
        </a>
      )}
    </div>
  )
}
