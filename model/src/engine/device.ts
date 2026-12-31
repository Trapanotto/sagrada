import { DynamicDrawUsage, DataTexture, Matrix4, Sphere, type Frustum } from 'three'
import type { BufferAttribute, BufferGeometry, InstancedMesh, Texture, Vector3 } from 'three'
import { helpers, levelsOf, settledShape, type Level } from './levels'
import { distantGeometry } from '../fabric'
import { quality } from '../quality'
import { SRGBColorSpace, MirroredRepeatWrapping, RepeatWrapping, HalfFloatType, RedFormat } from 'three'

type GL = WebGL2RenderingContext

// The texture on each unit. Whoever binds one directly must call unbound().
const bound: (WebGLTexture | undefined)[] = []
let active = -1
export function unbound() {
  bound.length = 0
  active = -1
}

export function program(gl: GL, vertex: string, fragment: string) {
  const id = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(
      shader,
      '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n' +
        source,
    )
    gl.compileShader(shader)
    gl.attachShader(id, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(id)
  // Asking for the status waits for the compiler. Leave that until the
  // first use, so that all programs can be compiled side by side.
  let checked = false
  function check() {
    checked = true
    if (gl.getProgramParameter(id, gl.LINK_STATUS)) return
    const logs = gl
      .getAttachedShaders(id)
      ?.map((s) => gl.getShaderInfoLog(s))
      .join('\n')
    throw Error(logs + ' ' + gl.getProgramInfoLog(id))
  }
  const locations = new Map<string, WebGLUniformLocation | null>()
  function uniform(name: string) {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(id, name))
    return locations.get(name)!
  }
  // Every call crosses into the browser's graphics process. A frame repeats
  // most of its settings, so send only what differs from the last value.
  const values = new Map<string, [number, number, number]>()
  function changed(name: string, a: number, b = 0, c = 0) {
    const old = values.get(name)
    if (!old) values.set(name, [a, b, c])
    else if (old[0] === a && old[1] === b && old[2] === c) return false
    else {
      old[0] = a
      old[1] = b
      old[2] = c
    }
    return true
  }
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  return {
    ready: () => !parallel || !!gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR),
    use: () => {
      if (!checked) check()
      gl.useProgram(id)
    },
    int: (k: string, v: number) => {
      if (changed(k, v)) gl.uniform1i(uniform(k), v)
    },
    float: (k: string, v: number) => {
      if (changed(k, v)) gl.uniform1f(uniform(k), v)
    },
    v2: (k: string, a: number, b: number) => {
      if (changed(k, a, b)) gl.uniform2f(uniform(k), a, b)
    },
    v3: (k: string, a: number, b: number, c: number) => {
      if (changed(k, a, b, c)) gl.uniform3f(uniform(k), a, b, c)
    },
    v4s: (k: string, v: Float32Array) => gl.uniform4fv(uniform(k), v),
    mat: (k: string, v: Float32List) => gl.uniformMatrix4fv(uniform(k), false, v),
    sampler: (name: string, unit: number, t: WebGLTexture) => {
      if (bound[unit] !== t) {
        if (active !== unit) gl.activeTexture(gl.TEXTURE0 + unit)
        active = unit
        gl.bindTexture(gl.TEXTURE_2D, t)
        bound[unit] = t
      }
      if (changed(name, unit)) gl.uniform1i(uniform(name), unit)
    },
  }
}

/** How large one metre appears in a view. Shadow maps keep the same scale at every distance. */
export type Lens = { eye: Vector3; pixels: number; parallel: boolean }

