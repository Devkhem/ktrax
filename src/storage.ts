import { coerceDatabase } from './backup.ts'
import { DEFAULT_SETTINGS, LEGACY_STORAGE_KEY, STORAGE_KEY } from './defaults.ts'
import type { Database } from './types.ts'

export function emptyDb(): Database {
  return { version: 1, settings: { ...DEFAULT_SETTINGS }, trucks: [], jobs: [], fuels: [] }
}

export function loadDb(): Database {
  try {
    let raw = localStorage.getItem(STORAGE_KEY)
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY)
    if (!raw && legacy) {
      raw = legacy
      try {
        localStorage.setItem(STORAGE_KEY, legacy)
        localStorage.removeItem(LEGACY_STORAGE_KEY)
      } catch {
        // Keep the old key if the renamed copy cannot be written.
      }
    }
    if (!raw) return emptyDb()
    const parsed = coerceDatabase(JSON.parse(raw) as unknown)
    if (!parsed) {
      localStorage.setItem(`${STORAGE_KEY}.corrupt`, raw)
      return emptyDb()
    }
    return parsed
  } catch {
    return emptyDb()
  }
}

export function saveDb(db: Database): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
    return true
  } catch {
    return false
  }
}
