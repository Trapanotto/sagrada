import { program, unbound } from './device'

/** Reflection levels, from a mirror to fully rough. The shader knows this number as well. */
const levels = 6
const width = 512,
  height = 256
const small = 32

/**
 * Light from the picture of the sky. The same sky that is drawn behind the city
 * is painted onto a chart, once for each time of day. From it come the blurred
 * reflections and nine numbers per colour that describe the diffuse light.
 */
export function skylight(gl: WebGL2RenderingContext, prefilter: ReturnType<typeof program>, hdr: boolean) {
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
  const attach = (t: WebGLTexture, level: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, level)
    gl.viewport(0, 0, width >> level, height >> level)
  }
  const harmonics = new Float32Array(27)
  return {
    map: blurred,
    harmonics,
    /** `paint` draws the sky as a chart into the bound framebuffer. */
    bake(paint: () => void, fullscreen: () => void) {
      attach(raw, 0)
      paint()
      unbound()
      gl.bindTexture(gl.TEXTURE_2D, raw)
      gl.generateMipmap(gl.TEXTURE_2D)
      prefilter.use()
      prefilter.float('texels', width * height)
      for (let i = 0; i < levels; i++) {
        attach(blurred, i)
        prefilter.sampler('sky', 0, raw)
        prefilter.float('rough', i / (levels - 1))
        fullscreen()
      }
      // Project a small copy onto the first nine spherical harmonics.
      const level = Math.log2(width / small)
      attach(raw, level)
      const w = small,
        h = small / 2
      const pixels = new Float32Array(w * h * 4)
      if (hdr) gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, pixels)
      else {
        const bytes = new Uint8Array(w * h * 4)
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
        bytes.forEach((v, i) => (pixels[i] = v / 255))
      }
      harmonics.set(project(pixels, w, h))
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