/** How far the eye may move, in metres, before objects are chosen anew. */
export const stride = quality.stride
type Slot = 'eye' | 'mirror' | 'shadow'
/** Release only GPU-resident static geometry once simplification is idle. */
export function releaseUploaded(meshes: InstancedMesh[], buffers: Pick<WeakMap<BufferAttribute, WebGLBuffer>, 'has'>) {
  const parts = (g: BufferGeometry) => [...Object.values(g.attributes), g.index] as (BufferAttribute | null)[]
  // Many instances use the same geometry. Inspect each chain once per
  // usage, keeping shared attributes alive for dynamic or pending shapes.
  const free = new Set<BufferGeometry>()
  const keep = new Set<BufferGeometry>()
  for (const mesh of meshes) {
    const nearest: BufferGeometry = mesh.userData.nearest ?? mesh.geometry
    const dynamic = mesh.instanceMatrix.usage === DynamicDrawUsage
    if (keep.has(nearest) || (!dynamic && free.has(nearest))) continue
    const chain: BufferGeometry[] = []
    for (let g: BufferGeometry | undefined = nearest; g; g = distantGeometry.get(g)) chain.push(g)
    const group = !dynamic && chain.every(settledShape) ? free : keep
    for (const g of chain) group.add(g)
  }
  const needed = new Set<BufferAttribute | null>()
  for (const g of keep) {
    free.delete(g)
    for (const a of parts(g)) needed.add(a)
  }
  // Extents are asked for later, when the points are gone.
  for (const g of free) {
    if (!g.boundingBox) g.computeBoundingBox()
    if (!g.boundingSphere) g.computeBoundingSphere()
  }
  const discard = (a: BufferAttribute | null) => {
    if (a && a.array.length && buffers.has(a) && !needed.has(a))
      a.array = new (a.array.constructor as Float32ArrayConstructor)(0)
  }
  for (const g of free) {
    for (const a of parts(g)) discard(a)
    // Generated distance levels have their own indices. Drawing needs
    // only the uploaded buffer, its element type and the original count.
    for (const level of levelsOf(g).levels) discard(level.shape.index)
  }
}

