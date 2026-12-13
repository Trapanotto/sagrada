import type { Ground, Point, Obstacle } from './ground'
import { coast, terrain, extent, north, quay, onLand } from './land'
import { cityStarts } from './route'
import { landingPoint } from './teleport'
import './atlas.css'

type Marker = [string, string, number, number]
const markers: Marker[] = [
  ['#platz', 'Sagrada Família', 64, -60],
  ...Object.entries(cityStarts).map(([hash, [name, x, z]]): Marker => [hash, name, x, z]),
]
const labels = ['Sagrada Família', 'Eixample', 'Glòries', 'Strand', 'Hafen', 'Hügel']
const byId = (id: string) => document.getElementById(id)!
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// Shaded relief is computed once, from the same ridges that surround the city.
// Roads and footprints stay vector sharp at every zoom.
function relief() {
  const canvas = document.createElement('canvas')
  canvas.width = 1000
  canvas.height = 760
  const c = canvas.getContext('2d')!
  const img = c.createImageData(canvas.width, canvas.height)
  const prev = new Float32Array(canvas.width)
  for (let j = 0; j < canvas.height; j++) {
    let west = 0
    for (let i = 0; i < canvas.width; i++) {
      const x = i * 16 - extent,
        z = j * 16 - north
      const h = Math.max(0, terrain(x, z))
      const t = clamp(h / 50, 0, 1)
      const sun = clamp((west + prev[i] - 2 * h) * 0.29, -9, 12)
      const line = h > 48 && h % 48 < 3 ? 0.94 : 1
      const k = (j * canvas.width + i) * 4
      const shade = (sun + Math.min(19, h * 0.04)) * t
      img.data[k] = (43 + shade - 7 * t) * line
      img.data[k + 1] = (44 + shade + 8 * t) * line
      img.data[k + 2] = (38 + shade + 2 * t) * line
      img.data[k + 3] = 255
      prev[i] = west = h
    }
  }
  c.putImageData(img, 0, 0)
  // Generalise sub-block terrain detail for the overview, keeping the
  // coast and individual building outlines sharp in the vector pass.
  const relief = document.createElement('canvas')
  relief.width = canvas.width
  relief.height = canvas.height
  const layer = relief.getContext('2d')!
  layer.filter = 'blur(3px)'
  layer.drawImage(canvas, 0, 0)
  return relief
}

