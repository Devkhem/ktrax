import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { applyBackup } from './backup.ts'
import { normalizePlate } from './format.ts'
import { uid } from './id.ts'
import { loadDb, saveDb } from './storage.ts'
import { STORAGE_KEY } from './defaults.ts'
import type { BackupFile, Database, FuelFill, Job, NewJobInput, Settings, Truck } from './types.ts'

const PERSIST_ERROR = 'บันทึกลงเครื่องไม่สำเร็จ พื้นที่เก็บข้อมูลอาจเต็ม ให้สำรอง JSON แล้วลบงานเก่า'

export type StoreApi = {
  db: Database
  persistError: string | null
  saveSettings: (settings: Settings) => boolean
  addTruck: (input: { plate: string; name: string }) => { ok: true; truck: Truck } | { ok: false; error: string }
  deleteTruck: (id: string) => { ok: true } | { ok: false; error: string }
  addJob: (input: NewJobInput) => Job | null
  updateJob: (id: string, patch: Partial<Omit<Job, 'id' | 'createdAt'>>) => boolean
  deleteJob: (id: string) => boolean
  addFuel: (input: Omit<FuelFill, 'id' | 'createdAt'>) => { ok: true; fill: FuelFill } | { ok: false; error: string }
  deleteFuel: (id: string) => boolean
  importBackup: (data: BackupFile, mode: 'merge' | 'replace') => boolean
  clearJobsAndTrucks: () => boolean
}

const StoreContext = createContext<StoreApi | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Database>(() => loadDb())
  const [persistError, setPersistError] = useState<string | null>(null)

  const commit = useCallback((next: Database): boolean => {
    if (!saveDb(next)) {
      setPersistError(PERSIST_ERROR)
      return false
    }
    setPersistError(null)
    setDb(next)
    return true
  }, [])

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) setDb(loadDb())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const api = useMemo<StoreApi>(() => {
    return {
      db,
      persistError,
      saveSettings: (settings) => commit({ ...db, settings }),
      addTruck: ({ plate, name }) => {
        const plateTrim = plate.trim()
        const nameTrim = name.trim()
        if (!plateTrim) return { ok: false, error: 'ใส่ทะเบียน' }
        if (!nameTrim) return { ok: false, error: 'ใส่ชื่อรถ' }
        if (plateTrim.length > 24 || nameTrim.length > 40) {
          return { ok: false, error: 'ทะเบียนหรือชื่อยาวเกินไป' }
        }
        const key = normalizePlate(plateTrim)
        if (db.trucks.some((truck) => normalizePlate(truck.plate) === key)) {
          return { ok: false, error: 'มีทะเบียนนี้แล้ว' }
        }
        const truck: Truck = {
          id: uid(),
          plate: plateTrim,
          name: nameTrim,
          createdAt: new Date().toISOString(),
        }
        const ok = commit({ ...db, trucks: [...db.trucks, truck] })
        return ok ? { ok: true, truck } : { ok: false, error: 'บันทึกรถไม่สำเร็จ' }
      },
      deleteTruck: (id) => {
        if (db.jobs.some((job) => job.truckId === id)) {
          return { ok: false, error: 'รถคันนี้มีงานบันทึกไว้ จึงยังลบไม่ได้' }
        }
        if (db.fuels.some((fill) => fill.truckId === id)) {
          return { ok: false, error: 'รถคันนี้มีบิลน้ำมัน จึงยังลบไม่ได้' }
        }
        const ok = commit({ ...db, trucks: db.trucks.filter((truck) => truck.id !== id) })
        return ok ? { ok: true } : { ok: false, error: 'ลบรถไม่สำเร็จ' }
      },
      addJob: (input) => {
        if (!db.trucks.some((truck) => truck.id === input.truckId)) return null
        const now = new Date().toISOString()
        const job: Job = {
          id: uid(),
          truckId: input.truckId,
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          pickup: input.pickup,
          dropoff: input.dropoff,
          price: input.price,
          status: 'received',
          startGeo: input.startGeo,
          endGeo: null,
          startOdometer: input.startOdometer,
          endOdometer: null,
          pickupPoint: input.pickupPoint,
          dropoffPoint: input.dropoffPoint,
          pickupShare: input.pickupShare,
          dropoffShare: input.dropoffShare,
          createdAt: now,
          updatedAt: now,
          deliveredAt: null,
        }
        const ok = commit({ ...db, jobs: [job, ...db.jobs] })
        return ok ? job : null
      },
      updateJob: (id, patch) => {
        if (!db.jobs.some((job) => job.id === id)) return false
        return commit({
          ...db,
          jobs: db.jobs.map((job) =>
            job.id === id ? { ...job, ...patch, updatedAt: new Date().toISOString() } : job,
          ),
        })
      },
      deleteJob: (id) => commit({ ...db, jobs: db.jobs.filter((job) => job.id !== id) }),
      addFuel: (input) => {
        if (!db.trucks.some((truck) => truck.id === input.truckId)) {
          return { ok: false, error: 'เลือกรถก่อน' }
        }
        if (!Number.isFinite(input.baht) || input.baht < 0) return { ok: false, error: 'ใส่จำนวนเงิน' }
        const fill: FuelFill = {
          ...input,
          id: uid(),
          createdAt: new Date().toISOString(),
        }
        const ok = commit({ ...db, fuels: [fill, ...db.fuels] })
        return ok ? { ok: true, fill } : { ok: false, error: 'บันทึกน้ำมันไม่สำเร็จ' }
      },
      deleteFuel: (id) => commit({ ...db, fuels: db.fuels.filter((fill) => fill.id !== id) }),
      importBackup: (data, mode) => commit(applyBackup(db, data, mode)),
      clearJobsAndTrucks: () => commit({ ...db, trucks: [], jobs: [], fuels: [] }),
    }
  }, [commit, db, persistError])

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>
}

export function useStore(): StoreApi {
  const value = useContext(StoreContext)
  if (!value) throw new Error('useStore ต้องอยู่ใน StoreProvider')
  return value
}
