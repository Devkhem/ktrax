import { useEffect, type ReactNode } from 'react'
import { formatPhone, lineHref, telHref } from '../format.ts'
import { useStore } from '../store.tsx'
import type { View } from '../types.ts'
import { IconFacebook, IconLine, IconPhone } from './Icons.tsx'

const TABS: { name: 'home' | 'jobs' | 'new' | 'fuel' | 'trucks' | 'settings'; label: string }[] = [
  { name: 'home', label: 'ภาพรวม' },
  { name: 'jobs', label: 'งาน' },
  { name: 'new', label: 'เริ่ม' },
  { name: 'fuel', label: 'น้ำมัน' },
  { name: 'trucks', label: 'รถ' },
  { name: 'settings', label: 'ตั้งค่า' },
]

type Props = {
  view: View
  onNavigate: (view: View) => void
  children: ReactNode
}

export function Shell({ view, onNavigate, children }: Props) {
  const { db, persistError } = useStore()
  const settings = db.settings
  const active = view.name === 'job' ? 'jobs' : view.name

  useEffect(() => {
    const onFocus = (event: FocusEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && target.matches('input, textarea, select')) {
        document.body.classList.add('keyboard')
      }
    }
    const onBlur = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (next instanceof HTMLElement && next.matches('input, textarea, select')) return
      document.body.classList.remove('keyboard')
    }
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', onBlur)
    return () => {
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', onBlur)
      document.body.classList.remove('keyboard')
    }
  }, [])

  return (
    <div className="shell">
      <a className="skip" href="#content">
        ข้ามไปเนื้อหา
      </a>
      <div className="chrome">
        <header className="top">
          <div className="top-copy">
            <p className="kicker">Ktrax · {settings.area || 'รถสไลด์'}</p>
            <h1>{settings.businessName}</h1>
          </div>
          <div className="hazard" aria-hidden="true" />
        </header>
        <nav className="tabs" aria-label="เมนูหลัก">
          {TABS.map((tab) => (
            <button
              key={tab.name}
              type="button"
              className={active === tab.name ? 'tab on' : 'tab'}
              aria-current={active === tab.name ? 'page' : undefined}
              onClick={() => onNavigate(tab.name === 'new' ? { name: 'new' } : { name: tab.name })}
            >
              {tab.label}
            </button>
          ))}
        </nav>
      </div>
      <main id="content" className="content">
        {persistError && (
          <p className="alert" role="alert">
            {persistError}
          </p>
        )}
        {children}
      </main>
      <footer className="quick-bar" aria-label="ติดต่อด่วน">
        <a className="qa qa-call" href={telHref(settings.phone)}>
          <IconPhone />
          <span>โทรด่วน 24 ชม.</span>
          <small>{formatPhone(settings.phone)}</small>
        </a>
        <a className="qa qa-line" href={lineHref(settings.lineId)} target="_blank" rel="noopener noreferrer">
          <IconLine />
          <span>LINE</span>
          <small>{settings.lineId.replace(/^~/, '')}</small>
        </a>
        <a className="qa qa-fb" href={settings.facebookUrl} target="_blank" rel="noopener noreferrer">
          <IconFacebook />
          <span>Facebook</span>
          <small>เพจ</small>
        </a>
      </footer>
    </div>
  )
}
