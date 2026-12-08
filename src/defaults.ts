import type { Settings } from './types.ts'

export const STORAGE_KEY = 'ktrax.db.v1'
export const LEGACY_STORAGE_KEY = 'ktrack.db.v1'

export const DEFAULT_SETTINGS: Settings = {
  businessName: 'ขวัญใจ สไลด์ออน Power by KTH',
  area: 'รังสิต',
  phone: '0828936696',
  lineId: 'KHEM',
  facebookUrl: 'https://www.facebook.com/profile.php?id=61595262760907',
  defaultKmPerLitre: null,
  dieselBahtPerLitre: null,
}
