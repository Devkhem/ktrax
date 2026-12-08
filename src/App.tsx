import { useEffect, useState } from 'react'
import { ErrorBoundary } from './ErrorBoundary.tsx'
import { Shell } from './components/Shell.tsx'
import { StoreProvider } from './store.tsx'
import type { View } from './types.ts'
import { Dashboard } from './views/Dashboard.tsx'
import { JobDetail } from './views/JobDetail.tsx'
import { JobForm } from './views/JobForm.tsx'
import { JobList } from './views/JobList.tsx'
import { Fuel } from './views/Fuel.tsx'
import { Settings } from './views/Settings.tsx'
import { Trucks } from './views/Trucks.tsx'

const VIEW_KEY = 'ktrax.view'
const LEGACY_VIEW_KEY = 'ktrack.view'

function readView(): View {
  try {
    const raw = sessionStorage.getItem(VIEW_KEY) ?? sessionStorage.getItem(LEGACY_VIEW_KEY)
    if (!raw) return { name: 'home' }
    const parsed = JSON.parse(raw) as Partial<View>
    if (parsed.name === 'job' && typeof parsed.id === 'string' && parsed.id) return { name: 'job', id: parsed.id }
    if (parsed.name === 'new') {
      return { name: 'new', truckId: typeof parsed.truckId === 'string' ? parsed.truckId : undefined }
    }
    if (
      parsed.name === 'home' ||
      parsed.name === 'jobs' ||
      parsed.name === 'trucks' ||
      parsed.name === 'fuel' ||
      parsed.name === 'settings'
    ) {
      return { name: parsed.name }
    }
  } catch {
    // Ignore a broken session value and open the dashboard.
  }
  return { name: 'home' }
}

function viewKey(view: View): string {
  if (view.name === 'job') return `job:${view.id}`
  if (view.name === 'new') return `new:${view.truckId ?? ''}`
  return view.name
}

export function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <Workspace />
      </StoreProvider>
    </ErrorBoundary>
  )
}

function Workspace() {
  const [view, setView] = useState<View>(() => readView())

  useEffect(() => {
    sessionStorage.setItem(VIEW_KEY, JSON.stringify(view))
    sessionStorage.removeItem(LEGACY_VIEW_KEY)
    document.querySelector('.content')?.scrollTo(0, 0)
  }, [view])

  return (
    <Shell view={view} onNavigate={setView}>
      {view.name === 'home' && <Dashboard onNew={() => setView({ name: 'new' })} onOpenJob={(id) => setView({ name: 'job', id })} />}
      {view.name === 'jobs' && <JobList onOpen={(id) => setView({ name: 'job', id })} />}
      {view.name === 'new' && (
        <JobForm
          key={viewKey(view)}
          initialTruckId={view.truckId}
          onCreated={(id) => setView({ name: 'job', id })}
          onManageTrucks={() => setView({ name: 'trucks' })}
        />
      )}
      {view.name === 'job' && <JobDetail key={view.id} id={view.id} onBack={() => setView({ name: 'jobs' })} />}
      {view.name === 'trucks' && <Trucks onStartJob={(truckId) => setView({ name: 'new', truckId })} />}
      {view.name === 'fuel' && <Fuel />}
      {view.name === 'settings' && <Settings />}
    </Shell>
  )
}
