export type JobStatus = 'received' | 'enroute' | 'towing' | 'delivered'

export interface Settings {
  businessName: string
  area: string
  phone: string
  lineId: string
  facebookUrl: string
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
}

export interface Database {
  version: 1
  settings: Settings
  trucks: Truck[]
  jobs: Job[]
}

export interface BackupFile {
  app: 'ktrax'
  version: 1
  exportedAt: string
  settings: Settings
  trucks: Truck[]
  jobs: Job[]
}

export type View =
  | { name: 'home' }
  | { name: 'jobs' }
  | { name: 'new'; truckId?: string }
  | { name: 'job'; id: string }
  | { name: 'trucks' }
  | { name: 'settings' }