// Share geometry and per-cell transform buffers between VAOs for the three LODs.
export function geometryStore(gl: GL, changed: () => void = () => {}) {
  // Coarser versions arrive from other threads. Then every choice is renewed.
  let edition = 0
  const helper = helpers(() => {
    edition++
    changed()
  })
  const buffers = new WeakMap<BufferAttribute, WebGLBuffer>()
  const versions = new WeakMap<BufferAttribute, number>()
  function bind(target: number, attr: BufferAttribute) {
    let buffer = buffers.get(attr)
    if (!buffer) {
      buffer = gl.createBuffer()!
      gl.bindBuffer(target, buffer)
      gl.bufferData(target, attr.array as BufferSource, gl.STATIC_DRAW)
      buffers.set(attr, buffer)
    } else gl.bindBuffer(target, buffer)
  }
  gl.vertexAttrib3f(3, 1, 1, 1)
  gl.vertexAttribI4ui(8, 0, 0, 0, 0)
  // A second, conservative cull inside each cell. The copies of an object form a
  // tree of neighbours. A branch outside the view is skipped at once, a distant
  // one is accepted as one block, and only what is close is looked at in detail.
  type Part = {
    /** Place of the first matrix in the store. They follow in the order of the tree. */
    base: number
    bucket: Bucket
    /** Centre, radius, largest radius of a single copy, typical reference size. */
    bounds: Float32Array
    /** First copy, end of the copies, next branch when this one is done, whether it may be taken whole. */
    nodes: Uint32Array
    levels: Level[]
    /** What this pass draws, and what the eye and the mirror chose last. */
    now: Choice
    kept: Partial<Record<Slot, Choice>>
    id: number
  }
  type Choice = {
    /** Runs of visible copies as first, end and level of detail. */
    picks: number[]
    tally: number[]
    view?: View
  }
  /** Everything that one draw call per level of detail can cover. */
  type Bucket = {
    mesh: InstancedMesh
    shape: BufferGeometry
    /** True only for animated meshes registered via ride(). */
    moving: boolean
    /** True for DynamicDrawUsage world-static proximity pools. */
    streamed: boolean
    holes: boolean
    members: Part[]
    frame: number
    from: number[]
    count: number[]
    streamFrom: number
    streamCount: number
  }
  /** The camera a choice was made for. */
  type View = { planes: Float32Array; x: number; y: number; z: number; pixels: number; strict: boolean; checked: number; state: number; edition: number }
  const blank = (): Choice => ({ picks: [], tally: [0, 0, 0, 0, 0, 0, 0, 0] })
  let serial = 0
  const ranges = new WeakMap<InstancedMesh, Map<number, Part>>()
  const matrix = new Matrix4()
  const sphere = new Sphere()
  // All matrices rest in one texture. A frame sends only the numbers of the
  // visible copies, a sixteenth of the data.
  const across = 512
  let rows = 512,
    used = 0,
    dirty = Infinity
  let matrices = new Float32Array(across * rows * 16)
  let shelf: WebGLTexture | undefined
  const shelfUnit = 16
  function reserve(n: number) {
    const base = used
    used += n
    if (used > across * rows) {
      while (used > across * rows) rows *= 2
      const larger = new Float32Array(across * rows * 16)
      larger.set(matrices)
      matrices = larger
      gl.deleteTexture(shelf ?? null)
      shelf = undefined
    }
    dirty = Math.min(dirty, base)
    return base
  }
  function shelve() {
    gl.activeTexture(gl.TEXTURE0 + shelfUnit)
    unbound()
    if (!shelf) {
      shelf = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, shelf)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, across * 4, rows)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      dirty = 0
    } else gl.bindTexture(gl.TEXTURE_2D, shelf)
    const first = Math.floor(dirty / across),
      last = Math.ceil(used / across)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, first, across * 4, last - first, gl.RGBA, gl.FLOAT, matrices, first * across * 16)
    dirty = Infinity
  }
  const buckets = new Map<string, Bucket>()
  function bucketFor(mesh: InstancedMesh, g: BufferGeometry, holes: boolean, moving: boolean, streamed = false) {
    const key = [g.id, (mesh.material as { id: number }).id, holes, (moving || streamed) && mesh.id].join()
    let b = buckets.get(key)
    if (!b)
      buckets.set(
        key,
        (b = { mesh, shape: g, moving, streamed, holes, members: [], frame: -1, from: [], count: [], streamFrom: 0, streamCount: 0 }),
      )
    return b
  }
  const chosen: Bucket[] = []
  function enlist(b: Bucket, part?: Part) {
    if (b.frame !== frame) {
      b.frame = frame
      b.members.length = 0
      chosen.push(b)
    }
    if (part) b.members.push(part)
  }
  // Parts of the lifts, with the matrices of the previous frame.
  const rides = new Map<InstancedMesh, { buffer: WebGLBuffer; last: Float32Array; version: number; moved: boolean }>()
  const movers = new WeakMap<InstancedMesh, Map<number, Bucket>>()
  function subset(mesh: InstancedMesh, g: BufferGeometry, holes: boolean) {
    let parts = ranges.get(mesh)
    if (!parts) ranges.set(mesh, (parts = new Map()))
    let part = parts.get(g.id)
    if (!part) parts.set(g.id, (part = clusters(mesh, g, holes)))
    return part
  }
  function clusters(mesh: InstancedMesh, g: BufferGeometry, holes: boolean): Part {
    if (!g.boundingSphere) g.computeBoundingSphere()
    const { levels, rod } = levelsOf(g, helper)
    const n = mesh.count
    const each = new Float32Array(n * 5)
    for (let i = 0; i < n; i++) {
      mesh.getMatrixAt(i, matrix)
      sphere.copy(g.boundingSphere!).applyMatrix4(matrix)
      const e = matrix.elements
      const size = rod ? Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10])) : sphere.radius
      each.set([sphere.center.x, sphere.center.y, sphere.center.z, sphere.radius, size], i * 5)
    }
    const order: number[] = [],
      nodes: number[] = [],
      bounds: number[] = []
    // Depth first, so every branch covers one unbroken run of copies.
    const grow = (ids: number[]) => {
      const low = [Infinity, Infinity, Infinity],
        high = [-Infinity, -Infinity, -Infinity]
      let widest = 0,
        largest = 0,
        smallest = Infinity
      for (const i of ids) {
        for (let k = 0; k < 3; k++) {
          low[k] = Math.min(low[k], each[i * 5 + k])
          high[k] = Math.max(high[k], each[i * 5 + k])
        }
        widest = Math.max(widest, each[i * 5 + 3])
        largest = Math.max(largest, each[i * 5 + 4])
        smallest = Math.min(smallest, each[i * 5 + 4])
      }
      const center = low.map((v, k) => (v + high[k]) / 2)
      let radius = 0
      for (const i of ids)
        radius = Math.max(
          radius,
          each[i * 5 + 3] +
            Math.hypot(each[i * 5] - center[0], each[i * 5 + 1] - center[1], each[i * 5 + 2] - center[2]),
        )
      const compact = ids.length <= 64 && radius <= Math.max(1.2, 1.5 * widest)
      const alike = largest <= 2 * Math.max(smallest, 0.0001)
      const leaf = ids.length === 1 || (compact && alike)
      const at = nodes.length
      nodes.push(order.length, order.length + ids.length, 0, leaf ? 2 : alike ? 1 : 0)
      bounds.push(...center, radius * 1.00001, widest, Math.sqrt(largest * smallest))
      if (leaf) order.push(...ids)
      else {
        let key = 4
        if (!compact) {
          const spans = low.map((v, k) => high[k] - v)
          key = spans.indexOf(Math.max(...spans))
        }
        ids.sort((a, b) => each[a * 5 + key] - each[b * 5 + key])
        const half = ids.length >> 1
        grow(ids.slice(0, half))
        grow(ids.slice(half))
      }
      nodes[at + 2] = nodes.length / 4
    }
    if (n) grow(Array.from({ length: n }, (_, i) => i))
    const source = mesh.instanceMatrix.array
    const base = reserve(n)
    order.forEach((i, to) => {
      for (let k = 0; k < 16; k++) matrices[(base + to) * 16 + k] = source[i * 16 + k]
    })
    return {
      base,
      bucket: bucketFor(mesh, g, holes, false),
      bounds: new Float32Array(bounds),
      nodes: new Uint32Array(nodes),
      levels,
      now: blank(),
      kept: {},
      id: serial++,
    }
  }
  // The visible copies of all objects in a pass go to the card in one upload.
  // Separate buffers would cost the driver more time than drawing them.
  let arena = new Uint32Array(131072)
  let filled = 0
  const shared = gl.createBuffer()!
  // World-static proximity pools copy their frustum-visible matrices into one buffer per pass.
  let streamCapacity = 2048
  let streamArena = new Float32Array(streamCapacity * 16)
  let streamFilled = 0
  const streamBuffer = gl.createBuffer()!
  const streamLayouts = new Map<number, Layout>()
  const streamSpheres = new WeakMap<InstancedMesh, { version: number; count: number; geometry: BufferGeometry; data: Float32Array }>()
  type Layout = { vao: WebGLVertexArrayObject; from: number }
  const own = new WeakMap<InstancedMesh, Map<number, Layout>>()
  const pooled = new Map<number, Layout>()
  function vertexArray(mesh: InstancedMesh, g: BufferGeometry, mode: 'pool' | 'stream' | 'own') {
    let variants = mode === 'pool' ? pooled : mode === 'stream' ? streamLayouts : own.get(mesh)
    if (!variants) own.set(mesh, (variants = new Map()))
    const known = variants.get(g.id)
    if (known) {
      gl.bindVertexArray(known.vao)
      return known
    }
    const layout: Layout = { vao: gl.createVertexArray()!, from: 0 }
    gl.bindVertexArray(layout.vao)
    variants.set(g.id, layout)
    for (const [i, name] of ['position', 'normal', 'uv', 'color'].entries()) {
      const attr = g.attributes[name] as BufferAttribute
      if (!attr) continue
      bind(gl.ARRAY_BUFFER, attr)
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, attr.itemSize, gl.FLOAT, false, 0, 0)
    }
    if (mode === 'pool') {
      gl.bindBuffer(gl.ARRAY_BUFFER, shared)
      gl.enableVertexAttribArray(8)
      gl.vertexAttribIPointer(8, 1, gl.UNSIGNED_INT, 0, 0)
      gl.vertexAttribDivisor(8, 1)
    } else if (mode === 'stream') {
      gl.bindBuffer(gl.ARRAY_BUFFER, streamBuffer)
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(4 + i)
        gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16)
        gl.vertexAttribDivisor(4 + i, 1)
      }
    } else {
      bind(gl.ARRAY_BUFFER, mesh.instanceMatrix)
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(4 + i)
        gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16)
        gl.vertexAttribDivisor(4 + i, 1)
      }
      const ride = rides.get(mesh)
      if (ride) {
        gl.bindBuffer(gl.ARRAY_BUFFER, ride.buffer)
        for (let i = 0; i < 4; i++) {
          gl.enableVertexAttribArray(9 + i)
          gl.vertexAttribPointer(9 + i, 4, gl.FLOAT, false, 64, i * 16)
          gl.vertexAttribDivisor(9 + i, 1)
        }
      }
    }
    if (g.index) bind(gl.ELEMENT_ARRAY_BUFFER, g.index)
    return layout
  }
  function emit(g: BufferGeometry, count: number) {
    if (g.index)
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        g.index.count,
        g.index.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
        0,
        count,
      )
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, g.attributes.position.count, count)
  }
  const planes = new Float32Array(24)
  /** Line up the chosen copies, all of one shape and level next to each other. */
  function arrange() {
    for (const b of chosen) {
      if (b.moving || b.streamed) continue
      cursor.fill(0)
      let total = 0
      for (const { now } of b.members)
        for (let i = 0; i < 8; i++) {
          cursor[i] += now.tally[i]
          total += now.tally[i]
        }
      if (filled + total > arena.length) {
        const larger = new Uint32Array(Math.max(arena.length * 2, filled + total))
        larger.set(arena)
        arena = larger
      }
      for (let i = 0; i < 8; i++) {
        b.from[i] = filled
        b.count[i] = cursor[i]
        filled += cursor[i]
        cursor[i] = b.from[i]
      }
      for (const { now, base } of b.members)
        for (let i = 0, { picks } = now; i < picks.length; i += 3) {
          let to = cursor[picks[i + 2]]
          for (let k = picks[i]; k < picks[i + 1]; k++) arena[to++] = base + k
          cursor[picks[i + 2]] = to
        }
    }
  }
  const cursor = [0, 0, 0, 0, 0, 0, 0, 0]
  // Between two frames hardly anything changes. A choice covers a little more
  // than the view, up to this turn in radians and this step in metres, and
  // serves until the camera leaves that margin. Past half of it the objects
  // renew their choice in turn, so that the work never falls on one frame.
  const turn = quality.turn
  let slot: Slot | undefined
  let current: View | undefined
  let frame = 0
  /** 0 = good, 1 = due soon, 2 = outside its margin. */
  function judge(v: View) {
    if (v.checked === frame) return v.state
    v.checked = frame
    const c = current!
    const step = Math.hypot(v.x - c.x, v.y - c.y, v.z - c.z)
    let use = v.edition !== edition || Math.abs(v.pixels - c.pixels) > .035 * v.pixels || (v.strict && step > 0) ? 2 : step / stride
    for (let k = 0; k < 24 && use < 1; k += 4) {
      const a = v.planes,
        b = c.planes
      use = Math.max(use, Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2]) / turn)
      // Cropped mirror images also shift their borders.
      const shift = (q: Float32Array) => q[k] * c.x + q[k + 1] * c.y + q[k + 2] * c.z + q[k + 3]
      use = Math.max(use, Math.abs(shift(a) - shift(b)) / stride)
    }
    return (v.state = use >= 1 ? 2 : use > 0.5 ? 1 : 0)
  }
  return {
    /** With a slot, choices are kept from frame to frame. Strict ones hold for one position only. */
    begin(frustum: Frustum, lens?: Lens, pass?: Slot, strict = false) {
      filled = 0
      streamFilled = 0
      chosen.length = 0
      slot = pass
      for (let i=0;i<6;i++){
        const plane=frustum.planes[i]
        plane.normal.toArray(planes,i*4)
        planes[i*4+3]=plane.constant
      }
      frame++
      current = lens &&
        pass && {
          planes: planes.slice(),
          x: lens.eye.x,
          y: lens.eye.y,
          z: lens.eye.z,
          pixels: lens.pixels,
          strict,
          checked: frame,
          state: 0,
          edition,
        }
    },
    /** Choose the visible copies and their level of detail. */
    select(
      mesh: InstancedMesh,
      lens: Lens,
      g: BufferGeometry,
      holes: boolean,
      hidden?: (bound: Sphere) => boolean,
    ) {
      if (rides.has(mesh)) {
        if (!mesh.count) return
        let own = movers.get(mesh)
        if (!own) movers.set(mesh, (own = new Map()))
        let b = own.get(g.id)
        if (!b) own.set(g.id, (b = bucketFor(mesh, g, holes, true, false)))
        enlist(b)
        return
      }
      if (mesh.instanceMatrix.usage === DynamicDrawUsage) {
        if (!mesh.count) return
        if (!g.boundingSphere) g.computeBoundingSphere()
        let cached = streamSpheres.get(mesh)
        if (
          !cached ||
          cached.version !== mesh.instanceMatrix.version ||
          cached.count !== mesh.count ||
          cached.geometry !== g
        ) {
          const data = cached && cached.data.length >= mesh.count*4 ? cached.data : new Float32Array(mesh.count * 4)
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, matrix)
            sphere.copy(g.boundingSphere!).applyMatrix4(matrix)
            sphere.center.toArray(data, i*4)
            data[i*4+3]=sphere.radius
          }
          cached = { version: mesh.instanceMatrix.version, count: mesh.count, geometry: g, data }
          streamSpheres.set(mesh, cached)
        }
        const spheres = cached.data
        const src = mesh.instanceMatrix.array
        const start = streamFilled
        nextInstance: for (let i = 0; i < mesh.count; i++) {
          const o = i * 4
          const x = spheres[o],
            y = spheres[o + 1],
            z = spheres[o + 2],
            r = spheres[o + 3]
          for (let k = 0; k < 24; k += 4)
            if (planes[k] * x + planes[k + 1] * y + planes[k + 2] * z + planes[k + 3] < -r)
              continue nextInstance
          if (streamFilled >= streamCapacity) {
            streamCapacity *= 2
            const larger = new Float32Array(streamCapacity * 16)
            larger.set(streamArena)
            streamArena = larger
          }
          const to = streamFilled * 16,
            from = i * 16
          for (let m = 0; m < 16; m++) streamArena[to + m] = src[from + m]
          streamFilled++
        }
        const visible = streamFilled - start
        if (!visible) return
        const b = bucketFor(mesh, g, holes, false, true)
        b.streamFrom = start
        b.streamCount = visible
        enlist(b)
        return
      }
      const part = subset(mesh, g, holes)
      const { bounds, nodes, levels } = part
      const choice = (part.kept[slot ?? 'shadow'] ??= blank())
      part.now = choice
      const { picks, tally } = choice
      const state = current && choice.view ? judge(choice.view) : 2
      if (current && (state === 0 || (state === 1 && (part.id + frame) % 5))) {
        if (picks.length) enlist(part.bucket, part)
        return
      }
      choice.view = current
      picks.length = 0
      const slack = current ? turn : 0,
        room = current ? stride : 0
      const { x: ex, y: ey, z: ez } = lens.eye
      const n = bounds.length / 6
      tally.fill(0)
      walk: for (let i = 0; i < n; ) {
        const o = i * 6,
          q = i * 4
        const x = bounds[o],
          y = bounds[o + 1],
          z = bounds[o + 2],
          r = bounds[o + 3]
        const kind = nodes[q + 3]
        const next = nodes[q + 2]
        let whole = true
        const away = Math.sqrt((x - ex) ** 2 + (y - ey) ** 2 + (z - ez) ** 2)
        const margin = slack * away + room
        for (let k = 0; k < 24; k += 4) {
          const side = planes[k] * x + planes[k + 1] * y + planes[k + 2] * z + planes[k + 3]
          if (side < -r - margin) {
            i = next
            continue walk
          }
          if (side < r) whole = false
        }
        const gap = lens.parallel ? 1 : Math.max(0.05, away - r - room)
        const scale = lens.pixels / gap
        if (bounds[o + 4] * scale < 0.4) {
          i = next
          continue
        }
        if (hidden) {
          sphere.center.set(x, y, z)
          sphere.radius = r
          if (hidden(sphere)) {
            i = next
            continue
          }
        }
        // Across a distant branch the detail hardly varies.
        if (kind !== 2 && !(kind === 1 && (lens.parallel ? whole : r < 0.12 * gap))) {
          i++
          continue
        }
        // Judge the detail by a typical copy in the middle of the branch.
        const size = (bounds[o + 5] * lens.pixels) / (lens.parallel ? 1 : Math.max(0.05, away - bounds[o + 4]))
        let level = 0
        while (level < levels.length && size < levels[level].limit) level++
        const a = nodes[q],
          b = nodes[q + 1]
        tally[level] += b - a
        const last = picks.length - 1
        if (last > 0 && picks[last] === level && picks[last - 1] === a) picks[last - 1] = b
        else picks.push(a, b, level)
        i = next
      }
      if (picks.length) enlist(part.bucket, part)
    },
    /** Whether any part of the object may lie inside the view given to begin(). */
    inside({ center: c, radius: r }: Sphere) {
      for (let k = 0; k < 24; k += 4)
        if (planes[k] * c.x + planes[k + 1] * c.y + planes[k + 2] * c.z + planes[k + 3] < -r) return false
      return true
    },
    ride(meshes: InstancedMesh[]) {
      for (const mesh of meshes) {
        const buffer = gl.createBuffer()!
        const last = new Float32Array(mesh.instanceMatrix.array)
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, last, gl.DYNAMIC_DRAW)
        rides.set(mesh, { buffer, last, version: mesh.instanceMatrix.version, moved: false })
      }
    },
    /** Have the coarser versions made before the first view asks for them. */
    prepare(meshes: InstancedMesh[]) {
      for (const mesh of meshes) levelsOf(mesh.geometry, helper)
      return helper?.idle() ?? Promise.resolve()
    },
    /**
     * The graphics card has its own copy of every shape it has drawn. Give the
     * first copy back, as phones close a page that keeps both. A shape stays
     * as long as one of its distant versions is still to be made from it.
     */
    async release(meshes: InstancedMesh[]) {
      await helper?.idle()
      releaseUploaded(meshes, buffers)
    },
    /** Once per frame: remember where the lifts were. Returns true while one is moving. */
    advance() {
      let any = false
      for (const [mesh, r] of rides) {
        const { version, array } = mesh.instanceMatrix
        const moved = version !== r.version
        if (moved || r.moved) {
          gl.bindBuffer(gl.ARRAY_BUFFER, r.buffer)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, r.last)
          r.last.set(array)
          r.version = version
        }
        r.moved = moved
        any ||= moved
      }
      return any
    },
    isRide: (mesh: InstancedMesh) => rides.has(mesh),
    isStreamed: (mesh: InstancedMesh) => mesh.instanceMatrix.usage === DynamicDrawUsage && !rides.has(mesh),
    moved: (mesh: InstancedMesh) => rides.get(mesh)?.moved ?? false,
    /** Everything chosen since begin(), ready to draw. */
    upload(): readonly Bucket[] {
      arrange()
      if (dirty < Infinity) shelve()
      if (filled) {
        gl.bindBuffer(gl.ARRAY_BUFFER, shared)
        gl.bufferData(gl.ARRAY_BUFFER, arena, gl.STREAM_DRAW, 0, filled)
      }
      if (streamFilled) {
        gl.bindBuffer(gl.ARRAY_BUFFER, streamBuffer)
        gl.bufferData(gl.ARRAY_BUFFER, streamArena, gl.STREAM_DRAW, 0, streamFilled * 16)
      }
      return chosen
    },
    draw({ mesh, shape: g, moving, streamed, streamFrom, streamCount, from, count }: Bucket, pass: ReturnType<typeof program>) {
      pass.int('shelf', shelfUnit)
      pass.int('shelved', Number(!moving && !streamed))
      pass.int('rides', Number(moving && rides.has(mesh)))
      if (moving) {
        if (!mesh.count) return
        if (versions.get(mesh.instanceMatrix) !== mesh.instanceMatrix.version) {
          bind(gl.ARRAY_BUFFER, mesh.instanceMatrix)
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.instanceMatrix.array as BufferSource)
          versions.set(mesh.instanceMatrix, mesh.instanceMatrix.version)
        }
        vertexArray(mesh, g, 'own')
        emit(g, mesh.count)
        return
      }
      if (streamed) {
        if (!streamCount) return
        const layout = vertexArray(mesh, g, 'stream')
        if (layout.from !== streamFrom) {
          layout.from = streamFrom
          gl.bindBuffer(gl.ARRAY_BUFFER, streamBuffer)
          const baseByte = streamFrom * 64
          for (let i = 0; i < 4; i++)
            gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, baseByte + i * 16)
        }
        emit(g, streamCount)
        return
      }
      const { levels } = levelsOf(g, helper)
      for (let level = 0; level <= levels.length; level++) {
        if (!count[level]) continue
        const shape = level ? levels[level - 1].shape : g
        const layout = vertexArray(mesh, shape, 'pool')
        // The depth and colour passes draw from the same place.
        if (layout.from !== from[level]) {
          layout.from = from[level]
          // WebGL 2 has no base instance. Point the attribute at this level.
          gl.bindBuffer(gl.ARRAY_BUFFER, shared)
          gl.vertexAttribIPointer(8, 1, gl.UNSIGNED_INT, 0, from[level] * 4)
        }
        emit(shape, count[level])
      }
    },
  }
}
export function textures(gl: GL) {
  const cache = new WeakMap<Texture, WebGLTexture>()
  const target = gl.TEXTURE_2D,
    aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  const max = aniso ? Math.min(quality.anisotropy, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1
  // The scene fragment shader uses units 0–15, including the roof shadow on 15.
  // Texture uploads only need a binding, so use the last combined unit.
  const uploadUnit = gl.TEXTURE0 + gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1
  const white = gl.createTexture()!
  gl.bindTexture(target, white)
  gl.texImage2D(target, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]))
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  function upload(asset: Texture) {
    const tex = gl.createTexture()!
    // Upload on a reserved unit so loading one map can't overwrite the preceding sampler.
    gl.activeTexture(uploadUnit)
    gl.bindTexture(target, tex)
    unbound()
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, asset.flipY)
    const img = asset.image
    if (asset.type === HalfFloatType)
      gl.texImage2D(target, 0, gl.RGBA16F, img.width, img.height, 0, gl.RGBA, gl.HALF_FLOAT, img.data)
    else if (asset instanceof DataTexture)
      gl.texImage2D(target, 0, gl.RGBA8, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.data)
    else if (asset.format === RedFormat) {
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.texImage2D(target, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    } else
      gl.texImage2D(
        target,
        0,
        asset.colorSpace === SRGBColorSpace ? gl.SRGB8_ALPHA8 : gl.RGBA8,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      )
    dress(asset)
    // The card has its own copy now.
    if (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap) img.close()
    cache.set(asset, tex)
    return tex
  }
  /** Borders and smaller versions of the texture that is bound. */
  function dress(asset: Texture) {
    const wrap = (w: number) =>
      w === MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : w === RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap(asset.wrapS))
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap(asset.wrapT))
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(target)
    if (aniso && asset.type !== HalfFloatType) gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, max)
  }
  const texture = (asset?: Texture | null) => (asset ? (cache.get(asset) ?? upload(asset)) : white)
  return Object.assign(texture, {
    /**
     * Replace the picture of a texture that may already be in use. It travels in
     * strips, one per call of `pause`, so that no frame has to wait for all of it.
     */
    async refresh(asset: Texture, image: ImageBitmap, pause: () => Promise<unknown>) {
      const { width, height } = image
      const tex = gl.createTexture()!
      const levels = Math.floor(Math.log2(Math.max(width, height))) + 1
      const rows = Math.max(16, Math.floor(700000 / width))
      const bind = () => {
        gl.activeTexture(uploadUnit)
        gl.bindTexture(target, tex)
        unbound()
      }
      const red = asset.format === RedFormat
      try {
        bind()
        gl.texStorage2D(
          target,
          levels,
          red ? gl.R8 : asset.colorSpace === SRGBColorSpace ? gl.SRGB8_ALPHA8 : gl.RGBA8,
          width,
          height,
        )
        for (let y = 0; y < height; y += rows) {
          await pause()
          // Browsers convert a whole picture even for a part of it, so cut it first.
          const strip = rows >= height ? image
            : await createImageBitmap(image, 0, y, width, Math.min(rows, height - y))
          try {
            bind()
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
            if (red) {
              gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
              gl.texSubImage2D(target, 0, 0, y, gl.RED, gl.UNSIGNED_BYTE, strip)
            } else gl.texSubImage2D(target, 0, 0, y, gl.RGBA, gl.UNSIGNED_BYTE, strip)
          } finally {
            if (red) gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
            if (strip !== image) strip.close()
          }
        }
        await pause()
        bind()
        dress(asset)
      } catch (error) {
        gl.deleteTexture(tex)
        throw error
      }
      asset.image = image
      const old = cache.get(asset)
      cache.set(asset, tex)
      if (old) gl.deleteTexture(old)
    },
  })
}

