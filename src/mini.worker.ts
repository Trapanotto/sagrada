// A depth buffer and orthographic projection keep the miniature independent
// of the large WebGL context, even while that context compiles shaders.
let canvas: OffscreenCanvas
let ctx: OffscreenCanvasRenderingContext2D
let frame: ImageData
let depth: Float32Array
let points: Int16Array | undefined
let stride = 2
let yaw = 0.88, tilt = 0.36, zoom = 1
let base = ''
let fine = false
let refining = false
let detail: AbortController | undefined

async function load(level: number) {
  const response = await fetch(base + 'mini-' + level + '.gzbin', { priority: level ? 'low' : 'high', signal: level ? detail?.signal : undefined })
  if (!response.ok || !response.body) throw Error('Missing miniature')
  const raw = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  if (!raw.byteLength || raw.byteLength > 1200000) throw Error('Invalid miniature')
  const bytes = new Uint8Array(raw)
  const coords = new Int16Array(2 * bytes.length)
  let key = 0, n = 0
  for (let i = 0; i < bytes.length;) {
    let shift = 0, b
    do {
      if (shift > 21 || i >= bytes.length) throw Error('Invalid position')
      b = bytes[i++]
      key += (b & 127) << shift
      shift += 7
    } while (b & 128)
    if (key >= 352 * 65536 || i >= bytes.length || bytes[i] > 31) throw Error('Invalid cell')
    coords[n++] = (key & 255) - 128
    coords[n++] = (key >> 16) - 156
    coords[n++] = ((key >> 8) & 255) - 128
    coords[n++] = bytes[i++]
  }
  points = coords.subarray(0, n)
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
  if (!points) return
  const { width: w, height: h } = canvas
  const pixels = frame.data
  pixels.fill(0)
  depth.fill(-Infinity)
  const scale = zoom * Math.min(w / 335, h / 406)
  const s = Math.sin(yaw), c = Math.cos(yaw), a = Math.sin(tilt), b = Math.cos(tilt)
  const radius = Math.max(0.85, stride * scale * 0.82)
  for (let i = 0; i < points.length; i += 4) {
    const x = points[i], y = points[i+1], z = points[i+2]
    const d = x*s + z*c
    const u = w/2 + (x*c - z*s)*scale
    const v = h/2 - (y*b - d*a)*scale
    const distance = d*b + y*a
    const light = Math.min(255, 24 + 0.25 * points[i+3] ** 2)
    const left = Math.max(0, Math.ceil(u-radius)), right = Math.min(w-1, Math.floor(u+radius))
    const bottom = Math.min(h-1, Math.floor(v+radius))
    for (let row = Math.max(0, Math.ceil(v-radius)); row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        const k = row*w+col
        if (distance <= depth[k]) continue
        depth[k] = distance
        pixels[k*4] = light
        pixels[k*4+1] = light*0.86
        pixels[k*4+2] = light*0.66
        pixels[k*4+3] = 255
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
    void load(0).catch(() => postMessage({ failed: true }))
  }
  if (data.width) {
    canvas.width = data.width
    canvas.height = data.height
    frame = ctx.createImageData(canvas.width, canvas.height)
    depth = new Float32Array(canvas.width*canvas.height)
  }
  if (data.yaw !== undefined) {
    yaw = data.yaw
    tilt = data.tilt
    zoom = data.zoom
  }
  if (data.fine !== undefined) {
    fine = data.fine
    refine()
  }
  draw()
}
export {}
