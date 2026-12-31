// Runs in the browser at bake time, after the same Fabric construction as the live visit.
export async function extract() {
  const { items, palette, fabric } = window.world
  const { lowerWorld } = await import('/src/underground.ts')
  const { route } = await import('/src/stations.ts')
  const lower = lowerWorld().parts()
  const names = new Map(Object.entries(palette).map(([k, v]) => [v, k]))
  const colors = {
    blocks: 0xd3b084,
    ivory: 0xffe7c1,
    stone: 0xd1ad8a,
    paving: 0xebd5b8,
    pavers: 0xcbae8d,
    neighbourhood: 0xd6af91,
    leaf: 0x709147,
    bark: 0x755235,
    carved: 0xc59a68,
    crust: 0xa67c4f,
    west: 0xff7244,
    east: 0x339ac8,
    crag: 0xbc855a,
    vault: 0xffefd5,
    travertine: 0xdabb8d,
    dressed: 0xfaddb1,
    familia: 0xe1b487,
    ceramic: 0x97bd86,
    doorBronze: 0x40614b,
    bone: 0xf6d9b1,
    brass: 0xc58942,
    oak: 0x936036,
    iron: 0x443527,
    lamp: 0xffed93,
    verdigris: 0x458673,
  }
  const matrix = items[0].matrix.clone(),
    box =
      items[0].geometry.boundingBox?.clone() ??
      (items[0].geometry.computeBoundingBox(), items[0].geometry.boundingBox.clone())
  const groups = {}
  for (const [list, below] of [
    [items, false],
    [lower, true],
  ]) {
    for (const mesh of list) {
      if (!mesh.isInstancedMesh) continue
      const g = mesh.geometry,
        material = mesh.material
      const name = names.get(material) || material.name
      if (g.name.startsWith('Kran /') || (material.transparent && !['east', 'west'].includes(name))) continue
      if (!g.boundingBox) g.computeBoundingBox()
      const position = g.attributes.position
      const data = mesh.instanceMatrix.array
      const tint = material.color?.getHex() ?? 0xffffff
      const color = colors[name] ?? (tint === 0xffffff ? 0xddbd99 : tint)
      for (let i = 0; i < mesh.count; i++) {
        matrix.fromArray(data, 16 * i)
        box.copy(g.boundingBox).applyMatrix4(matrix)
        const { min: a, max: b } = box
        if (
          a.x > 212 ||
          b.x < -154 ||
          a.z > 81 ||
          b.z < -177 ||
          b.y < -21 ||
          a.y > 180 ||
          Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(a.z), Math.abs(b.z)) >= 327
        )
          continue

        const x = (a.x + b.x) / 2,
          y = (a.y + b.y) / 2,
          z = (a.z + b.z) / 2
        const [thin, width, length] = [b.x - a.x, b.y - a.y, b.z - a.z].sort((a, b) => a - b)
        const size = Math.sqrt(width * length)
        if (size < 0.13 || length > 450) continue
        const outside = Math.abs(x) > 38 || z > 4 || z < -98
        const tower = Math.abs(x) > 22 && Math.abs(x) < 31 && Math.abs(z + 60) < 12 && y < 70
        const nave = !outside && x < 29 && y < 44
        const sector = below
          ? a.x > 28 || b.x < -28 || a.z > -54 || b.z < -104 || b.y < -11
            ? 'below'
            : 'crypt'
          : tower && size < 4
            ? 'tower'
            : nave
              ? 'nave'
              : 'plaza'
        let layer
        if (sector === 'plaza') {
          if (outside && size < 1.1) continue
          if (size >= (outside ? 14 : 6) && name !== 'leaf' && name !== 'bark') layer = 'plaza'
          else if (size >= 1.8 || name.startsWith('portal-')) layer = 'facade'
          else layer = 'ornament'
        } else if (sector === 'nave') layer = size >= 2.4 || name.startsWith('shaft') ? 'nave' : 'interior'
        else layer = sector
        if (
          !below &&
          ['blocks', 'paving', 'east', 'west', 'pavers'].includes(name) &&
          size > 5 &&
          (g.index?.count ?? position.count) <= 400
        )
          layer = 'plaza'
        if (!below && (name === 'leaf' || name === 'bark')) {
          if (x < -35 || x > 100 || z < -103 || z > 20) continue
          layer = 'gardens'
        }
        if (layer === 'below' && size < 0.5) continue
        if (layer === 'ornament' && (size < 0.6 || y > 80 || outside)) continue
        if (layer === 'interior' && size < 0.48) continue
        if (layer === 'crypt' && size < 0.38) continue
        const group = (groups[layer] ??= [])
        group.push({
          position,
          index: g.index?.array,
          m: matrix.elements.slice(),
          size,
          thin,
          width,
          length,
          color,
          name,
          x,
          y,
          z,
        })
      }
    }
  }
  const obstacles = [...fabric.bounds.nearby(12, -51, 78)]
    .filter((o) => o.era !== 'complete' && o.box[1] >= -32 && o.box[0] <= 80 && o.box[2] <= 3 && o.box[3] >= -99)
    .map((o) => [o.box, o.planes])
  window.groups = groups
  const periphery = [...fabric.bounds.nearby(0, -50, 160)]
    .filter((o) => o.era !== 'complete' && !(o.box[1] >= -32 && o.box[0] <= 80 && o.box[2] <= 3 && o.box[3] >= -99))
    .map((o) => [o.box, o.planes])
  return {
    obstacles,
    periphery,
    route,
    stats: Object.entries(groups).map(([k, v]) => [
      k,
      v.length,
      v.reduce((n, i) => n + (i.index?.length ?? i.position.count) / 3, 0),
    ]),
  }
}