export function framebuffer(gl: GL, w: number, h: number, mode: 'shadow' | 'scene' | 'blur' | 'visibility' | 'radiance', hdr = true, levels = 1, moves = false) {
  const fbo = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  function attach(depth: boolean) {
    const tex = gl.createTexture()!,
      t = gl.TEXTURE_2D
    gl.bindTexture(t, tex)
    unbound()
    gl.texStorage2D(t, depth ? 1 : levels, depth ? gl.DEPTH_COMPONENT24 : mode === 'visibility' ? gl.RG8 : mode === 'radiance' ? gl.R11F_G11F_B10F : hdr ? gl.RGBA16F : gl.RGBA8, w, h)
    const filter = depth && mode !== 'shadow' ? gl.NEAREST : gl.LINEAR
    gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, !depth && levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter)
    gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (mode === 'shadow') gl.texParameteri(t, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, t, tex, 0)
    return tex
  }
  const color = mode !== 'shadow' ? attach(false) : null
  let motion: WebGLTexture | null = null
  if (moves) {
    motion = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, motion)
    unbound()
    gl.texStorage2D(gl.TEXTURE_2D, 1, hdr ? gl.RG16F : gl.RG8, w, h)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  }
  const depth = mode === 'shadow' || mode === 'scene' ? attach(true) : null
  if (!color) {
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
  }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error('Framebuffer ' + mode + ' ' + w + '×' + h)
  // The movement has a target of its own that shares the depth.
  const track = moves ? gl.createFramebuffer() : null
  if (track) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, track)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, motion, 0)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  }
  let width = w, height = h
  return {
    color, depth, motion,
    get w() { return width },
    get h() { return height },
    region(x: number, y: number) {
      width = Math.min(w, Math.max(1, Math.ceil(x)))
      height = Math.min(h, Math.max(1, Math.ceil(y)))
    },
    bind: () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.viewport(0, 0, width, height)
    },
    /** Fill the coarser levels for blurred reflections. */
    soften: () => {
      unbound()
      gl.bindTexture(gl.TEXTURE_2D, color)
      gl.generateMipmap(gl.TEXTURE_2D)
    },
    free: () => {
      gl.deleteTexture(color)
      gl.deleteTexture(depth)
      gl.deleteTexture(motion)
      gl.deleteFramebuffer(fbo)
      gl.deleteFramebuffer(track)
    },
    track: () => gl.bindFramebuffer(gl.FRAMEBUFFER, track),
  }
}
