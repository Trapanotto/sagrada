import { frustum, invert, multiply, ortho, perspective, view, type Mat4, type Vec3, cross, normalize } from '../math'
import type { Light } from '../sun'
import type { Tier } from '../quality'
import type { Node, World } from '../world'
import * as S from './shaders'
import { surfaces } from './surfaces'

export interface Camera { eye: Vec3; dir: Vec3; tan: number }
interface Program { id: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }
interface Target { fbo: WebGLFramebuffer; tex: WebGLTexture; w: number; h: number }
interface Sun { fbo: WebGLFramebuffer; depth: WebGLTexture; tint: WebGLTexture; size: number; matrix: Mat4 }

const units = { scan: 0, leaves: 1, glass: 2, shadow: 3, tint: 4, shadowNear: 5, tintNear: 6, mirror: 7, a: 8, b: 9, c: 10, d: 11 }
const bias = new Float32Array([0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1])

export class Renderer {
  tier!: Tier
  width = 0
  height = 0
  scale = 1
  triangles = 0
  calls = 0
  private programs = new Map<string, Program>()
  private current?: Program
  private empty: WebGLVertexArrayObject
  private far?: Sun
  private near?: Sun
  private nearAt: Vec3 = [1e9, 0, 0]
  private nearStale = false // geometry arrived since the near shadows were drawn
  private sunKey = ''
  private farAge = 1e9
  private worldVersion = -1
  private scene?: { fbo: WebGLFramebuffer; colour: WebGLRenderbuffer; z: WebGLRenderbuffer; resolve: Target; depth: WebGLTexture; w: number; h: number }
  private chain: Target[] = []
  private ao: Target[] = []
  private beams: Target[] = []
  private mirror?: Target & { z: WebGLRenderbuffer }
  private textures: Record<'scan' | 'leaves' | 'glass', WebGLTexture | null> = { scan: null, leaves: null, glass: null }
  private list: Node[] = []
  private casters: Node[] = []
  private planes = new Float32Array(24)
  private half: boolean
  private compare = true // shadow maps can be compared in the sampler
  private aniso: EXT_texture_filter_anisotropic | null
  private frame = 0
  slack = 1 // raises the tolerated error while too many triangles are visible

