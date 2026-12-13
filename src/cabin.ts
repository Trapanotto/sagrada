import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { liftX, liftZ, towerHeight } from './ascent'

// Cabin, landing doors and gates have independent travel. Two instances
// per part share the same local mesh at the east and west transepts.
export function elevators() {
  const material = new T.MeshStandardMaterial({ name: 'cabin', vertexColors: true })
  const parts: T.InstancedMesh[] = []
  const pieces: T.BufferGeometry[] = []
  const finish = (g: T.BufferGeometry, hex: number, kind: number) => {
    const color = new T.Color(hex)
    const tint: number[] = [],
      code: number[] = []
    for (let i = 0; i < g.attributes.position.count; i++) {
      tint.push(color.r, color.g, color.b)
      code.push(kind, 0)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(code, 2))
    pieces.push(g)
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, hex: number, kind = 0) {
    finish(new T.BoxGeometry(w, h, d).translate(x, y, z), hex, kind)
  }
  const matrix = new T.Matrix4()
  function assemble(name: string) {
    const g = mergeGeometries(pieces)
    g.name = name
    pieces.length = 0
    const mesh = new T.InstancedMesh(g, material, 2)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    parts.push(mesh)
    return (side: number, y: number, z: number, offset = 0) => {
      mesh.setMatrixAt(side > 0 ? 1 : 0, matrix.makeTranslation(side * liftX + offset, y, liftZ + z))
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
  const bronze = 0xb8935a,
    dark = 0x322921,
    warm = 0xe7cc94
  box(0, -0.038, 0, 2.197, 0.102, 2.19, 0x72685b, 1)
  box(0, 2.648, 0, 2.18, 0.163, 2.18, dark)
  box(0, 2.562, 0, 1.681, 0.023, 1.61, 0xffefd1, 2)
  for (let i = -5; i <= 5; i++) box(i * 0.149, 2.539, 0, 0.022, 0.036, 1.67, bronze)
  for (const s of [-1, 1]) {
    box(s * 1.06, 1.306, 0, 0.079, 2.58, 2.157, dark)
    for (let i = -4; i <= 4; i++) {
      const z = 0.22 * i
      box(s * 1.015, 1.285, z, 0.038, 2.37, 0.213, 0x806044, 1)
      box(s * 0.99, 1.285, z + 0.095, 0.017, 2.37, 0.011, bronze)
    }
    for (const y of [0.154, 0.89, 2.341]) box(s * 0.987, y, 0, 0.045, 0.044, 2.023, bronze)
    finish(
      new T.CylinderGeometry(0.025, 0.025, 1.764, 18).rotateX(Math.PI / 2).translate(s * 0.927, 0.91, 0),
      warm,
      0,
    )
    for (const z of [-0.791, 0.791]) box(s * 0.972, 0.91, z, 0.11, 0.045, 0.043, bronze)
    box(s * 0.895, 1.279, -0.965, 0.207, 2.55, 0.132, bronze)
    box(s * 0.868, 1.334, -0.886, 0.133, 0.544, 0.018, dark)
    for (const y of [1.234, 1.35, 1.466])
      finish(
        new T.CylinderGeometry(0.032, 0.032, 0.012, 20).rotateX(Math.PI / 2).translate(s * 0.868, y, -0.869),
        y === 1.466 ? warm : bronze,
        y === 1.466 ? 2 : 0,
      )
  }
  box(0, 1.29, 1.054, 2.03, 2.53, 0.07, dark)
  for (let i = -5; i <= 5; i++) box(i * 0.18, 1.246, 1.006, 0.171, 2.348, 0.042, 0x785235, 1)
  box(0, 2.412, -0.979, 1.59, 0.293, 0.138, dark)
  box(0, 2.359, -0.904, 1.35, 0.037, 0.015, warm, 2)
  const car = assemble('Aufzug / Kabine')
  const doors: { floor: number; s: number; place: ReturnType<typeof assemble> }[] = []
  for (const s of [-1, 1]) {
    // The cabin gate has a narrow sight glass. Passages of the shaft
    // ribs and stone courses remain visible while the gate is shut.
    for (const floor of [0, towerHeight, -1]) {
      const cabin = floor === -1
      const h = cabin ? 2.271 : 2.54
      box(0.062 * s, h / 2, 0, 0.119, h, 0.036, bronze)
      box(0.48 * s, h / 2, 0, 0.605, h, 0.036, 0x796a56)
      for (const [y, height] of [
        [0.373, 0.746],
        [h - 0.185, 0.37],
      ])
        box(0.149 * s, y, 0, 0.062, height, 0.036, bronze)
      box(0.004 * s, h / 2, 0.016, 0.012, h, 0.022, dark)
      box(0.659 * s, h / 2, 0.022, 0.014, h, 0.018, bronze)
      for (const y of [0.18, 0.227, h - 0.169]) box(0.391 * s, y, 0.022, 0.767, 0.01, 0.013, bronze)
      doors.push({ floor, s, place: assemble(cabin ? 'Kabinengitter' : 'Schachttür') })
    }
  }
  function set(side: number, height: number, open: number) {
    car(side, height, 0)
    for (const { floor, s, place } of doors) {
      const moving = floor < 0
      const gap = moving || floor === height ? open : 0
      place(side, moving ? height : floor, moving ? -1.075 : -1.188, s * gap * 0.764)
    }
  }
  set(1, 0, 0)
  set(-1, 0, 0)
  return { parts, set }
}