export function atlas(ground: Ground, jump: (p: Point, hash?: string) => void) {
  const canvas = byId('city-map') as HTMLCanvasElement
  const ctx = canvas.getContext('2d')!
  const note = byId('map-note')
  const preview = byId('landing-preview')
  let hill: HTMLCanvasElement | undefined
  let x = 0,
    z = 0,
    scale = 1,
    w = 0,
    h = 0,
    eyeX = 0,
    eyeZ = 0,
    yaw = 0
  let raf = 0,
    keys = false
  let drag: { px: number; pz: number; cx: number; cz: number; moved: boolean } | undefined
  let hits: { x: number; y: number; w: number; hash: string; u: number; v: number; a: number; b: number }[] =
    []
  const toMap = (a: number, b: number): Point => [w / 2 + (a - x) * scale, h / 2 + (b - z) * scale]
  const toWorld = (a: number, b: number): Point => [x + (a - w / 2) / scale, z + (b - h / 2) / scale]
  const marker = (a: number, b: number) =>
    hits.find((p) => a >= p.x && a <= p.x + p.w && Math.abs(b - p.y) < 13) ??
    hits
      .filter((p) => Math.hypot(a - p.a, b - p.b) < 9)
      .sort((l, r) => Math.hypot(a - l.a, b - l.b) - Math.hypot(a - r.a, b - r.b))[0]
  const fit = () => Math.min(w / 12100, h / 8680)
  function redraw() {
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        if (!byId('atlas').hidden) paint()
      })
  }
  function size() {
    const bounds = canvas.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const rel = scale / fit()
    w = bounds.width
    h = bounds.height
    if (Number.isFinite(rel)) scale = fit() * rel
    const dpr = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    redraw()
  }
  function overview() {
    x = 0
    z = -580
    scale = fit()
    redraw()
  }
  function center() {
    x = clamp(eyeX, -extent, extent)
    z = clamp(eyeZ, -north, 3900)
    scale = Math.min(w, h) / 580
    redraw()
  }
  function zoom(factor: number, a = w / 2, b = h / 2) {
    preview.hidden = true
    const [u, v] = toWorld(a, b)
    scale = clamp(scale * factor, fit() * 0.61, Math.max(3, Math.min(w, h) / 60))
    x = u - (a - w / 2) / scale
    z = v - (b - h / 2) / scale
    redraw()
  }
  function block({ box: [l, r, t, b], outline }: Obstacle) {
    if (!outline) {
      ctx.rect(l, t, r - l, b - t)
      return
    }
    ctx.moveTo(...outline[0])
    for (let i = 1; i < outline.length; i++) ctx.lineTo(...outline[i])
    ctx.closePath()
  }
  function paint() {
    hill ??= relief()
    x = clamp(x, -extent, extent)
    z = clamp(z, -north, 4000)
    const sea = ctx.createLinearGradient(0, 0, 0, h)
    sea.addColorStop(0, '#24484b')
    sea.addColorStop(1, '#102f39')
    ctx.fillStyle = '#1c211f'
    ctx.fillRect(0, 0, w, h)
    ctx.beginPath()
    for (let i = -h; i < w; i += 9) {
      ctx.moveTo(i, 0)
      ctx.lineTo(i + h, h)
    }
    ctx.lineWidth = 0.7
    ctx.strokeStyle = '#fff1cf12'
    ctx.stroke()
    ctx.fillStyle = sea
    ctx.fillRect(
      w / 2 + (-extent - x) * scale,
      h / 2 + (-north - z) * scale,
      extent * 2 * scale,
      (north + 4600) * scale,
    )
    ctx.save()
    ctx.translate(w / 2 - x * scale, h / 2 - z * scale)
    ctx.scale(scale, scale)
    const radius = Math.max(w, h) / scale / 2
    ctx.beginPath()
    ctx.moveTo(-extent, coast(-extent))
    for (let u = -extent + 16; u <= extent; u += 16) ctx.lineTo(u, coast(u))
    ctx.strokeStyle = '#a39571'
    ctx.lineWidth = Math.max(3, 1.25 / scale)
    ctx.stroke()
    ctx.lineTo(extent, -north)
    ctx.lineTo(-extent, -north)
    ctx.closePath()
    ctx.fillStyle = '#37372f'
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(hill, -extent, -north, 2 * extent, 12160)
    ctx.restore()
    ctx.save()
    ctx.translate(quay.x, quay.z)
    ctx.rotate(quay.yaw)
    ctx.fillStyle = '#645846'
    ctx.fillRect(-quay.w, -quay.d, quay.w * 2, quay.d * 2)
    ctx.restore()
    const near = scale > 0.37
    const all = near ? ground.nearby(x, z, radius) : ground.buildings
    const visible = []
    for (const o of all) {
      const [l, r, t, b] = o.box
      if (r < x - radius || l > x + radius || t > z + radius || b < z - radius) continue
      if (o.tree || o.vehicle) continue
      if ((r - l) * (b - t) * scale * scale < 1.3) continue
      visible.push(o)
    }
    ctx.beginPath()
    for (const o of visible) block(o)
    ctx.fillStyle = '#a29275'
    ctx.fill()
    ctx.lineWidth = Math.min(0.62 / scale, 1.8)
    ctx.strokeStyle = '#695c49'
    ctx.stroke()
    ctx.beginPath()
    for (const { facade: f, outline } of visible) {
      if (!f || !outline || outline.length < 5) continue
      ctx.moveTo(...outline[0])
      for (let i = 1; i < outline.length; i++) ctx.lineTo(...outline[i])
      ctx.closePath()
    }
    ctx.fillStyle = '#aa8969'
    ctx.fill()
    // Separate the individual street lots and the internal patios.
    for (const { facade: f, outline } of visible) {
      if (!f || !outline || outline.length < 5) continue
      const cx = outline.reduce((s, p) => s + p[0], 0) / outline.length
      const cz = outline.reduce((s, p) => s + p[1], 0) / outline.length
      const inner = ([a, b]: Point): Point => [cx + (a - cx) * 0.46, cz + (b - cz) * 0.46]
      ctx.beginPath()
      ctx.moveTo(...inner(outline[0]))
      for (let i = 1; i < outline.length; i++) ctx.lineTo(...inner(outline[i]))
      ctx.closePath()
      ctx.fillStyle = '#554d3c'
      ctx.fill()
      if (near && f.lots) {
        ctx.beginPath()
        for (const lot of f.lots) {
          ctx.moveTo(...lot.a)
          ctx.lineTo(...inner(lot.a))
        }
        ctx.strokeStyle = '#766149'
        ctx.stroke()
      }
    }
    if (near) {
      ctx.fillStyle = '#4d633f'
      for (const o of all)
        if (o.tree) {
          const [l, r, t, b] = o.box
          ctx.beginPath()
          ctx.arc((l + r) / 2, (t + b) / 2, o.tree.radius * 0.85, 0, 2 * Math.PI)
          ctx.fill()
        }
    }
    ctx.fillStyle = '#516241'
    for (const a of [-91, 56]) ctx.fillRect(a, -100, 37, 80)
    ctx.fillStyle = '#275357'
    ctx.beginPath()
    ctx.ellipse(82, -60, 12, 18, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#e8bc77'
    ctx.fillRect(-22, -89, 44, 89)
    ctx.fillRect(-30, -75, 60, 30)
    ctx.restore()
    ctx.fillStyle = '#17201dcc'
    const west = toMap(-extent, 0)[0],
      east = toMap(extent, 0)[0]
    if (west > 0) ctx.fillRect(0, 0, west, h)
    if (east < w) ctx.fillRect(east, 0, w - east, h)
    if (scale < 0.3) {
      ctx.fillStyle = '#e8dcc381'
      ctx.textAlign = 'center'
      ctx.font = 'italic 16px Georgia'
      for (const [u, v, name] of [
        [-2970, -3390, 'Collserola'],
        [2520, 3480, 'Mediterrani'],
      ] as const) {
        const [a, b] = toMap(u, v)
        ctx.fillText(name, a, b)
      }
    }
    hits = []
    ctx.font = '600 12px system-ui'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    for (const [i, [hash, , u, v]] of markers.entries()) {
      const [a, b] = toMap(u, v)
      if (a < 0 || a > w || b < 0 || b > h) continue
      const text = labels[i],
        length = ctx.measureText(text).width + 20
      const left = i === 4 || i === 1 || a + length + 20 > w
      const l = a + (left ? -length - 10 : 10)
      const y = b + (i === 1 ? -27 : i === 3 ? 13 : 0)
      if (hits.some((t) => Math.abs(t.y - y) < 25 && l < t.x + t.w && l + length > t.x)) continue
      ctx.beginPath()
      ctx.moveTo(a, b)
      ctx.lineTo(left ? l + length : l, y)
      ctx.strokeStyle = '#f5ce8a'
      ctx.lineWidth = 1.35
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(a, b, 4.5, 0, 2 * Math.PI)
      ctx.fillStyle = '#ffd388'
      ctx.fill()
      ctx.strokeStyle = '#291e13'
      ctx.stroke()
      ctx.beginPath()
      ctx.roundRect(l, y - 12, length, 24, 7)
      ctx.fillStyle = i === 0 ? '#f6d592' : '#191817ef'
      ctx.fill()
      ctx.fillStyle = i === 0 ? '#2d2416' : '#fff4dc'
      ctx.fillText(text, l + 10, y)
      hits.push({ x: l, y, w: length, hash, u, v, a, b })
    }
    const [a, b] = toMap(eyeX, eyeZ)
    ctx.save()
    ctx.translate(a, b)
    ctx.rotate(-yaw)
    ctx.fillStyle = '#69d5f65e'
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.arc(0, 0, 32, -2.15, -0.99)
    ctx.fill()
    ctx.fillStyle = '#59c9ec'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, 5.5, 0, 2 * Math.PI)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    const unit = 10 ** Math.floor(Math.log10(106 / scale))
    const m = [5, 2, 1].find((n) => unit * n * scale <= 106)! * unit
    ctx.fillStyle = '#121718d9'
    ctx.beginPath()
    ctx.roundRect(11, h - 48, m * scale + 26, 37, 6)
    ctx.fill()
    ctx.fillStyle = '#fff4dc'
    ctx.font = '11px system-ui'
    ctx.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', 24, h - 35)
    ctx.strokeStyle = '#fff4dc'
    ctx.beginPath()
    ctx.moveTo(24, h - 24)
    ctx.lineTo(24, h - 21)
    ctx.lineTo(24 + m * scale, h - 21)
    ctx.lineTo(24 + m * scale, h - 24)
    ctx.stroke()
    if (keys) {
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(w / 2, h / 2, 9, 0, 2 * Math.PI)
      ctx.stroke()
    }
  }
  function select(a: number, b: number, keyboard = false) {
    const hit = !keyboard && marker(a, b)
    if (hit) {
      jump([hit.u, hit.v], hit.hash)
      return
    }
    const p = landingPoint(ground, ...toWorld(a, b))
    if (p) jump(p)
    else {
      note.hidden = false
      note.textContent = 'Wähle eine freie Stelle an Land.'
    }
  }
  function bind(id: string, fn: () => void) {
    byId(id).onclick = () => {
      note.hidden = true
      preview.hidden = true
      fn()
    }
  }
  bind('fit-city', overview)
  bind('locate', center)
  bind('zoom-in', () => zoom(2))
  bind('zoom-out', () => zoom(0.5))
  for (const [hash, name, u, v] of markers) {
    const button = document.createElement('button')
    button.textContent = name
    button.onclick = () => jump([u, v], hash)
    byId('map-destinations').append(button)
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    keys = false
    preview.hidden = true
    canvas.setPointerCapture(e.pointerId)
    drag = { px: e.clientX, pz: e.clientY, cx: x, cz: z, moved: false }
    note.hidden = true
  }
  canvas.onpointermove = (e) => {
    if (!e.isPrimary) return
    if (drag) {
      if (Math.hypot(e.clientX - drag.px, e.clientY - drag.pz) > 4) drag.moved = true
      if (drag.moved) {
        x = drag.cx - (e.clientX - drag.px) / scale
        z = drag.cz - (e.clientY - drag.pz) / scale
        canvas.style.cursor = 'grabbing'
        redraw()
      }
    } else {
      const r = canvas.getBoundingClientRect()
      const hover: Point = [e.clientX - r.left, e.clientY - r.top]
      const hit = marker(...hover)
      const [u, v] = hit ? [hit.u, hit.v] : toWorld(...hover)
      const land = onLand(u, v)
      canvas.style.cursor = hit ? 'pointer' : land ? 'crosshair' : 'not-allowed'
      preview.hidden = !land || !note.hidden || w < 470
      if (!preview.hidden) {
        const d = Math.hypot(u - eyeX, v - eyeZ)
        const value =
          d < 1000
            ? Math.round(d) + ' m'
            : (d / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' km'
        const target = hit
          ? markers.find(([id]) => id === hit.hash)![1]
          : ground.clear(u, v, 0.22)
            ? 'Hier landen'
            : 'Freie Stelle in der Nähe'
        preview.textContent = target + ' · ' + value
      }
    }
  }
  canvas.onpointerup = (e) => {
    if (!e.isPrimary || !drag) return
    const r = canvas.getBoundingClientRect(),
      click = !drag.moved && Math.hypot(e.clientX - drag.px, e.clientY - drag.pz) <= 4
    drag = undefined
    canvas.style.cursor = 'crosshair'
    if (click) select(e.clientX - r.left, e.clientY - r.top)
  }
  canvas.onlostpointercapture = () => {
    drag = undefined
  }
  canvas.onpointerleave = () => {
    preview.hidden = true
  }
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const r = canvas.getBoundingClientRect()
      zoom(Math.exp(-clamp(e.deltaY, -250, 250) * 0.0026), e.clientX - r.left, e.clientY - r.top)
    },
    { passive: false },
  )
  canvas.onkeydown = (e) => {
    const move = 48 / scale
    if (e.key === 'Enter') select(w / 2, h / 2, true)
    else if (e.key === 'ArrowLeft') x -= move
    else if (e.key === 'ArrowRight') x += move
    else if (e.key === 'ArrowDown') z += move
    else if (e.key === 'ArrowUp') z -= move
    else if (e.key === '+' || e.key === '=') zoom(2)
    else if (e.key === '-') zoom(0.5)
    else return
    keys = true
    preview.hidden = true
    e.preventDefault()
    redraw()
  }
  new ResizeObserver(() => {
    if (!byId('atlas').hidden) size()
  }).observe(canvas)
  return (u: number, v: number, rotation: number) => {
    eyeX = u
    eyeZ = v
    yaw = rotation
    keys = false
    drag = undefined
    note.hidden = true
    preview.hidden = true
    size()
    overview()
  }
}
