export type JobStatus = 'received' | 'enroute' | 'towing' | 'delivered'

export interface Settings {
  businessName: string
  area: string
  phone: string
  lineId: string
  facebookUrl: string
  defaultKmPerLitre: number | null
  dieselBahtPerLitre: number | null
}

export interface MapPoint {
  lat: number
  lng: number
}

export interface FuelFill {
  id: string
  truckId: string
  filledAt: string
  baht: number
  litres: number | null
  bahtPerLitre: number | null
  odometer: number | null
  createdAt: string
}

export interface Truck {
  id: string
  plate: string
  name: string
  createdAt: string
}

export interface GeoPoint {
  lat: number
  lng: number
  accuracy: number | null
  timestamp: string
}

export interface Job {
  id: string
  truckId: string
  customerName: string
  customerPhone: string
  pickup: string
  dropoff: string
  price: number
  status: JobStatus
  startGeo: GeoPoint | null
  endGeo: GeoPoint | null
  startOdometer: number | null
  endOdometer: number | null
  pickupPoint: MapPoint | null
  dropoffPoint: MapPoint | null
  pickupShare: string
  dropoffShare: string
  createdAt: string
  updatedAt: string
  deliveredAt: string | null
}

export interface NewJobInput {
  truckId: string
  customerName: string
  customerPhone: string
  pickup: string
  dropoff: string
  price: number
  startGeo: GeoPoint | null
  startOdometer: number | null
  pickupPoint: MapPoint | null
  dropoffPoint: MapPoint | null
  pickupShare: string
  dropoffShare: string
}

export interface Database {
  version: 1
  settings: Settings
  trucks: Truck[]
  jobs: Job[]
  fuels: FuelFill[]
}

export interface BackupFile {
  app: 'ktrax'
  version: 1
  exportedAt: string
  settings: Settings
  trucks: Truck[]
  jobs: Job[]
  fuels: FuelFill[]
}

export type View =
  | { name: 'home' }
  | { name: 'jobs' }
  | { name: 'new'; truckId?: string }
  | { name: 'job'; id: string }
  | { name: 'trucks' }
  | { name: 'fuel' }
  | { name: 'settings' }
