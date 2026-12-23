import type { BufferGeometry } from 'three'

export type Piece = BufferGeometry | Record<string, BufferGeometry>
const finished = new Map<string, Piece>()

/** Take a sculpture from the workshop, or carve it here if none was ordered. */
export function piece<P extends Piece>(name: string, carve: () => P): P {
  const made = finished.get(name) as P | undefined
  finished.delete(name)
  return made ?? carve()
}
export const deliver = (name: string, made: Piece) => finished.set(name, made)
