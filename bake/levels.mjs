// Shared constants of the bake. Level 0 is the finest.
export const levels = [
  { size: 8, error: 0.012, edge: 1.0, voxel: 0.34 },
  { size: 16, error: 0.045, edge: 1.6, voxel: 0.5 },
  { size: 32, error: 0.14, edge: 3.2, voxel: 0.85 },
  { size: 64, error: 0.42, edge: 8, voxel: 1.5 },
  { size: 128, error: 2, edge: 22, voxel: 4 },
]
// Surface classes. The order is the material id in the vertex data and in the shader table.
export const classes = ['plaster', 'ashlar', 'carved', 'paving', 'marble', 'polished', 'wood', 'bark', 'grass', 'asphalt', 'rock', 'metal', 'gold', 'ceramic', 'paint', 'darkglass', 'lamp', 'water', 'east', 'west', 'leaf', 'people']
const map = {
  blocks: 'ashlar', spire: 'ashlar', quarry: 'ashlar', strata: 'ashlar', dressed: 'ashlar', palestone: 'ashlar', travertine: 'ashlar', ashen: 'ashlar', chalkStone: 'ashlar', honeyStone: 'ashlar',
  ivory: 'plaster', bone: 'plaster', vault: 'plaster', stucco: 'plaster', concrete: 'plaster', linen: 'plaster', neighbourhood: 'plaster',
  carved: 'carved', crust: 'carved', familia: 'carved', 'portal-limestone': 'carved', 'portal-chalk': 'carved', 'portal-shell': 'carved', 'portal-shadow': 'carved',
  paving: 'marble', plaza: 'paving', pavers: 'paving', streetdetail: 'asphalt', street: 'asphalt', slate: 'paving',
  porphyry: 'polished', granite: 'polished', granito: 'polished', shaftPorphyry: 'polished', shaftBasalt: 'polished', shaftGranite: 'polished', shaftSandstone: 'polished',
  timber: 'wood', oak: 'wood', bark: 'bark', palmBark: 'bark', grass: 'grass', litter: 'grass', straw: 'grass', boulder: 'rock', crag: 'rock',
  iron: 'metal', copper: 'metal', oldBronze: 'metal', castBronze: 'metal', doorBronze: 'metal', verdigris: 'metal', 'portal-bronze': 'metal', tin: 'metal', galvanised: 'metal', joist: 'metal', rebar: 'metal',
  gold: 'gold', brass: 'gold', gilt: 'gold', wordGold: 'gold', ceramic: 'ceramic', enamel: 'ceramic', enamelWhite: 'ceramic', crystal: 'ceramic', starlight: 'ceramic',
  shaft: 'darkglass', nightGlass: 'darkglass', pane: 'darkglass', shade: 'darkglass', lamp: 'lamp', pendant: 'lamp', lantern: 'lamp', lake: 'water', east: 'east', west: 'west', leaf: 'leaf', shops: 'people',
}
export const classOf = (name, m) => classes.indexOf(map[name] ?? (m.basic ? 'lamp' : m.metal > 0.4 ? 'metal' : 'paint'))
// The scans are far more orange than the stone of Montjuïc. Keep the lightness, move the hue.
const stone = new Set(['plaster', 'ashlar', 'carved', 'paving', 'marble', 'polished'])
// The shafts of the nave: sandstone, granite, basalt and, at the crossing, red porphyry.
const shafts = { shaftSandstone: [0.5, 0.4, 0.3], shaftGranite: [0.35, 0.325, 0.3], shaftBasalt: [0.15, 0.145, 0.145], shaftPorphyry: [0.33, 0.165, 0.125] }
export function albedo(name, m) {
  if (shafts[name]) return shafts[name]
  let c = m.color.map((x, i) => x * (m.map?.[i] ?? 1))
  if (name === 'lamp') c = [1, 0.78, 0.45]
  else if (name === 'pendant') c = [1, 0.68, 0.32]
  else if (m.basic && name !== 'east' && name !== 'west') c = [1, 0.62, 0.2]
  else if (stone.has(map[name]) && m.map && !/shaft|porphyry/.test(name)) {
    const l = 0.31 * c[0] + 0.55 * c[1] + 0.14 * c[2]
    const tint = /blocks|spire/.test(name) ? [1.17, 0.985, 0.77] : [1.16, 0.985, 0.79]
    c = c.map((x, i) => x * 0.18 + l * tint[i] * 0.82)
  }
  return c.map((x) => Math.min(0.92, x))
}
// Grid of the stored coordinates in metres. Also in src/world.ts.
export const steps = [0.003, 0.01, 0.03, 0.1, 0.3]
