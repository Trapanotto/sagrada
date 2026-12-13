import * as T from 'three'
import { seed } from './fabric'

// Each window has a related trade, display, type treatment and deep backdrop.
// Grouping 16 trades into one atlas keeps all street details on a single sampler.
export const shops = [
  ['LA GRANA', 'FRUITA I VERDURA', '#344a34'],
  ['Forn del Sol', 'PA · COQUES · DOLÇOS', '#923e26'],
  ['PÀGINA', 'LLIBRES I REVISTES', '#245158'],
  ['La Vinya', 'VINS I VERMUTS', '#55242d'],
  ['MERCAT 27', 'QUEVIURES', '#364233'],
  ['Cafè Alba', 'TORRADORS DE CAFÈ', '#4c3026'],
  ['TINTA', 'PAPERERIA', '#282f3c'],
  ['El Celler', 'TAPES I VINS', '#733526'],
  ['Llorer', 'HERBES I ESPÈCIES', '#324d49'],
  ['EL BLAT', 'PA DE MASSA MARE', '#9a5529'],
  ['Lletres', 'LLIBRERIA DE BARRI', '#294455'],
  ['BLANC', 'PERFUMERIA', '#4c3e4e'],
  ['Les Oliveres', 'OLIS I CONSERVES', '#574d31'],
  ['Dolç', 'XOCOLATA I PASTISSOS', '#643129'],
  ['LA TRAMA', 'LLANES I TEIXITS', '#78433e'],
  ['Mar i Sal', 'CUINA MEDITERRÀNIA', '#295969'],
] as const

export function shopAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const c = canvas.getContext('2d')!
  const random = seed(2743)
  const box = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const oval = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fill()
  }
  function vignette(x: number, y: number, r: number, color: string) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, color)
    grad.addColorStop(1, '#20120600')
    c.fillStyle = grad
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  const paint = [
    '#bc8150',
    '#6c3432',
    '#325754',
    '#ae4840',
    '#d5a34b',
    '#a7a99b',
    '#543c36',
    '#baab79',
    '#6c5534',
  ]
  const choose = (colors: string[]) => colors[Math.floor(random() * colors.length)]
  for (let i = 0; i < shops.length; i++) {
    const [name, trade, background] = shops[i]
    c.save()
    c.translate((i % 4) * 512, Math.floor(i / 4) * 128)
    const ink = i % 3 === 0 ? '#ecce8e' : '#f6edd4'
    box(background, 0, 0, 512, 128)
    c.strokeStyle = ink + '9d'
    c.lineWidth = 1.25
    c.strokeRect(9, 8, 494, 112)
    c.textAlign = 'center'
    c.font = i % 2 ? 'italic bold 68px Georgia, serif' : 'bold 57px Arial, sans-serif'
    c.fillStyle = '#00000075'
    c.fillText(name, 258, 76, 460)
    c.fillStyle = ink
    c.fillText(name, 256, 73, 460)
    c.font = 'bold 16px Arial, sans-serif'
    c.fillText(trade.split('').join(' '), 256, 102, 382)
    for (const x of [31, 481]) oval(ink, x, 96, 3.2, 3.2)
    c.restore()

    c.save()
    c.translate((i % 4) * 512, 512 + Math.floor(i / 4) * 128)
    box(background, 0, 0, 512, 128)
    c.strokeStyle = ink
    c.lineWidth = 2
    c.strokeRect(14, 12, 484, 104)
    c.fillStyle = ink
    c.textAlign = 'center'
    c.font = 'bold 65px Georgia, serif'
    c.fillText(name, 256, 86, 447)
    c.restore()

    c.save()
    c.translate((i % 4) * 512, 1024 + Math.floor(i / 4) * 256)
    c.beginPath()
    c.rect(0, 0, 512, 256)
    c.clip()
    box('#181616', 0, 0, 512, 256)
    box('#514034', 0, 0, 512, 62)
    // Back wall lighting, individual shelving, doorways and brass pendants.
    for (let x = 0; x < 512; x += 11) box('#00000052', x, 0, 1, 62)
    for (let k = 0; k < 4; k++) {
      const start = 128 * k
      if (k === (i % 2 ? 2 : 1)) {
        box('#34251c', start, 63, 127, 193)
        box('#1c1415', start + 13, 72, 103, 183)
        box('#65402a', start + 25, 85, 75, 148)
        box('#9a7249', start + 29, 89, 68, 136)
        for (const dx of [27, 61, 95]) box('#31251b', start + dx, 84, 4, 156)
        for (const dy of [127, 169, 208]) box('#31251b', start + 26, dy, 71, 3)
        continue
      }
      box('#38271f', start, 51, 128, 205)
      for (let row = 0; row < 5; row++) {
        const y = 85 + row * 35
        box('#211612', start + 5, y - 32, 116, 32)
        const slot = i % 4 === 2 ? 6 : 14
        for (let h = 7; h < 115 - slot; h += slot) {
          if (random() < 0.07) continue
          const x = start + h,
            top = y - 16 - random() * 13
          const tone = choose(paint)
          if (i % 4 === 2) {
            box(tone, x, top, slot - 0.74, y - top)
            box('#f3c99a77', x + 0.4, top + 2, slot - 2, 1.5)
            box('#f3c99a4f', x + 1, top + 7, 1.5, 7)
          } else if (i % 4 === 3) {
            box(choose(['#3a2921', '#453728', '#30362b']), x, top + 8, 9, y - top - 8)
            box(tone, x + 2.5, top, 4, 10)
            box('#f6d3a7a9', x, y - 8, 9, 5)
            box('#ffffff40', x + 1, top + 9, 1, y - top - 11)
          } else if (i % 4 === 1) {
            for (let j = 0; j < 3; j++)
              oval(
                choose(['#db9a42', '#a85f24', '#d4843c', '#744222']),
                x + 6 + random() * 4,
                y - 4 - j * 6,
                7 + random() * 4,
                4,
              )
          } else {
            box(tone, x + 1, top, slot - 2, y - top)
            box('#d8b26c', x + 1, top - 1, slot - 2, 2)
            box('#f8e9c1a7', x + 2, top + 5, slot - 4, 8)
          }
        }
        box('#855637', start + 4, y, 121, 3)
        box('#fcdf995c', start + 5, y, 120, 1)
        box('#23181583', start + 4, y - 32, 117, 8)
      }
      box('#62412c', start, 50, 5, 186)
    }
    for (const x of [106, 233, 409]) {
      const y = 29 + random() * 38
      box('#161616', x - 1, 0, 2, y)
      vignette(x, y + 12, 72, '#ffb150af')
      oval('#f8c375', x, y + 3, 11, 10)
      oval('#deb381', x, y, 19, 6)
      box('#503324', x - 16, y - 4, 32, 7)
      oval('#fff0c4', x, y + 4, 16, 3.5)
    }
    box('#321f16', 0, 210, 512, 46)
    box('#9b6840', 0, 208, 512, 3)
    for (let j = 0; j < 54; j++) box('#5e3924', j * 10, 213, 8, 42)
    const shade = c.createLinearGradient(0, 0, 512, 0)
    shade.addColorStop(0, '#130c0acd')
    shade.addColorStop(0.38, '#36220f13')
    shade.addColorStop(0.75, '#21120a1b')
    shade.addColorStop(1, '#0a0808ec')
    c.fillStyle = shade
    c.fillRect(0, 0, 512, 256)
    c.restore()
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.name = 'Barcelona / Rètols i aparadors'
  return texture
}
