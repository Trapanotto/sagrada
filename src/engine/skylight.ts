import { program, unbound } from './device'

/** Reflection levels, from a mirror to fully rough. The shader knows this number as well. */
const levels = 6
const small = 32

/** Decode one IEEE-754 binary16 value into a JS number. */
function halfToFloat(h: number): number {
  const s = (h & 0x8000) >> 15
  const e = (h & 0x7c00) >> 10
  const f = h & 0x03ff
  if (e === 0) return (s ? -1 : 1) * 2 ** -14 * (f / 1024)
  if (e === 31) return f ? NaN : (s ? -1 : 1) * Infinity
  return (s ? -1 : 1) * 2 ** (e - 15) * (1 + f / 1024)
}

/**
 * Light from the picture of the sky. The same sky that is drawn behind the city
 * is painted onto a chart, once for each time of day. From it come the blurred
 * reflections and nine numbers per colour that describe the diffuse light.
 */
export function skylight(gl: WebGL2RenderingContext, prefilter: ReturnType<typeof program>, hdr: boolean, width: 256 | 512) {
  const height = width / 2
  const fbo = gl.createFramebuffer()!
  const chart = (count: number) => {
    const t = gl.createTexture()!
    unbound()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, count, hdr ? gl.RGBA16F : gl.RGBA8, width, height)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return t
  }
  const raw = chart(Math.log2(width) + 1),
    blurred = chart(levels)
  const attach = (t: WebGLTexture, level: number, w = width >> level, h = height >> level) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, level)
    gl.viewport(0, 0, w, h)
  }
  const w = small,
    h = small / 2,
    count = w * h * 4
  const floatColor = !!gl.getExtension('EXT_color_buffer_float')
  attach(raw, 0)
  const implFormat = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT)
  const implType = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  let readType: number
  let staging: Float32Array | Uint16Array | Uint8Array
  let fallback: WebGLTexture | null = null
  if (hdr && (floatColor || (implFormat === gl.RGBA && implType === gl.FLOAT))) {
    readType = gl.FLOAT
    staging = new Float32Array(count)
  } else if (hdr && implFormat === gl.RGBA && implType === gl.HALF_FLOAT) {
    readType = gl.HALF_FLOAT
    staging = new Uint16Array(count)
  } else {
    readType = gl.UNSIGNED_BYTE
    staging = new Uint8Array(count)
    if (hdr) {
      fallback = gl.createTexture()!
      unbound()
      gl.bindTexture(gl.TEXTURE_2D, fallback)
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    }
  }
  const pixels = new Float32Array(count)
  const pbo = gl.createBuffer()!
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo)
  gl.bufferData(gl.PIXEL_PACK_BUFFER, staging.byteLength, gl.STREAM_READ)
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
  let pending: WebGLSync | null = null
  const harmonics = new Float32Array(27)
  function decode() {
    if (staging instanceof Float32Array) pixels.set(staging)
    else if (staging instanceof Uint16Array)
      for (let i = 0; i < count; i++) pixels[i] = halfToFloat(staging[i])
    else for (let i = 0; i < count; i++) pixels[i] = staging[i] / 255
    harmonics.set(project(pixels, w, h))
  }
  function poll() {
    if (!pending) return false
    const status = gl.clientWaitSync(pending, 0, 0)
    if (status === gl.TIMEOUT_EXPIRED) return false
    gl.deleteSync(pending)
    pending = null
    if (status === gl.WAIT_FAILED) return false
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo)
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, staging)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
    decode()
    return true
  }
  return {
    map: blurred,
    harmonics,
    poll,
    /** `paint` draws the sky as a chart into the bound framebuffer. */
    bake(paint: () => void, fullscreen: () => void, defer = false) {
      attach(raw, 0)
      paint()
      unbound()
      gl.bindTexture(gl.TEXTURE_2D, raw)
      gl.generateMipmap(gl.TEXTURE_2D)
      // Project a small copy onto the first nine spherical harmonics.
      if (fallback) {
        attach(fallback, 0, w, h)
        paint()
      } else {
        attach(raw, Math.log2(width / small))
      }
      if (defer) {
        poll()
        if (pending) {
          gl.deleteSync(pending)
          pending = null
        }
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo)
        gl.readPixels(0, 0, w, h, gl.RGBA, readType, 0)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
        pending = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      } else {
        if (pending) {
          gl.deleteSync(pending)
          pending = null
        }
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
        gl.readPixels(0, 0, w, h, gl.RGBA, readType, staging)
        decode()
      }
      // Keep the synchronous diffuse readback ahead of the expensive GGX
      // convolution so the GPU can filter while the CPU prepares shadows.
      prefilter.use()
      prefilter.float('texels', width * height)
      for (let i = 0; i < levels; i++) {
        attach(blurred, i)
        prefilter.sampler('sky', 0, raw)
        prefilter.float('rough', i / (levels - 1))
        fullscreen()
      }
    },
  }
}

/** Irradiance divided by pi, ready to be multiplied by an albedo. */
export function project(pixels: Float32Array, w: number, h: number) {
  const out = new Float64Array(27)
  for (let j = 0; j < h; j++) {
    const low = Math.sin((j / h - 0.5) * Math.PI),
      high = Math.sin(((j + 1) / h - 0.5) * Math.PI)
    const solid = ((high - low) * 2 * Math.PI) / w
    const y = (low + high) / 2,
      c = Math.sqrt(1 - y * y)
    for (let i = 0; i < w; i++) {
      const a = ((i + 0.5) / w - 0.5) * 2 * Math.PI
      const basis = harmonic(Math.cos(a) * c, y, Math.sin(a) * c)
      for (let k = 0; k < 9; k++)
        for (let n = 0; n < 3; n++)
          out[k * 3 + n] += pixels[(j * w + i) * 4 + n] * basis[k] * solid * (k ? (k < 4 ? 2 / 3 : 1 / 4) : 1)
    }
  }
  return out
}
export const harmonic = (x: number, y: number, z: number) => [
  0.282095,
  0.488603 * y,
  0.488603 * z,
  0.488603 * x,
  1.092548 * x * y,
  1.092548 * y * z,
  0.315392 * (3 * z * z - 1),
  1.092548 * x * z,
  0.546274 * (x * x - y * y),
]
