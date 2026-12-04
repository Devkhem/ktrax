const KEY = 'ktrax.flash'
const LEGACY_KEY = 'ktrack.flash'

export function setFlash(message: string | null): void {
  sessionStorage.removeItem(LEGACY_KEY)
  if (!message) sessionStorage.removeItem(KEY)
  else sessionStorage.setItem(KEY, message)
}

export function takeFlash(): string | null {
  const value = sessionStorage.getItem(KEY) ?? sessionStorage.getItem(LEGACY_KEY)
  sessionStorage.removeItem(KEY)
  sessionStorage.removeItem(LEGACY_KEY)
  return value
}
