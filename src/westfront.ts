import type { BufferGeometry } from 'three'
import type { Palette } from './atelier'
import { type Fabric } from './fabric'
import { piece } from './pieces'
import { quality } from './quality'

const { PI } = Math

/** Middle of each leg on the ground, for one side. */
const feet: [x: number, z: number][] = [[10.85, 11.4], [17.0, 10.8], [22.0, 9.6]]
export const westParts = ['wall', 'porch', 'gallery', 'doors', 'veil', 'low', 'right', 'middle', 'top']

export function westfront(f: Fabric, m: Palette) {
  const materials: Record<string, Palette['ashen']> = {
    solid: m.travertine, sheer: m.travertine, pillars: m.travertine, roof: m.travertine, slate: m.slate, pane: m.nightGlass,
    cornice: m.travertine, bones: m.travertine, apostles: m.travertine, bronze: m.castBronze, print: m.castBronze, relief: m.castBronze, gold: m.wordGold, veil: m.straw,
    stone: m.travertine, dark: m.shade, steel: m.joist as Palette['ashen'],
  }
  for (const name of westParts)
    for (const [key, g] of Object.entries(piece<Record<string, BufferGeometry>>('passion/' + name))) {
      g.userData.sheer = key === 'sheer'
      // Broken letters look worse than coarse leaves, on phones too.
      if (key === 'print') g.userData.detail = 62 * quality.detail
      const add = () => f.add(materials[key], g, [-30, 0, -60], [1, 1, 1], -PI / 2)
      if (name === 'wall' || name === 'porch') add()
      else f.atStage(2010, add)
    }
  const block = (x: number, z: number, w: number, d: number) => f.solid(-30 - z, -60 + x, d, w)
  for (const s of [-1, 1]) {
    for (const [x, z] of feet) block(s * x, z, 2.5, 2.4)
    // Plinths and wall between the doors, and the leaves that stay shut.
    block(s * 7.35, 2.6, 6, 5.7)
    block(s * 17.6, 2.3, 6.9, 5.4)
    block(s * 12.05, 1.2, 4.5, 2.6)
    block(s * 2.72, 1.1, 1.12, 0.3)
    block(s * 2.03, 0.5, 0.12, 1)
  }
  block(20.25, 1.35, 2.2, 4.7)
  block(0, 1.4, 0.94, 1.6)
  block(0, 4.7, 2.5, 2.5)
}
