import { visitPlan } from './visitPlan'

const query = new URLSearchParams(location.search)
export const measuring = query.get('messung') === '1'
export const compactModel = query.get('modell') === '1'
const device = navigator as Navigator & {
  deviceMemory?: number
  connection?: { saveData?: boolean; effectiveType?: string; downlink?: number }
}
const touch = matchMedia('(pointer: coarse)').matches
const cores = device.hardwareConcurrency || 4
const memory = device.deviceMemory ?? (touch ? 4 : 8)
export const constrained = touch || cores <= 8 || memory <= 4
export const plan = visitPlan({
  touch,
  cores,
  memory,
  network: device.connection?.effectiveType,
  downlink: device.connection?.downlink,
})
export const quickStart = window.sagradaWalk

export function saveData() {
  try {
    const saved = localStorage.getItem('save-data')
    if (saved !== null) return saved === '1'
  } catch {}
  return !!device.connection?.saveData
}
