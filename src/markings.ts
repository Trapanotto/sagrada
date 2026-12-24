import * as T from 'three'
import type { Fabric } from './fabric'
import type { Palette } from './atelier'

/** Six millimetres of thermoplastic over the asphalt at -0.13. */
const surface = -0.121
const material = new T.MeshStandardMaterial({ name: 'streetdetail', vertexColors: true, roughness: 0.84 })
const bands = { white: 2, yellow: 3, blue: 4 }
export type Paint = keyof typeof bands

/** Painted lines on the streets around the basilica. They share the worn finish of the far streets. */
export class Markings {
  private xyz: number[] = []
  private uv: number[] = []
  private faces: number[] = []
  /** A stripe with its middle at x, z, `w` wide along x and `d` along z. */
  stripe(x: number, z: number, w: number, d: number, paint: Paint = 'white') {
    const k = this.xyz.length / 3,
      band = 2 * bands[paint]
    for (const [u, v] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      this.xyz.push(x + (u * w) / 2, surface, z + (v * d) / 2)
      this.uv.push(band + 0.5 + 0.5 * u, 0.5 + 0.5 * v)
    }
    this.faces.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  lay(f: Fabric, m: Palette, name: string) {
    material.normalMap = m.street.normalMap ?? null
    material.normalScale.setScalar(0.23)
    material.userData.scale = 1.67
    const g = new T.BufferGeometry()
    g.name = 'Straße / ' + name
    g.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.xyz.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.xyz.map(() => 1), 3))
    g.setIndex(this.faces)
    f.add(material, g, [0, 0, 0])
  }
}