export function pack([key, step]) {
  const group = window.groups[key].sort(
      (a, b) => Math.floor(a.z / 12) - Math.floor(b.z / 12) || Math.floor(a.x / 12) - Math.floor(b.x / 12) || a.y - b.y,
    ),
    vertices = [],
    indices = [],
    ids = new Map(),
    cost = {}
  const seen = new Set()
  for (const { position: p, index, m, size, color, name, length, width } of group) {
    const len = index?.length ?? p.count
    // Preserve corners of box profiles and thin panes. Cluster the dense sculpted meshes.
    const cell = len <= 72 ? 0.01 : Math.min(width * 0.36, Math.max(step, length * (key === 'plaza' ? 0.065 : 0.028)))
    const map = new Map(),
      remap = new Int32Array(p.count)
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i),
        v = p.getY(i),
        w = p.getZ(i)
      const x = m[0] * u + m[4] * v + m[8] * w + m[12],
        y = m[1] * u + m[5] * v + m[9] * w + m[13],
        z = m[2] * u + m[6] * v + m[10] * w + m[14]
      const id = Math.round(x / cell) + 65536 * (Math.round(y / cell) + 65536 * Math.round(z / cell))
      let slot = map.get(id)
      if (slot === undefined) {
        const q = [Math.round(x * 100), Math.round(y * 100), Math.round(z * 100), color]
        const identity = q.join()
        slot = ids.get(identity)
        if (slot === undefined) {
          slot = vertices.length
          vertices.push(q)
          ids.set(identity, slot)
        }
        map.set(id, slot)
      }
      remap[i] = slot
    }
    for (let j = 0; j < len; j += 3) {
      const a = remap[index ? index[j] : j],
        b = remap[index ? index[j + 1] : j + 1],
        c = remap[index ? index[j + 2] : j + 2]
      if (a === b || a === c || b === c) continue
      const id = [a, b, c].sort((a, b) => a - b).join()
      if (seen.has(id)) continue
      seen.add(id)
      indices.push(a, b, c)
      cost[name] = (cost[name] ?? 0) + 1
    }
  }
  const buf = new ArrayBuffer(4 + vertices.length * 10 + indices.length * 4)
  const view = new DataView(buf)
  view.setUint32(0, vertices.length, true)
  vertices.forEach(([x, y, z, c], i) => {
    const pos = 4 + i * 10
    view.setInt16(pos, x, true)
    view.setInt16(pos + 2, y, true)
    view.setInt16(pos + 4, z, true)
    view.setUint32(pos + 6, c, false)
  })
  indices.forEach((v, i) => view.setUint32(4 + vertices.length * 10 + i * 4, v, true))
  window.bytes = new Uint8Array(buf)
  return [
    vertices.length,
    indices.length / 3,
    buf.byteLength,
    Object.entries(cost)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7),
  ]
}
