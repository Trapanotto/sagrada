import type { Masonry } from './masonry'
import type { XYZ } from './fabric'

// Strokes on a grid of 4 by 6. A letter is a list of lines, each a run of points.
const strokes: Record<string, string> = {
  A: '00 26 40|12 32', B: '00 06 36 45 44 33 03|33 42 41 30 00', C: '45 36 16 05 01 10 30 41', D: '00 06 26 45 41 20 00',
  E: '46 06 00 40|03 33', F: '46 06 00|03 33', G: '45 36 16 05 01 10 40 43 23', H: '00 06|40 46|03 43', I: '20 26',
  J: '36 31 20 10 01', K: '06 00|46 03 40', L: '06 00 40', M: '00 06 23 46 40', N: '00 06 40 46', O: '10 01 05 16 36 45 41 30 10',
  P: '00 06 36 45 44 33 03', Q: '10 01 05 16 36 45 41 30 10|22 40', R: '00 06 36 45 44 33 03|23 40',
  S: '45 36 16 05 04 13 33 42 41 30 10 01', T: '06 46|26 20', U: '06 01 10 30 41 46', V: '06 20 46', W: '06 10 23 30 46', X: '00 46|06 40',
  Y: '06 23 46|23 20', Z: '06 46 00 40', Ö: '10 01 04 15 35 44 41 30 10|16 17|36 37',
  2: '05 16 36 45 44 00 40', 4: '30 36 02 42', 6: '45 36 16 05 01 10 30 41 42 33 13 02', 1: '15 26 20|10 30',
  8: '13 04 05 16 36 45 44 33 13 02 01 10 30 41 42 33',
}
const lines = Object.fromEntries(
  Object.entries(strokes).map(([k, s]) => [k, s.split('|').map((l) => l.split(' ').map((p) => [Number(p[0]) / 4, Number(p[1]) / 6]))]),
)
/** Half the width of a stroke at one of its points. Neighbouring strokes share a mitre. */
function corner(line: number[][], i: number, w: number, h: number, half: number) {
  const n = line.length - 1
  const closed = line[0][0] === line[n][0] && line[0][1] === line[n][1]
  const normal = (a: number) => {
    const u = (line[a + 1][0] - line[a][0]) * w, v = (line[a + 1][1] - line[a][1]) * h, l = Math.hypot(u, v)
    return [-v / l, u / l]
  }
  const before = i > 0 ? i - 1 : closed ? n - 1 : 0, after = i < n ? i : closed ? 0 : n - 1
  const [a, b] = normal(before), [c, d] = normal(after)
  // Very sharp corners as in A or M would run out into long thorns.
  const k = half / Math.max(0.42, 1 + a * c + b * d)
  return [(a + c) * k, (b + d) * k]
}
/**
 * Raised capitals with a sharp ridge. `at` places a point of the panel: along,
 * up and out. Returns the length of the word.
 */
export function engrave(out: Masonry, word: string, x: number, y: number, h: number, at: (x: number, y: number, z: number) => XYZ, relief = 0.05, shade = 1, weight = 0.085) {
  const w = h * 0.52,
    half = h * weight
  for (const letter of word) {
    if (letter === ' ') {
      x += w * 0.6
      continue
    }
    const narrow = letter === 'I'
    for (const line of lines[letter] ?? [])
      for (let i = 0; i + 1 < line.length; i++) {
        const shift = narrow ? -w * 0.32 : 0
        const [ax, ay] = [x + shift + line[i][0] * w, y + line[i][1] * h]
        const [bx, by] = [x + shift + line[i + 1][0] * w, y + line[i + 1][1] * h]
        const [px, py] = corner(line, i, w, h, half), [qx, qy] = corner(line, i + 1, w, h, half)
        const v = [
          [ax + px, ay + py, 0], [ax - px, ay - py, 0], [bx - qx, by - qy, 0], [bx + qx, by + qy, 0],
          [ax, ay, relief], [bx, by, relief],
        ].map(([p, q, r], k) => out.vertex(at(p, q, r), 0, 0, k > 3 ? shade * 1.15 : shade * 0.75))
        out.triangle(v[1], v[2], v[5]); out.triangle(v[1], v[5], v[4])
        out.triangle(v[3], v[0], v[4]); out.triangle(v[3], v[4], v[5])
        out.triangle(v[0], v[1], v[4]); out.triangle(v[2], v[3], v[5])
      }
    x += (narrow ? 0.38 : 1) * w + h * 0.24
  }
  return x
}
export const wordWidth = (word: string, h: number) =>
  [...word].reduce((s, c) => s + (c === ' ' ? 0.6 * h * 0.52 : (c === 'I' ? 0.38 : 1) * h * 0.52 + h * 0.24), 0)
