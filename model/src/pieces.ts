import type { BufferGeometry } from 'three'

export type Piece = BufferGeometry | Record<string, BufferGeometry>
const finished = new Map<string, Piece>()
let fallback: ((name: string) => Piece) | undefined

/** Take a sculpture from the workshop, or carve it via fallback if none was ordered. */
export function piece<P extends Piece>(name: string): P {
  const made = finished.get(name) as P | undefined
  finished.delete(name)
  if (made) return made
  if (fallback) return fallback(name) as P
  throw Error('Sculpture not ready: ' + name)
}
export const deliver = (name: string, made: Piece) => finished.set(name, made)
export const hasPiece = (name: string) => finished.has(name)
export const setPieceFallback = (carve: (name: string) => Piece) => {
  fallback = carve
}