  constructor(readonly gl: WebGL2RenderingContext, private world: World) {
    // Metal only knows the first corner as the source of flat values. Asking for it saves rewriting every index buffer.
    const flat = gl.getExtension('WEBGL_provoking_vertex') as { FIRST_VERTEX_CONVENTION_WEBGL: number; provokingVertexWEBGL(mode: number): void } | null
    flat?.provokingVertexWEBGL(flat.FIRST_VERTEX_CONVENTION_WEBGL)
    this.empty = gl.createVertexArray()!
    this.half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))
    this.aniso = gl.getExtension('EXT_texture_filter_anisotropic')
    this.compare = this.probe()
    // Neutral stand-ins until the pictures arrive.
    this.textures.scan = this.solid(10, [128, 128, 128, 255])
    this.textures.leaves = this.solid(5, [190, 190, 190, 255])
    this.textures.glass = this.solid(2, [150, 150, 150, 255])
  }
  /** Compares one known depth value. The answer must be: lit. */
  private probe() {
    const gl = this.gl, id = gl.createProgram()!
    ;[S.screenVertex, S.probeFragment].forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(id, shader)
    })
    gl.linkProgram(id); gl.useProgram(id)
    const to = this.target(1, 1, gl.RGBA8), depth = gl.createTexture(), out = new Uint8Array(4)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, depth)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, new Uint16Array([65535]))
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR)
    gl.viewport(0, 0, 1, 1)
    this.triangle()
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out)
    gl.deleteTexture(depth); gl.deleteTexture(to.tex); gl.deleteFramebuffer(to.fbo); gl.deleteProgram(id)
    return out[0] > 127
  }

  private fit(tier: Tier): Tier { return tier.effects && !this.half ? { ...tier, effects: false, beams: 0 } : tier }

  setTier(wanted: Tier) {
    const tier = (this.tier = this.fit(wanted))
    this.world.finest = tier.finest
    this.world.memory = tier.memory
    this.dropTargets()
    for (const s of [this.far, this.near]) if (s) { this.gl.deleteFramebuffer(s.fbo); this.gl.deleteTexture(s.depth); this.gl.deleteTexture(s.tint) }
    this.far = this.sunMap(tier.shadow)
    this.near = tier.near ? this.sunMap(2048) : undefined
    this.nearAt = [1e9, 0, 0]
    this.sunKey = ''
  }

  /** Compiles what a tier needs without blocking on each program. The running tier stays in use meanwhile. */
  async warm(wanted: Tier) {
    const tier = this.fit(wanted)
    const names = ['solid', 'leaf', 'glass', 'sky', 'shadow', ...(tier.effects ? ['ao', 'aoBlur', 'beam', 'blur', 'down0', 'down', 'up', 'compose', 'copy'] : [])]
    const khr = this.gl.getExtension('KHR_parallel_shader_compile')
    const pending = names.map((n) => this.compile(n, tier)).filter(Boolean) as { key: string; id: WebGLProgram }[]
    if (khr) while (pending.some((p) => !this.gl.getProgramParameter(p.id, khr.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 8))
    for (const n of names) this.program(n, tier)
  }
  private building = new Map<string, WebGLProgram>()
  private source(name: string, t: Tier): [string, string] {
    const f: S.Features = { hdr: t.effects, taps: t.taps, cascade: t.near, relief: t.relief, gloss: t.gloss, mirror: t.effects, compare: this.compare }
    switch (name) {
      case 'solid': return [S.solidVertex, S.solidFragment(f)]
      case 'leaf': return [S.leafVertex, S.leafFragment(f)]
      case 'glass': return [S.glassVertex, S.glassFragment(f)]
      case 'sky': return [S.screenVertex, S.skyFragment(t.clouds, f.hdr)]
      case 'shadow': return [S.shadowVertex, S.shadowFragment]
      case 'ao': return [S.screenVertex, S.occlusionFragment]
      case 'aoBlur': return [S.screenVertex, S.occlusionBlur]
      case 'beam': return [S.screenVertex, S.beamFragment(t.beams, this.compare)]
      case 'blur': return [S.screenVertex, S.blurFragment]
      case 'down0': return [S.screenVertex, S.downFragment(true)]
      case 'down': return [S.screenVertex, S.downFragment(false)]
      case 'up': return [S.screenVertex, S.upFragment]
      case 'copy': return [S.screenVertex, S.copyFragment]
      default: return [S.screenVertex, S.composeFragment]
    }
  }
  private compile(name: string, tier: Tier) {
    const key = name + tier.name
    if (this.programs.has(key) || this.building.has(key)) return
    const gl = this.gl, id = gl.createProgram()!
    this.source(name, tier).forEach((source, i) => {
      const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(id, shader)
    })
    gl.linkProgram(id)
    this.building.set(key, id)
    return { key, id }
  }
  private program(name: string, tier = this.tier) {
    const key = name + tier.name
    let p = this.programs.get(key)
    if (!p) {
      this.compile(name, tier)
      const gl = this.gl, id = this.building.get(key)!
      this.building.delete(key)
      if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost())
        throw Error(name + ': ' + gl.getProgramInfoLog(id) + gl.getAttachedShaders(id)!.map((s) => gl.getShaderInfoLog(s)).join('\n'))
      const at: Program['at'] = {}
      const n = gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS) || 0
      for (let i = 0; i < n; i++) { const u = gl.getActiveUniform(id, i)!; at[u.name.replace('[0]', '')] = gl.getUniformLocation(id, u.name) }
      p = { id, at }
      this.programs.set(key, p)
      gl.useProgram(id)
      const unit: Record<string, number> = { uScan: units.scan, uLeaves: units.leaves, uGlass: units.glass, uShadow: units.shadow, uTint: units.tint, uShadowNear: units.shadowNear, uTintNear: units.tintNear, uMirror: units.mirror, uSource: units.a, uScene: units.a, uDepth: units.b, uBloom: units.b, uOcclusion: units.c, uBeams: units.d }
      for (const [k, v] of Object.entries(unit)) if (at[k]) gl.uniform1i(at[k], v)
      if (at.uSurface) gl.uniform4fv(at.uSurface, surfaces)
    } else this.gl.useProgram(p.id)
    return (this.current = p)
  }
  private f1(n: string, x: number) { const u = this.current!.at[n]; if (u) this.gl.uniform1f(u, x) }
  private f2(n: string, x: number, y: number) { const u = this.current!.at[n]; if (u) this.gl.uniform2f(u, x, y) }
  private f3(n: string, v: Vec3) { const u = this.current!.at[n]; if (u) this.gl.uniform3f(u, v[0], v[1], v[2]) }
  private f4(n: string, x: number, y: number, z: number, w: number) { const u = this.current!.at[n]; if (u) this.gl.uniform4f(u, x, y, z, w) }
  private m4(n: string, m: Mat4) { const u = this.current!.at[n]; if (u) this.gl.uniformMatrix4fv(u, false, m) }

  // ---- textures
  private solid(layers: number, rgba: number[]) {
    const gl = this.gl, t = gl.createTexture()
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t)
    gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, layers, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(Array.from({ length: layers }, () => rgba).flat()))
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    return t
  }
  /** Replaces a stand-in by a sheet of equally sized pictures. */
  sheet(name: 'scan' | 'leaves' | 'glass', image: ImageBitmap[], alpha = false) {
    const gl = this.gl, t = gl.createTexture(), { width: w, height: h } = image[0]
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, t)
    const mips = Math.floor(Math.log2(Math.max(w, h))) + 1
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, alpha ? Math.min(5, mips) : mips, gl.RGBA8, w, h, image.length)
    image.forEach((b, i) => gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, b))
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (name === 'leaves') { gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE) }
    if (this.aniso && this.tier.relief) gl.texParameterf(gl.TEXTURE_2D_ARRAY, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, this.tier.effects ? 8 : 4)
    gl.deleteTexture(this.textures[name])
    this.textures[name] = t
    this.sunKey = ''
  }

  // ---- render targets
  private texture(w: number, h: number, format: number, filter: number) {
    const gl = this.gl, t = gl.createTexture()!
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h)
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filter)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
    return t
  }
  private target(w: number, h: number, format: number): Target {
    const gl = this.gl, tex = this.texture(w, h, format, gl.LINEAR), fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { fbo, tex, w, h }
  }
  private sunMap(size: number): Sun {
    const gl = this.gl, depth = this.texture(size, size, gl.DEPTH_COMPONENT24, this.compare ? gl.LINEAR : gl.NEAREST)
    if (this.compare) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    const t = this.target(size, size, gl.RGBA8)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0)
    return { fbo: t.fbo, depth, tint: t.tex, size, matrix: new Float32Array(16) }
  }
  private dropTargets() {
    const gl = this.gl, s = this.scene
    if (s) {
      gl.deleteFramebuffer(s.fbo); gl.deleteFramebuffer(s.resolve.fbo); gl.deleteTexture(s.resolve.tex); gl.deleteTexture(s.depth)
      gl.deleteRenderbuffer(s.colour); gl.deleteRenderbuffer(s.z)
    }
    for (const t of [...this.chain, ...this.ao, ...this.beams, ...(this.mirror ? [this.mirror] : [])]) { gl.deleteFramebuffer(t.fbo); gl.deleteTexture(t.tex) }
    if (this.mirror) gl.deleteRenderbuffer(this.mirror.z)
    this.scene = this.mirror = undefined
    this.chain = []; this.ao = []; this.beams = []
  }
  private buildTargets(w: number, h: number) {
    if (this.scene?.w === w && this.scene.h === h) return
    this.dropTargets()
    const gl = this.gl, max = Math.min(this.tier.samples, gl.getParameter(gl.MAX_SAMPLES))
    const buffer = (format: number, ww = w, hh = h, samples = max) => {
      const r = gl.createRenderbuffer()!
      gl.bindRenderbuffer(gl.RENDERBUFFER, r)
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, ww, hh)
      return r
    }
    const resolve = this.target(w, h, gl.RGBA16F), depth = this.texture(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0)
    const fbo = gl.createFramebuffer()!, colour = buffer(gl.RGBA16F), z = buffer(gl.DEPTH_COMPONENT24)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colour)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z)
    this.scene = { fbo, colour, z, resolve, depth, w, h }
    const at = (d: number): [number, number] => [Math.max(1, Math.round(w / d)), Math.max(1, Math.round(h / d))]
    for (let i = 0; i < 6; i++) this.chain.push(this.target(...at(2 << i), gl.RGBA16F))
    this.ao = [0, 1].map(() => this.target(...at(2), gl.RGBA16F))
    this.beams = [0, 1].map(() => this.target(...at(this.tier.beams > 30 ? 2 : 3), gl.RGBA16F))
    const m = at(2), mt = gl.createTexture()!, mf = gl.createFramebuffer()!
    gl.activeTexture(gl.TEXTURE15)
    gl.bindTexture(gl.TEXTURE_2D, mt)
    gl.texStorage2D(gl.TEXTURE_2D, 5, gl.RGBA16F, ...m)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE)
    const mz = buffer(gl.DEPTH_COMPONENT24, m[0], m[1], 0)
    gl.bindFramebuffer(gl.FRAMEBUFFER, mf)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mt, 0)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mz)
    this.mirror = { fbo: mf, tex: mt, z: mz, w: m[0], h: m[1] }
  }

  private bind(unit: number, kind: number, t: WebGLTexture | null) {
    this.gl.activeTexture(this.gl.TEXTURE0 + unit)
    this.gl.bindTexture(kind, t)
  }

  // ---- passes
  private draw(list: Node[], range: 0 | 1 | 2) {
    const gl = this.gl, at = this.current!.at
    for (const n of list) {
      const count = n.ranges[range]
      if (!count) continue
      const first = range === 0 ? 0 : range === 1 ? n.ranges[0] : n.ranges[0] + n.ranges[1]
      gl.uniform4f(at.uNode, n.lo[0], n.lo[1], n.lo[2], n.span)
      if (at.uLevel && range === 0) gl.uniform1f(at.uLevel, n.level)
      gl.bindVertexArray(n.vao)
      gl.drawElements(gl.TRIANGLES, count, n.wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, first * (n.wide ? 4 : 2))
      this.triangles += count / 3
      this.calls++
    }
  }
  private common(l: Light, eye: Vec3, exposure: number, inside: number, time: number, wind: number, m: Mat4) {
    this.m4('uView', m)
    this.f3('uEye', eye); this.f3('uSun', l.sun); this.f3('uSunColour', l.sunColour); this.f3('uSky', l.sky); this.f3('uGround', l.ground)
    this.f3('uEast', l.east); this.f3('uWest', l.west); this.f3('uLamp', l.lamp); this.f3('uZenith', l.zenith); this.f3('uHorizon', l.horizon)
    this.f1('uExposure', exposure); this.f1('uNight', l.night); this.f1('uIndoors', inside); this.f1('uTime', time); this.f1('uWind', wind)
    this.m4('uSunView', this.far!.matrix); this.f1('uTexel', 300 / this.far!.size)
    if (this.near) this.m4('uSunNear', this.near.matrix)
  }

  private shade(sun: Sun, l: Light, centre: Vec3, radius: number, pixels: number) {
    const gl = this.gl
    const up: Vec3 = Math.abs(l.sun[1]) > 0.98 ? [0, 0, 1] : [0, 1, 0]
    const f: Vec3 = [-l.sun[0], -l.sun[1], -l.sun[2]], r = normalize(cross(f, up)), u = cross(r, f)
    // Snap to whole texels, otherwise edges crawl while walking.
    const texel = (2 * radius) / sun.size
    const a = Math.round((r[0] * centre[0] + r[1] * centre[1] + r[2] * centre[2]) / texel) * texel, b = Math.round((u[0] * centre[0] + u[1] * centre[1] + u[2] * centre[2]) / texel) * texel
    const c = f[0] * centre[0] + f[1] * centre[1] + f[2] * centre[2]
    const depth = 330
    const eye: Vec3 = [0, 1, 2].map((i) => r[i] * a + u[i] * b + f[i] * (c - depth)) as Vec3
    const m = multiply(ortho(radius, radius, 0, depth * 2), view(eye, f, up))
    frustum(m, this.planes)
    // Everything between the sun and the visible part casts shadows, seen or not.
    this.world.select(centre, this.planes, 1000, pixels, this.casters, false, false)
    sun.matrix = multiply(bias, m)
    gl.bindFramebuffer(gl.FRAMEBUFFER, sun.fbo)
    gl.viewport(0, 0, sun.size, sun.size)
    this.bind(units.shadow, gl.TEXTURE_2D, null); this.bind(units.tint, gl.TEXTURE_2D, null)
    this.bind(units.shadowNear, gl.TEXTURE_2D, null); this.bind(units.tintNear, gl.TEXTURE_2D, null)
    this.bind(units.leaves, gl.TEXTURE_2D_ARRAY, this.textures.leaves); this.bind(units.glass, gl.TEXTURE_2D_ARRAY, this.textures.glass)
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.disable(gl.CULL_FACE)
    gl.clearColor(1, 1, 1, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 2)
    this.program('shadow')
    const at = this.current!.at
    this.m4('uView', m); this.f3('uEye', l.sun); this.f1('uTime', 0); this.f1('uWind', 0)
    gl.colorMask(false, false, false, false)
    gl.uniform1i(at.uLeaf, 0); gl.uniform1i(at.uPane, 0)
    this.draw(this.casters, 0)
    gl.uniform1i(at.uLeaf, 1)
    this.draw(this.casters, 1)
    // Panes colour the light but do not stop it.
    gl.uniform1i(at.uLeaf, 0); gl.uniform1i(at.uPane, 1)
    gl.colorMask(true, true, true, true); gl.depthMask(false)
    this.draw(this.casters, 2)
    gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL)
  }

  private layers(list: Node[], l: Light, eye: Vec3, exposure: number, inside: number, time: number, wind: number, m: Mat4, w: number, h: number, clip = -99) {
    const gl = this.gl
    this.bind(units.scan, gl.TEXTURE_2D_ARRAY, this.textures.scan); this.bind(units.leaves, gl.TEXTURE_2D_ARRAY, this.textures.leaves); this.bind(units.glass, gl.TEXTURE_2D_ARRAY, this.textures.glass)
    this.bind(units.shadow, gl.TEXTURE_2D, this.far!.depth); this.bind(units.tint, gl.TEXTURE_2D, this.far!.tint)
    if (this.near) { this.bind(units.shadowNear, gl.TEXTURE_2D, this.near.depth); this.bind(units.tintNear, gl.TEXTURE_2D, this.near.tint) }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE)
    for (const [name, range] of [['solid', 0], ['glass', 2], ['leaf', 1]] as const) {
      this.program(name)
      this.common(l, eye, exposure, inside, time, wind, m)
      this.f4('uScreen', w, h, 1 / w, 1 / h)
      this.f1('uClip', clip)
      this.draw(list, range)
    }
    // The sky fills what is left, at the far plane.
    this.program('sky')
    this.common(l, eye, exposure, inside, time, wind, m)
    this.m4('uInverse', invert(m))
    this.triangle()
  }
  private triangle() { this.gl.bindVertexArray(this.empty); this.gl.drawArrays(this.gl.TRIANGLES, 0, 3) }
  private pass(name: string, to: Target | null, source?: WebGLTexture) {
    const gl = this.gl
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null)
    gl.viewport(0, 0, to?.w ?? this.width, to?.h ?? this.height)
    this.program(name)
    if (source) this.bind(units.a, gl.TEXTURE_2D, source)
  }

  /** Refreshes cached shadows. Returns true while a refresh is still outstanding. */
  private shadows(l: Light, cam: Camera, moving: boolean) {
    const key = l.sun.map((x) => x.toFixed(3)).join()
    this.farAge++
    const fresh = key !== this.sunKey
    const grown = this.worldVersion !== this.world.version
    // New geometry arrives many times per second at the start. Collect it.
    if (fresh || (grown && this.farAge > (this.world.busy ? 24 : 2))) {
      this.shade(this.far!, l, [8, 26, -50], 152, this.tier.shadow > 2048 ? 2.2 : 5)
      this.farAge = 0
      this.sunKey = key
      this.worldVersion = this.world.version
      this.nearStale = true
      if (fresh || !moving) this.nearAt = [1e9, 0, 0]
      if (!fresh) return true
    }
    if (this.near) {
      const c: Vec3 = [cam.eye[0] + cam.dir[0] * 13, Math.max(3, cam.eye[1] + 4), cam.eye[2] + cam.dir[2] * 13]
      if (Math.hypot(c[0] - this.nearAt[0], c[1] - this.nearAt[1], c[2] - this.nearAt[2]) > 7 || (this.nearStale && !moving)) {
        this.shade(this.near, l, c, 27, this.tier.effects ? 3 : 7)
        this.nearAt = c
        this.nearStale = false
      }
    }
    return grown || (!!this.near && this.nearStale)
  }

  render(cam: Camera, l: Light, exposure: number, inside: number, time: number, wind: number, moving: boolean) {
    const gl = this.gl, t = this.tier
    if (gl.isContextLost()) return false
    this.frame++
    this.triangles = this.calls = 0
    const stale = this.shadows(l, cam, moving)
    this.triangles = this.calls = 0
    const { width, height } = this
    const aspect = width / height
    const projection = perspective(cam.tan, aspect, 0.08, 1400)
    const m = multiply(projection, view(cam.eye, cam.dir))
    frustum(m, this.planes)
    this.world.look(cam.eye)
    const w = Math.max(1, Math.round(width * this.scale)), h = Math.max(1, Math.round(height * this.scale))
    const focal = h / (2 * cam.tan)
    // Keep within the triangle budget by coarser choices, not by missing parts. Settled before anything is requested.
    const budget = (slack: number) => this.world.count(cam.eye, this.planes, focal, t.error * slack) <= t.triangles
    if (budget(this.slack)) { if (this.slack > 1 && budget(this.slack / 1.12)) this.slack = Math.max(1, this.slack / 1.03) }
    else while (this.slack < 5 && !budget(this.slack)) this.slack *= 1.08
    this.world.select(cam.eye, this.planes, focal, t.error * this.slack, this.list)
    const e = cam.eye
    this.list.sort((a, b) => near(a, e) - near(b, e))

    if (!t.effects) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, width, height)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      this.layers(this.list, l, cam.eye, exposure, inside, time, wind, m, width, height)
      gl.bindVertexArray(null)
      return stale
    }

    this.buildTargets(width, height)
    const s = this.scene!, used2: [number, number] = [w / width, h / height]
    if (inside > 0.01 && cam.eye[1] < 14 && cam.eye[1] > 0) {
      // The polished floor: draw the nave once more from below the pavement.
      const mt = this.mirror!, flip: Vec3 = [cam.eye[0], -cam.eye[1] + 0.02, cam.eye[2]]
      const v = view(cam.eye, cam.dir), r = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0.02, 0, 1])
      const mm = multiply(multiply(projection, v), r)
      frustum(mm, this.planes)
      const list: Node[] = []
      this.world.select(cam.eye, this.planes, focal / 2, t.error * 5, list, false)
      gl.bindFramebuffer(gl.FRAMEBUFFER, mt.fbo)
      gl.viewport(0, 0, mt.w, mt.h)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      this.bind(units.mirror, gl.TEXTURE_2D, null)
      this.layers(list.filter((n) => n.box[4] > 0.35), l, flip, exposure, inside, time, wind, mm, mt.w, mt.h, 0.03)
      this.bind(units.mirror, gl.TEXTURE_2D, mt.tex)
      gl.generateMipmap(gl.TEXTURE_2D)
    } else this.bind(units.mirror, gl.TEXTURE_2D, this.mirror!.tex)
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fbo)
    gl.viewport(0, 0, w, h)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    this.layers(this.list, l, cam.eye, exposure, inside, time, wind, m, w, h)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.fbo)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.resolve.fbo)
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST)
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT])
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false)

    this.pass('ao', this.ao[0])
    this.bind(units.b, gl.TEXTURE_2D, s.depth)
    const n = 0.08, f = 1400
    this.f4('uLens', cam.tan * aspect, cam.tan, -(f + n) / (f - n), (-2 * f * n) / (f - n))
    this.f2('uUsed', ...used2); this.f2('uSize', this.ao[0].w, this.ao[0].h)
    this.triangle()
    this.pass('aoBlur', this.ao[1], this.ao[0].tex); this.f2('uStep', 1 / this.ao[0].w, 0); this.triangle()
    this.pass('aoBlur', this.ao[0], this.ao[1].tex); this.f2('uStep', 0, 1 / this.ao[0].h); this.triangle()

    this.pass('beam', this.beams[0])
    this.bind(units.b, gl.TEXTURE_2D, s.depth)
    this.common(l, cam.eye, exposure, inside, time, wind, m)
    this.m4('uInverse', invert(m)); this.f2('uUsed', ...used2)
    this.triangle()
    this.pass('blur', this.beams[1], this.beams[0].tex); this.f2('uStep', 1 / this.beams[0].w, 0); this.triangle()
    this.pass('blur', this.beams[0], this.beams[1].tex); this.f2('uStep', 0, 1 / this.beams[0].h); this.triangle()

    for (let i = 0; i < this.chain.length; i++) {
      const from = i ? this.chain[i - 1] : s.resolve
      this.pass(i ? 'down' : 'down0', this.chain[i], from.tex)
      this.f2('uStep', 1 / from.w, 1 / from.h); this.f1('uExposure', exposure)
      if (i) this.f2('uUsed', 1, 1)
      else this.f2('uUsed', ...used2)
      this.triangle()
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
    for (let i = this.chain.length - 1; i > 0; i--) {
      this.pass('up', this.chain[i - 1], this.chain[i].tex)
      this.f2('uStep', 1 / this.chain[i].w, 1 / this.chain[i].h)
      this.triangle()
    }
    gl.disable(gl.BLEND)
    this.pass('compose', null, s.resolve.tex)
    this.bind(units.b, gl.TEXTURE_2D, this.chain[0].tex); this.bind(units.c, gl.TEXTURE_2D, this.ao[0].tex); this.bind(units.d, gl.TEXTURE_2D, this.beams[0].tex)
    this.common(l, cam.eye, exposure, inside, time, wind, m)
    this.f2('uUsed', ...used2); this.f2('uTexelSize', 1 / width, 1 / height); this.f1('uAspect', aspect)
    this.triangle()
    gl.depthMask(true)
    gl.bindVertexArray(null)
    return stale
  }
}
function near(n: Node, e: Vec3) {
  const b = n.box
  return Math.hypot(Math.max(b[0] - e[0], 0, e[0] - b[3]), Math.max(b[1] - e[1], 0, e[1] - b[4]), Math.max(b[2] - e[2], 0, e[2] - b[5]))
}
