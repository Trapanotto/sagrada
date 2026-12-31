// A depth buffer and orthographic projection keep the miniature independent
// of the large WebGL context, even while that context compiles shaders.
let canvas: OffscreenCanvas
let ctx: OffscreenCanvasRenderingContext2D
let frame: ImageData
let depth: Float32Array
let points: Uint32Array | undefined
let pixels: Uint32Array
// Use the same clamping and native byte order as ImageData for each colour.
const tones = new Uint8ClampedArray(32 * 4)
for (let i = 0; i < 32; i++) {
  const value = Math.min(255, 24 + 0.25 * i ** 2)
  tones.set([value, value * 0.86, value * 0.66, 255], i * 4)
}
const palette = new Uint32Array(tones.buffer)
let stride = 2
let yaw = 0.88, tilt = 0.36, zoom = 1
let base = ''
let fine = false
let refining = false
let detail: AbortController | undefined

async function load(level: number, preview?: ArrayBuffer) {
  const response = preview ? new Response(preview) : await fetch(base + 'mini-v2-' + level + '.gzbin', { priority: level ? 'low' : 'high', signal: level ? detail?.signal : undefined })
  if (!response.ok || !response.body) throw Error('Missing miniature')
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (raw.byteLength < 6 || raw.byteLength > 1200000) throw Error('Invalid miniature')
  const bytes = new Uint8Array(raw)
  // Point count, variable-length position deltas, then one light per point.
  const count = new DataView(raw).getUint32(0, true)
  const lights = bytes.length - count
  if (!count || lights < 4 + count) throw Error('Invalid point count')
  const coords = new Uint32Array(count)
  let key = 0, i = 4
  for (let n = 0; n < count; n++) {
    let shift = 0, b
    do {
      if (shift > 21 || i >= lights) throw Error('Invalid position')
      b = bytes[i++]
      key += (b & 127) << shift
      shift += 7
    } while (b & 128)
    const light = bytes[lights + n]
    if (key >= 352 * 65536 || light > 31) throw Error('Invalid cell')
    // x and z use eight bits each, height nine, and light five.
    coords[n] = key | (light << 25)
  }
  if (i !== lights) throw Error('Extra position data')
  points = coords
  stride = level ? 1 : 2
  draw()
  postMessage({ level })
  refine()
}

function refine() {
  if (!fine) {
    detail?.abort()
    return
  }
  if (!points || refining || stride === 1) return
  detail = new AbortController()
  refining = true
  // A lost second layer must not remove the working first layer.
  void load(1).catch(() => {
    if (detail?.signal.aborted) {
      refining = false
      refine()
    }
  })
}

function draw() {
  if (!points || !frame) return
  const { width: w, height: h } = canvas
  pixels.fill(0)
  depth.fill(-Infinity)
  const scale = zoom * Math.min(w / 335, h / 406)
  const s = Math.sin(yaw), c = Math.cos(yaw), a = Math.sin(tilt), b = Math.cos(tilt)
  const radius = Math.max(0.85, stride * scale * 0.82)
  for (let i = 0; i < points.length; i++) {
    const cell = points[i]
    const x = (cell & 255) - 128, y = ((cell >>> 16) & 511) - 156, z = ((cell >>> 8) & 255) - 128
    const d = x*s + z*c
    const u = w/2 + (x*c - z*s)*scale
    const v = h/2 - (y*b - d*a)*scale
    const distance = d*b + y*a
    const color = palette[cell >>> 25]
    const left = Math.max(0, Math.ceil(u-radius)), right = Math.min(w-1, Math.floor(u+radius))
    const top = Math.max(0, Math.ceil(v-radius)), bottom = Math.min(h-1, Math.floor(v+radius))
    if (left > right || top > bottom) continue
    // Walk contiguous pixel spans. Most points cover only a few columns.
    const width = right - left + 1
    for (let start = top*w + left, end = bottom*w + left; start <= end; start += w) {
      for (let k = start; k < start + width; k++) {
        if (distance <= depth[k]) continue
        depth[k] = distance
        pixels[k] = color
      }
    }
  }
  ctx.putImageData(frame, 0, 0)
}
self.onmessage = ({ data }) => {
  if (data.canvas) {
    canvas = data.canvas
    ctx = canvas.getContext('2d')!
    base = data.base
  }
  if (data.preview || (data.canvas && !data.preloaded)) {
    void load(0, data.preview).catch(() => postMessage({ failed: true }))
  }
  let changed = false
  if (data.width && data.height && (!frame || data.width !== canvas.width || data.height !== canvas.height)) {
    changed = true
    canvas.width = data.width
    canvas.height = data.height
    frame = ctx.createImageData(canvas.width, canvas.height)
    pixels = new Uint32Array(frame.data.buffer)
    depth = new Float32Array(canvas.width * canvas.height)
  }
  if (data.yaw !== undefined && (yaw !== data.yaw || tilt !== data.tilt || zoom !== data.zoom)) {
    changed = true
    yaw = data.yaw
    tilt = data.tilt
    zoom = data.zoom
  }
  if (data.fine !== undefined) {
    fine = data.fine
    refine()
  }
  if (changed) draw()
  if (data.yaw !== undefined) postMessage({ drawn: true })
}
export {}
