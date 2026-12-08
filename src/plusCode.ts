const ALPHABET = '23456789CFGHJMPQRVWX'
const SEPARATOR = '+'
const PAIR_LENGTH = 10
const GRID_ROWS = 5
const GRID_COLUMNS = 4

export function decodePlusCode(raw: string): { lat: number; lng: number } | null {
  const cleaned = raw.toUpperCase().replace(/\s+/g, '')
  const separator = cleaned.indexOf(SEPARATOR)
  if (separator !== 8) return null
  const digits = (cleaned.slice(0, separator) + cleaned.slice(separator + 1)).replace(/0+$/g, '')
  if (digits.length < 2 || digits.length % 2 !== 0 && digits.length <= PAIR_LENGTH) return null
  for (const char of digits) {
    if (!ALPHABET.includes(char)) return null
  }
  let latitude = -90
  let longitude = -180
  let latPlace = 20
  let lngPlace = 20
  const pairLimit = Math.min(digits.length, PAIR_LENGTH)
  for (let index = 0; index < pairLimit; index += 2) {
    latitude += ALPHABET.indexOf(digits.charAt(index)) * latPlace
    longitude += ALPHABET.indexOf(digits.charAt(index + 1)) * lngPlace
    latPlace /= ALPHABET.length
    lngPlace /= ALPHABET.length
  }
  for (let index = PAIR_LENGTH; index < digits.length; index += 1) {
    latPlace /= GRID_ROWS
    lngPlace /= GRID_COLUMNS
    const value = ALPHABET.indexOf(digits.charAt(index))
    latitude += Math.floor(value / GRID_COLUMNS) * latPlace
    longitude += (value % GRID_COLUMNS) * lngPlace
  }
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null
  return { lat: latitude + latPlace / 2, lng: longitude + lngPlace / 2 }
}

export function findPlusCode(text: string): { code: string; full: boolean } | null {
  const match = text.toUpperCase().match(/\b([23456789CFGHJMPQRVWX]{2,12}\+[23456789CFGHJMPQRVWX0]{2,})\b/)
  if (!match) return null
  const code = match[1]
  return { code, full: code.indexOf('+') === 8 }
}
