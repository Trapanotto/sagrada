import { leapStep, upperStep } from './levels'
import { lowerStep } from './below'
import type { XYZ } from './fabric'
import type { Ground } from './ground'
import { onLand } from './land'
export type Station = [string, XYZ, XYZ]
// The telephoto studies across the city can also be explored with the wheel.
export const minFov = 14
// Street starts use the local surface, even on the beach and high ridge.
export const cityStarts: Record<string, [name: string, x: number, z: number, target: XYZ, hour: number]> = {
  '#avenida': ['Eixample · Boulevard', 194, -115, [345, 11, -115], 16.5],
  '#placa': ['Plaça de les Glòries', 1221, 1000, [1221, 49, 1082], 8],
  '#strand': ['Strand', 150, 2804, [220, -15, 2875], 8],
  '#hafen': ['Hafen · Mole', -2399, 2825, [-2565, 34, 2950], 16.5],
  '#huegel': ['Hügel über Barcelona', -1180, -5880, [0, -60, -45], 8],
}
export const route: Station[] = [
  ['Säulenwald', [1.87, 1.67, -6.3], [-7.65, 7.6, -36]],
  ['Licht der Geburt', [13.65, 1.67, -23], [22, 10, -30]],
  ['Vierung', [0, 1.67, -55], [0, 50, -60]],
  ['Hochaltar', [0, 1.67, -60], [0, 7, -75]],
  ['Apsis', [-2.6, 1.67, -76], [4, 13, -89]],
  ['Passionsfassade', [-84, 1.67, -53], [-30, 37, -60]],
  ['Glorienfassade', [4, 1.67, 31], [0, 22, 0]],
  ['Geburtsfassade', [64, 1.67, -60], [30, 14.5, -60]],
  ['Plaça de Gaudí', [104, 5.2, -53], [5, 40, -60]],
  ['Glockentürme', [47, 84, -29], [15, 74, -63]],
  ['Turm Jesu Christi', [-103, 145, 61], [0, 85, -60]],
  ['Eixample', [146, 155, -173], [0, 71, -36]],
  ['Chorempore', [16.42, 17, -19.1], [-10, 15, -26.75]],
  ['Glockenbrücke', [27.38, 61.67, -57.98], [24.7, 63, -65]],
  ['Wendeltreppe', [17.52, 1.67, -8.92], [19, 4.1, -4]],
]
/** The view over the city. It has a link, but no list or map leads there. */
export const beyond = 11
// Independent inspection positions, also used for the close-up regression images.
export const studies: Record<string, [number, Station, number, number]> = {
  '#madonna': [7, ['Maria mit Kind', [36.285, 15.021, -60.498], [34.1, 15.112, -60.421]], 67, 7.5],
  '#kind': [7, ['Das schlafende Kind', [35.15, 15.062, -60.228], [34.006, 15.184, -59.569]], 59, 9.25],
  '#josef': [7, ['Josef mit Lilienstab', [35.69, 16.56, -58.45], [33.72, 16.239, -59.031]], 47, 8],
  '#harfe': [7, ['Harfe', [38.37, 10.168, -53.4], [34.78, 9.955, -53.8]], 48, 8],
  '#lilie': [7, ['Lilie', [38.081, 10.395, -51.748], [34.5, 9.951, -51.4]], 45, 7.5],
  '#palme': [7, ['Palmsäule', [36.647, 1.419, -57.345], [34.951, 1.787, -56.172]], 69, 8],
  '#orgel': [3, ['Orgel spielen', [-4.4, 1.67, -75.6], [-4.7, 3.2, -82]], 62, 11],
  '#giebel': [6, ['Giebel des Langhauses', [47, 52, -9], [7.5, 47.5, -23]], 52, 9.5],
  '#passion': [5, ['Passionsportal', [-58.2, 1.69, -60.9], [-35, 15.2, -59.7]], 66, 17],
  '#kreuzweg': [5, ['Veronika mit dem Tuch', [-43.4, 13.6, -61.4], [-33.2, 14.5, -60]], 48, 16.75],
  '#gloria': [6, ['Baustelle der Glorie', [1.2, 1.67, 26.9], [0, 11, 2.8]], 64, 11.75],
  '#vorhalle': [6, ['Gerüst am Südportal', [-2.9, 1.67, 13.2], [-9.4, 7.2, 1.6]], 66, 11.5],
  '#apsis': [4, ['Chorumgang', [-8.865, 15.41, -118], [1.3, 24.31, -88.5]], 70, 7.75],
  '#wasserspeier': [4, ['Schnecke der Apsis', [8.3, 26.9, -96.13], [4.1, 26.578, -92.197]], 44, 8],
  '#fruechte': [7, ['Früchte des Langhauses', [35.7, 32.61, -18.73], [23.24, 34.51, -26.07]], 43, 8],
  '#lebensbaum': [7, ['Lebensbaum', [50.5, 54.6, -57.87], [31.81, 54, -60]], 71, 7.75],
  '#mosaik': [9, ['Mosaik der Türme', [43, 101.5, -52.5], [26, 98.5, -52.5]], 53, 8],
  '#ufer': [8, ['Seerosen am Ufer', [85.382, 2.139, -46.617], [83.849, 0.112, -44.048]], 48, 8.5],
  '#fenster': [7, ['Maßwerk', [31.7, 12.6, -31.62], [22.5, 14.981, -26.25]], 40, 8],
  '#platane': [8, ['Platane', [60.186, 2.726, -64.258], [55.64, 5.176, -67.99]], 71, 8],
  '#garten': [8, ['Am Teich', [83.49, 2.62, -47.893], [65.93, 4.63, -41.237]], 55, 16.5],
  '#stadt': [11, ['Straßenecke', [102.25, 1.67, 7.385], [121.84, 10.033, -10.67]], 61, 16.5],
  '#dach': [11, ['Dachterrassen', [98.515, 40.175, 3.872], [138.79, 19.639, -39.88]], 55, 16.5],
  '#costa': [11, ['Blick zum Meer', [44, 147, -36], [1018, 40, 1070]], 27, 16.5],
  '#serra': [11, ['Über den Dächern', [-86, 116, 64], [-805, 21, -1188]], 29, 8],
  '#musiker': [7, ['Harfenist', [36.338, 10.79, -53.403], [35.124, 10.674, -53.741]], 48, 8],
  '#dorn': [8, ['Am Agavenbeet', [85.973, 1.19, -37.459], [84.59, 0.21, -38.97]], 47, 8],
  '#krone': [8, ['Morgens unter Platanen', [49.988, 3.47, -62.204], [55.631, 6.645, -67.318]], 67, 7.5],
  '#blatt': [8, ['Am Zweig', [57.73, 6.84, -62.964], [57.083, 7.222, -64.313]], 37, 8],
  '#aeste': [8, ['Licht im Laub', [49.825, 8.56, -68.54], [51.412, 9.184, -68.408]], 41, 15.75],
  '#saum': [7, ['Faltenwurf der Harfe', [36.616, 9.13, -52.981], [35.01, 9.153, -53.808]], 49, 8.5],
  '#mantel': [5, ['Verleugnung des Petrus', [-39.6, 3.4, -53.6], [-34.4, 3.9, -51.8]], 46, 16.5],
  '#glories': [11, ['Stadt am Meer', [151.4, 107, -138], [1372, 43, 943]], 24.3, 17.75],
  '#dachmeer': [11, ['Dächer im Abendlicht', [-82, 85, -146], [-782, 16, -1042]], 25, 17.25],
  '#augen': [7, ['Blick des Harfenisten', [36.139, 10.793, -54.044], [35.124, 10.753, -53.712]], 39, 8.75],
  '#trommeln': [6, ['Säulentrommeln', [11.4, 1.67, 13.2], [6.6, 3.4, 8.4]], 60, 15.25],
  '#schmerz': [5, ['Christus an der Säule', [-39.2, 2.3, -60.7], [-34.7, 3.5, -59.8]], 44, 16.5],
  '#lichtblatt': [8, ['Blätter im Gegenlicht', [49.825, 8.56, -68.54], [51.412, 9.198, -69.423]], 31, 8.25],
  '#fenstermeer': [11, ['Stadt im Morgenlicht', [-82, 85, -146], [-510, 10, -770]], 17.5, 8],
  '#patios': [11, ['Blick zur Torre Glòries', [155, 124, -123], [856, 17, 661]], 15.35, 17.75],
  '#eixample': [11, route[11], 68, 16.5],
  '#nacht': [7, ['Geburtsfassade bei Nacht', [108, 1.67, -60], [10, 40, -60]], 62, 21],
  '#lichter': [11, ['Lichter der Stadt', [146, 155, -173], [0, 71, -36]], 55, 21.5],
  '#paternoster': [6, ['Pater-Noster-Portal', [0, 2.6, 12.2], [0, 5.8, 1.0]], 62, 12.25],
  '#kapitell': [0, ['Verzweigtes Kapitell', [2.5, 16.4, -24.1], [7.5, 18.6, -30]], 54, 8.5],
  '#obergaden': [1, ['Fenster im Obergaden', [5, 37.5, -26.25], [7.5, 38.25, -26.25]], 83, 9.25],
  '#faecher': [0, ['Fächergewölbe', [0, 30.8, -22.5], [0, 44.7, -22.6]], 78, 14.5],
  '#vierungsblick': [2, ['Über der Vierung', [0, 41, -59], [0, 1, -64]], 72, 16.5],
  '#baldachin': [3, ['Lampen am Baldachin', [3.6, 6.35, -68.3], [0, 6.6, -72]], 54, 11.25],
  '#credo': [6, ['Credo-Giebel der Glorie', [3.2, 15.5, 36], [0, 41, 3]], 54, 15.5],
}
export function free(x: number, z: number, world: Ground) {
  return onLand(x, z) && world.clear(x, z)
}
/** Move through the air. Whoever hangs above an obstacle may leave it in any direction. */
export function leap(x: number, z: number, u: number, v: number, world: Ground, level: number, lift: number) {
  const count = Math.ceil(Math.hypot(u, v) / 0.11)
  for (let n = 0; n < count; n++)
    for (const [dx, dz] of [
      [u / count, 0],
      [0, v / count],
    ]) {
      const next = level ? leapStep(x + dx, z + dz, lift, level) : 0
      if (next === null) continue
      if (!next && !free(x + dx, z + dz, world) && free(x, z, world) && lift < 3) continue
      if (level && !next) lift += level
      x += dx
      z += dz
      level = next
    }
  return [x, z, level]
}
export function slide(x: number, z: number, u: number, v: number, world: Ground, level = 0) {
  const count = Math.ceil(Math.hypot(u, v) / 0.11)
  for (let n = 0; n < count; n++) {
    for (const [dx, dz] of [
      [u / count, 0],
      [0, v / count],
    ]) {
      const under = level <= 0 ? lowerStep(x + dx, z + dz, level) : undefined
      const next = under === undefined ? upperStep(x + dx, z + dz, level) : under
      if (next !== null && (under !== undefined || next > 0 || free(x + dx, z + dz, world))) {
        x += dx
        z += dz
        level = next
      }
    }
  }
  return [x, z, level]
}
