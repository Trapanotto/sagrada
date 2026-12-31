import positions from './startPositions.json'

export const rooms = ['plaza', 'nave', 'tower', 'crypt'] as const
export type Room = (typeof rooms)[number]
export type Pose = { x: number; y: number; z: number; yaw: number; pitch: number; hour: number; room: Room }
export const lens = (aspect: number) => Math.max(1 / Math.tan((89 * Math.PI) / 360), Math.min(1.43, aspect * 1.1))
export const mapLink = (east: number, south: number) => '#karte/' + east.toFixed(2) + '/' + south.toFixed(2)
export function station(room: Room, reduced = false): Omit<Pose, 'hour'> {
  switch (room) {
    case 'tower':
      return { room, x: 26.15, y: 61.67, z: -56.36, yaw: -0.54, pitch: -0.22 }
    case 'crypt':
      return { room, x: 0, y: -8.33, z: -92, yaw: Math.PI, pitch: 0.14 }
    case 'nave':
      return { room, x: 22, y: 1.67, z: -60, yaw: Math.PI / 2, pitch: 0.24 }
    default:
      return { room, x: 66, y: 1.67, z: -60, yaw: Math.PI / 2, pitch: reduced ? 0.14 : 0.48 }
  }
}

export const landmarks = positions.route
export function landmark(index: number) {
  const [[x, y, z], [u, v, w]] = landmarks[index]
  const yaw = Math.atan2(x - u, z - w)
  const pitch = Math.atan2(v - y, Math.hypot(x - u, z - w))
  const room: Room = index === 13 ? 'tower' : index < 5 || index >= 12 ? 'nave' : 'plaza'
  return { x, y, z, yaw, pitch, room }
}
