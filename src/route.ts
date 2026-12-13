import { upperStep } from './levels'
import { lowerStep } from './below'
import type { XYZ } from './fabric'
import type { Ground } from './ground'
import { onLand } from './land'
export type Station = [string, XYZ, XYZ]
// The telephoto studies across the city can also be explored with the wheel.
export const minFov = 14
// Street starts use the local surface, even on the beach and high ridge.
export const cityStarts: Record<string, [name: string, x: number, z: number, target: XYZ, hour: number]> = {
  '#avenida': ['Eixample · Boulevard', 194, -112, [345, 11, -112], 16.5],
  '#placa': ['Plaça de les Glòries', 1221, 1000, [1221, 49, 1082], 8],
  '#strand': ['Strand', 150, 2804, [220, -15, 2875], 8],
  '#hafen': ['Hafen · Mole', -2399, 2825, [-2565, 34, 2950], 16.5],
  '#huegel': ['Hügel über Barcelona', -215, -4175, [0, -140, -45], 8],
}
export const route: Station[] = [
  ['Säulenwald', [1.87, 1.67, -6.3], [-7.65, 7.6, -36]],
  ['Licht der Geburt', [13.65, 1.67, -23], [22, 10, -30]],
  ['Vierung', [0, 1.67, -55], [0, 50, -60]],
  ['Hochaltar', [0, 1.67, -60], [0, 7, -75]],
  ['Apsis', [-2.6, 1.67, -76], [4, 13, -89]],
  ['Passionsfassade', [-84, 1.67, -53], [-30, 37, -60]],
  ['Glorienfassade', [4, 1.67, 31], [0, 22, 0]],
  ['Geburtsfassade', [64, 1.67, -60], [30, 21.9, -60]],
  ['Plaça de Gaudí', [104, 5.2, -53], [5, 40, -60]],
  ['Glockentürme', [47, 84, -29], [15, 74, -63]],
  ['Turm Jesu Christi', [-103, 145, 61], [0, 85, -60]],
  ['Eixample', [146, 155, -173], [0, 71, -36]],
  ['Chorempore', [16.42, 17, -19.1], [-10, 15, -26.75]],
  ['Glockenbrücke', [27.38, 66.67, -57.98], [24.7, 68, -65]],
  ['Wendeltreppe', [17.52, 1.67, -8.92], [19, 4.1, -4]],
]
// Independent inspection positions, also used for the close-up regression images.
export const studies: Record<string, [number, Station, number, number]> = {
  '#madonna': [7, ['Maria mit Kind', [36.285, 15.021, -60.498], [34.1, 15.112, -60.421]], 67, 7.5],
  '#kind': [7, ['Das schlafende Kind', [35.15, 15.062, -60.228], [34.006, 15.184, -59.569]], 59, 9.25],
  '#josef': [7, ['Josef mit Lilienstab', [35.69, 16.56, -58.45], [33.72, 16.239, -59.031]], 47, 8],
  '#harfe': [7, ['Harfe', [37.55, 10.168, -55.7], [33.96, 9.955, -56.1]], 48, 8],
  '#lilie': [7, ['Lilie', [37.531, 10.395, -54.748], [33.95, 9.951, -54.4]], 45, 7.5],
  '#palme': [7, ['Palmsäule', [36.647, 1.419, -57.345], [34.951, 1.787, -56.172]], 69, 8],
  '#fluegel': [6, ['Engel der Glorie', [10.232, 10.81, 6.68], [10.232, 11.311, 3.75]], 59, 12],
  '#passion': [5, ['Passionsportal', [-64.3, 1.69, -60.916], [-35, 14.712, -59.682]], 54, 17.25],
  '#kreuzweg': [5, ['Kreuztragung', [-38.98, 11.39, -60.45], [-33.69, 11.13, -60.04]], 45, 17.75],
  '#gloria': [6, ['Säulen der Glorie', [1.2, 1.67, 26.9], [0, 11, 2.8]], 64, 11.75],
  '#vorhalle': [6, ['Unter der Vorhalle', [-6.736, 1.67, 11.52], [-4.935, 3.843, 1.314]], 66, 11.5],
  '#apsis': [4, ['Chorumgang', [-8.865, 15.41, -118], [1.3, 24.31, -88.5]], 70, 7.75],
  '#wasserspeier': [4, ['Schnecke der Apsis', [8.3, 26.9, -96.13], [4.1, 26.578, -92.197]], 44, 8],
  '#fruechte': [7, ['Früchte des Langhauses', [35.7, 32.61, -18.73], [23.24, 34.51, -26.07]], 43, 8],
  '#lebensbaum': [7, ['Lebensbaum', [54.194, 33.447, -57.87], [33.41, 32.807, -60]], 71, 7.75],
  '#mosaik': [9, ['Mosaik der Türme', [41.8, 102.85, -59.41], [26, 101.2, -60.9]], 53, 8],
  '#ufer': [8, ['Seerosen am Ufer', [85.382, 2.139, -46.617], [83.849, 0.112, -44.048]], 48, 8.5],
  '#fenster': [7, ['Maßwerk', [31.7, 12.6, -31.62], [22.5, 14.981, -26.25]], 40, 8],
  '#platane': [8, ['Platane', [60.186, 2.726, -64.258], [55.64, 5.176, -67.99]], 71, 8],
  '#garten': [8, ['Am Teich', [83.49, 2.62, -47.893], [65.93, 4.63, -41.237]], 55, 16.5],
  '#stadt': [11, ['Straßenecke', [102.25, 1.67, 7.385], [121.84, 10.033, -10.67]], 61, 16.5],
  '#dach': [11, ['Dachterrassen', [98.515, 40.175, 3.872], [138.79, 19.639, -39.88]], 55, 16.5],
  '#costa': [11, ['Blick zum Meer', [44, 147, -36], [1018, 40, 1070]], 27, 16.5],
  '#serra': [11, ['Über den Dächern', [-86, 116, 64], [-805, 21, -1188]], 29, 8],
  '#musiker': [7, ['Harfenist', [35.518, 10.79, -55.703], [34.304, 10.674, -56.041]], 48, 8],
  '#dorn': [8, ['Am Agavenbeet', [85.973, 1.19, -37.459], [84.59, 0.21, -38.97]], 47, 8],
  '#krone': [8, ['Morgens unter Platanen', [49.988, 3.47, -62.204], [55.631, 6.645, -67.318]], 67, 7.5],
  '#blatt': [8, ['Am Zweig', [57.73, 6.84, -62.964], [57.083, 7.222, -64.313]], 37, 8],
  '#aeste': [8, ['Licht im Laub', [49.825, 8.56, -68.54], [51.412, 9.184, -68.408]], 41, 15.75],
  '#saum': [7, ['Faltenwurf der Harfe', [35.796, 9.13, -55.281], [34.19, 9.153, -56.108]], 49, 8.5],
  '#mantel': [5, ['Unter dem Kreuz', [-36.96, 11.4, -59.392], [-33.64, 11.618, -59.826]], 43, 17.25],
  '#glories': [11, ['Stadt am Meer', [151.4, 107, -138], [1372, 43, 943]], 24.3, 17.75],
  '#dachmeer': [11, ['Dächer im Abendlicht', [-82, 85, -146], [-782, 16, -1042]], 25, 17.25],
  '#augen': [7, ['Blick des Harfenisten', [35.319, 10.793, -56.344], [34.304, 10.753, -56.012]], 39, 8.75],
  '#andacht': [6, ['Gebet des Engels', [10.9, 11.695, 5.92], [10.502, 12.024, 3.75]], 28, 15.25],
  '#schmerz': [5, ['Der Kreuzträger', [-36.97, 11.778, -59.51], [-33.75, 12.078, -61.101]], 28, 17.75],
  '#lichtblatt': [8, ['Blätter im Gegenlicht', [49.825, 8.56, -68.54], [51.412, 9.198, -69.423]], 31, 8.25],
  '#fenstermeer': [11, ['Stadt im Morgenlicht', [-82, 85, -146], [-510, 10, -770]], 17.5, 8],
  '#patios': [11, ['Blick zur Torre Glòries', [155, 124, -123], [856, 17, 661]], 15.35, 17.75],
  '#eixample': [11, route[11], 68, 16.5],
}
export function free(x: number, z: number, world: Ground) {
  return onLand(x, z) && world.clear(x, z)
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
