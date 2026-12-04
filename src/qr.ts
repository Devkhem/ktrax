export function truckQrPayload(id: string): string {
  return `ktrax:truck:${id}`
}

export function parseTruckQr(text: string): string | null {
  const match = /^(?:ktrax|ktrack):truck:([A-Za-z0-9_-]{1,80})$/.exec(text.trim())
  return match ? match[1] : null
}
