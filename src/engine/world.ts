import { type clusters, frustum } from './clusters'
import { lens as projection, type Pose } from '../visitSpace'
import { sector, type Part } from '../sector'
import vertex from './stream.vert?raw'
import fragment from './stream.frag?raw'
import { plan } from '../startMode'
import { detailRange } from '../visitPlan'

type Tile = {
  vao: WebGLVertexArrayObject
  buffers: WebGLBuffer[]
  count: number
  stride: number
  groups: ReturnType<typeof clusters>
  type: number
  born: number
}
export function world(canvas: HTMLCanvasElement, signal: AbortSignal, reduced: boolean) {
  const device = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    powerPreference: plan.automatic ? 'high-performance' : 'low-power',
  })
  if (!device) throw Error('WebGL2 unavailable')
  const gl: WebGL2RenderingContext = device
  const program = gl.createProgram()!
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const s = gl.createShader(kind)!
    gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + source)
    gl.compileShader(s)
    gl.attachShader(program, s)
    gl.deleteShader(s)
  }
  gl.linkProgram(program)
  const multi = gl.getExtension('WEBGL_multi_draw')
  let sizes = new Int32Array(0),
    offsets = new Int32Array(0)
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  const tiles = new Map<Part, Tile>()
  const pending = new Map<Part, Promise<void>>()
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  function bindings() {
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) ?? 'Shader')
    return {
      reach: uniform('reach'),
      daylight: uniform('daylight'),
      eye: uniform('eye'),
      turn: uniform('turn'),
      lens: uniform('lens'),
      presence: uniform('presence'),
    }
  }
  let uniforms: ReturnType<typeof bindings>
  async function upload(part: Part, priority: RequestPriority) {
    const { vertices, indices, groups } = await sector(part, signal, priority)
    while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
      signal.throwIfAborted()
      if (gl.isContextLost()) throw Error('WebGL2 unavailable')
      await new Promise((resolve) => setTimeout(resolve, 8))
    }
    signal.throwIfAborted()
    uniforms ??= bindings()
    const vao = gl.createVertexArray()!
    const buffers = [gl.createBuffer()!, gl.createBuffer()!]
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers[0])
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.SHORT, false, 10, 0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 10, 6)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers[1])
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    if (groups.length > sizes.length) {
      sizes = new Int32Array(groups.length)
      offsets = new Int32Array(groups.length)
    }
    tiles.set(part, {
      vao,
      buffers,
      count: indices.length,
      stride: indices.BYTES_PER_ELEMENT,
      groups,
      type: indices.BYTES_PER_ELEMENT === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
      born: performance.now(),
    })
  }
  function load(part: Part, priority: RequestPriority = 'high') {
    if (!pending.has(part))
      pending.set(
        part,
        upload(part, priority).catch((e) => {
          pending.delete(part)
          throw e
        }),
      )
    return pending.get(part)!
  }
  const range = detailRange()
  let previous = 0,
    activeWidth = 0,
    activeHeight = 0
  function draw(pose: Pose, quality: number) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return false
    const ratio = Math.min(devicePixelRatio, Math.sqrt(plan.pixels / (w * h)))
    const fullWidth = Math.max(1, Math.round(w * ratio))
    const fullHeight = Math.max(1, Math.round(h * ratio))
    if (canvas.width !== fullWidth || canvas.height !== fullHeight) {
      canvas.width = fullWidth
      canvas.height = fullHeight
      activeWidth = 0
    }
    // The compositor scales the active rectangle, avoiding both canvas
    // reallocations and an extra fullscreen blit on low-power devices.
    const width = Math.ceil(fullWidth * quality),
      height = Math.ceil(fullHeight * quality)
    if (width !== activeWidth || height !== activeHeight) {
      activeWidth = width
      activeHeight = height
      const full = width === fullWidth && height === fullHeight
      canvas.style.transform = full ? '' : 'scale(' + fullWidth / width + ',' + fullHeight / height + ')'
      canvas.style.backgroundSize = full ? '' : '100% ' + (100 * height) / fullHeight + '%'
    }
    const { x, y, z, yaw, pitch, hour } = pose
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, width, height)
    gl.useProgram(program)
    gl.enable(gl.DEPTH_TEST)
    gl.depthMask(true)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    const phase = (hour - 13) / 6
    gl.uniform2f(uniforms.daylight, phase, phase * phase)
    gl.uniform3f(uniforms.eye, x, y, z)
    gl.uniform4f(uniforms.turn, -Math.sin(yaw), -Math.cos(yaw), Math.sin(pitch), Math.cos(pitch))
    const f = projection(w / h)
    gl.uniform2f(uniforms.lens, (f * h) / w, f)
    const visible = frustum(x, y, z, yaw, pitch, (f * h) / w, f)
    const now = performance.now()
    const boundary = range(quality, now - previous, reduced)
    previous = now
    let refining = boundary.moving
    for (const [part, t] of tiles) {
      if (y < -0.2 && part !== 'crypt' && part !== 'below') continue
      if (y > 1.66 && (part === 'crypt' || part === 'below')) continue
      const base = part === 'plaza' || part === 'nave' || part === 'crypt' || part === 'tower'
      const fade = reduced || plan.small || base ? 1 : Math.min(1, (now - t.born) / 370)
      if (fade < 1) refining = true
      gl.uniform1f(uniforms.presence, fade)
      gl.bindVertexArray(t.vao)
      const detail = part === 'ornament' || part === 'interior' || part === 'gardens' || part === 'facade-city'
      const reach = detail ? boundary.reach : 1200
      gl.uniform1f(uniforms.reach, reach)
      // Combine neighbouring visible groups to avoid a draw call per cluster.
      let start = -1,
        runs = 0
      for (const group of t.groups) {
        if (visible(group, reach)) {
          if (start < 0) start = group.first
        } else if (start >= 0) {
          sizes[runs] = group.first - start
          offsets[runs++] = start * t.stride
          start = -1
        }
      }
      if (start >= 0) {
        sizes[runs] = t.count - start
        offsets[runs++] = start * t.stride
      }
      if (multi && runs > 1) multi.multiDrawElementsWEBGL(gl.TRIANGLES, sizes, 0, t.type, offsets, 0, runs)
      else for (let i = 0; i < runs; i++) gl.drawElements(gl.TRIANGLES, sizes[i], t.type, offsets[i])
    }
    gl.bindVertexArray(null)
    gl.disable(gl.DEPTH_TEST)
    gl.useProgram(null)
    return refining
  }
  function release() {
    canvas.style.removeProperty('transform')
    canvas.style.removeProperty('background-size')
    for (const tile of tiles.values()) {
      gl.deleteVertexArray(tile.vao)
      for (const buffer of tile.buffers) gl.deleteBuffer(buffer)
    }
    tiles.clear()
    gl.deleteProgram(program)
  }
  signal.addEventListener('abort', release, { once: true })
  return { load, has: (part: Part) => tiles.has(part), draw }
}
