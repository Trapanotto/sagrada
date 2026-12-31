import { sunDisc } from './sunDisc'
import { bufferBudget, peakScale } from './budget'
import { croppedFov, photoFrame, type PhotoRequest } from '../photoFrame'
import { elevators } from '../cabin'
import { consoleAction } from '../organ/console'
import { lowerWorld } from '../underground'
import crypt from './crypt.glsl?raw'
import { distantGeometry, visibleStage } from '../fabric'
import { behindPortal, throughDoor, insideWalls, fromOutside } from './visibility'
import dustVert from './motes.vert?raw'
import dustFrag from './motes.frag?raw'
import beaconVert from './beacon.vert?raw'
import { Box3 } from 'three'
import { uploadField, type Field } from './indirect'
import {
  Frustum,
  Matrix4,
  Quaternion,
  OrthographicCamera,
  Vector3,
  Vector4,
  DynamicDrawUsage,
  MeshBasicMaterial,
  type InstancedMesh,
  type MeshStandardMaterial,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import { pacemaker } from '../pace'
import { nightfall, sunDirection, windowGLSL, type Season } from '../daylight'
import type { Era } from '../ground'
import type { Palette } from '../atelier'
import { unbound, program, framebuffer, geometryStore, stride, textures, type Lens } from './device'
import architecture from './architecture.vert?raw'
import shadowCode from './shadow.frag?raw'
import { buildNow } from '../build'
import { buildHorizon } from '../horizon'
import { shopfronts } from '../shopfronts'
import { streetTrees } from '../streetTrees'
import { buildStreetDetail } from '../streetDetail'
import { parkedVehicles } from '../parkedVehicles'
import { buildStreetFurniture } from '../streetFurniture'
import { surface } from '../card'
import { lanterns } from '../precinct'
import shops from './shops.glsl?raw'
import roadDetail from './streetDetail.glsl?raw'
import { elevation } from '../land'
import type { Ground } from '../ground'
import exterior from './exterior.glsl?raw'
import foliage from './foliage.glsl?raw'
import skyCode from './sky.frag?raw'
import light from './light.glsl?raw'
import finishes from './finishes.glsl?raw'
import dark from './night.glsl?raw'
import stone from './stone.frag?raw'
import atmosphere from './air.frag?raw'
import gatherCode from './gather.frag?raw'
import scatterCode from './scatter.frag?raw'
import shadeCode from './shade.frag?raw'
import reachCode from './reach.frag?raw'
import smearCode from './smear.frag?raw'
import develop from './develop.frag?raw'
import { skylight } from './skylight'
import { portraits } from './cards'
import { quality, renderSize, shadowPlan, tier, touch } from '../quality'
import { turf } from '../turf'
import prefilterCode from './prefilter.frag?raw'
import { occlusion } from './occlusion'
import resolve from './resolve.frag?raw'
import present from './present.frag?raw'
import depthCode from './depth.frag?raw'

const screen = `
out vec2 st;
void main(){
 st=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
 gl_Position=vec4(st*2.-1.,1.,1.);
}`
const styles = {
  GLASS: 1,
  LAMP: 2,
  PLAZA: 3,
  MINERAL: 4,
  CARVED: 5,
  BARK: 6,
  STUCCO: 7,
  FLOOR: 8,
  LAKE: 9,
  ASHLAR: 10,
  LIME: 11,
  VERDIGRIS: 12,
  LEAF: 13,
  NEIGHBOURHOOD: 14,
  FAMILIA: 15,
  HONEYSTONE: 16,
  CHALKSTONE: 17,
  DRESSED: 18,
  COPPER: 19,
  GILT: 20,
  CERAMIC: 21,
  PALMBARK: 22,
  PAVERS: 23,
  CRAG: 24,
  LITTER: 25,
  SKYLINE: 26,
  GRASS: 27,
  CABIN: 28,
  STREET: 29,
  SHOPS: 30,
  STREETDETAIL: 31,
  SUBLEVEL: 32,
  QUARRY: 33,
  GRANITO: 34,
  ENAMEL: 35,
  SHAFT: 36,
  VAULT: 37,
  TRAVERTINE: 38,
  TIN: 39,
  PORPHYRY: 40,
}
const types = Object.entries(styles)
  .map(([key, value]) => '#define ' + key + ' ' + value + '\n')
  .join('')
const effort = Object.entries(quality.defines)
  .map(([key, value]) => '#define ' + key + ' ' + value + '\n')
  .join('')
const vertex = effort + architecture
const styleOf = new WeakMap<object, number>()
function finish(mat: MeshStandardMaterial) {
  let id = styleOf.get(mat)
  if (id === undefined) styleOf.set(mat, (id = classify(mat)))
  return id
}
function classify(mat: MeshStandardMaterial): number {
  if (mat instanceof MeshBasicMaterial) return mat.map ? styles.GLASS : styles.LAMP
  if (mat.name === 'porphyry') return styles.PORPHYRY
  if (mat.userData.mineral) return styles.MINERAL
  if (mat.name.startsWith('portal-') || mat.name === 'ivory') return styles.LIME
  if (mat.name === 'bone') return styles.LIME
  if (mat.name.startsWith('shaft')) return styles.SHAFT
  if (mat.name === 'ashen') return styles.CHALKSTONE
  if (mat.name === 'strata') return styles.QUARRY
  if (mat.name === 'crust') return styles.CARVED
  if (mat.name === 'palestone' || mat.name === 'concrete') return styles.GRANITO
  if (mat.name === 'blocks' || mat.name === 'spire') return styles.ASHLAR
  if (mat.name === 'paving') return styles.FLOOR
  return styles[mat.name.toUpperCase() as keyof typeof styles] ?? 0
}
// One program for all materials takes most of the loading time to compile and
// carries every branch through every pixel. Each family keeps only its own.
// Small families are translated side by side, one per processor core.
const families = [
  'CARVED FAMILIA HONEYSTONE CHALKSTONE DRESSED',
  'CRAG ASHLAR LIME PAVERS QUARRY',
  'GRANITO ENAMEL SHAFT VAULT TRAVERTINE',
  'LAKE CABIN SUBLEVEL GLASS LAMP COPPER GILT TIN',
  'PLAZA MINERAL PORPHYRY FLOOR VERDIGRIS CERAMIC',
  'BARK PALMBARK LEAF GRASS LITTER',
  'STUCCO NEIGHBOURHOOD',
  'SKYLINE',
  'STREET SHOPS STREETDETAIL',
].map((names) => new Set(names.split(' ')))
const distant = families.findIndex((f) => f.has('SKYLINE'))
const firstOfCity = families.findIndex((f) => f.has('STUCCO'))
const family = new Map(
  Object.entries(styles).map(([name, id]) => [id, families.findIndex((f) => f.has(name))]),
)
// Untextured metals and paints use the plain branch next to the gilding.
family.set(0, family.get(styles.GILT)!)
/*
 * Leaves, water and lifts leave a second picture: how far they have moved.
 * Browsers on Windows translate a program with two outputs once more at its first
 * drawing, for seconds. So a tiny program of its own writes the movement.
 */
const source = (names: Set<string>, code: string) =>
  code.replace(/finish==([A-Z]+)/g, (test, name) => (names.has(name) ? test : 'false'))
// A completed shader stays ready. A lost context will never finish its pending programs.
async function waitForPrograms(gl: WebGL2RenderingContext, list: ReturnType<typeof program>[], delay: number) {
  let index = 0
  while (!gl.isContextLost()) {
    while (index < list.length && list[index].ready()) index++
    if (index === list.length) return true
    await new Promise((next) => setTimeout(next, delay))
  }
  return false
}

/** Start compiling while the building is still being assembled. */
export function preparePrograms(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', surface)
  if (!gl) throw Error('WebGL 2 nicht verfügbar')
  const body = stone.replace(
    '#include finishes',
    [dark, finishes, exterior, foliage, shops, roadDetail, crypt].join('\n'),
  )
  const dusk = '#define NIGHT\n'
  const paint = (head: string) =>
    families.map((names) =>
      program(gl, vertex, head + types + effort + windowGLSL + light + source(names, body)),
    )
  const programs = {
    surfaces: paint(''),
    particles: program(gl, dusk + effort + windowGLSL + light + dustVert, dustFrag),
    beacon: program(gl, beaconVert, dustFrag),
    sky: program(gl, screen, skyCode),
    prefilter: program(gl, screen, prefilterCode),
    shadow: program(gl, vertex, shadowCode),
    solid: program(gl, vertex, 'void main(){}'),
    pierced: program(gl, vertex, depthCode),
    trace: program(gl, vertex, '#define MOVES\n' + depthCode),
    air: program(gl, screen, dusk + effort + windowGLSL + light + atmosphere),
    gather: program(gl, screen, gatherCode),
    scatter: program(gl, screen, scatterCode),
    shade: program(gl, screen, effort + shadeCode),
    reach: program(gl, screen, reachCode),
    smear: program(gl, screen, smearCode),
    finishPass: program(gl, screen, effort + develop),
    temporal: program(gl, screen, (quality.moves ? '#define MOVES\n' : '') + resolve),
    calm: program(gl, screen, resolve),
    output: program(gl, screen, present),
  }
  return {
    gl,
    programs,
    /** The same surfaces with lanterns, floodlights and lit windows. */
    nocturne: () => paint(dusk),
    ready: () => waitForPrograms(gl, Object.values(programs).flat(), 24),
  }
}
type Cascade = 'skyline' | 'roof' | 'city' | 'basilica' | 'windows' | 'entrance' | 'sculpture' | 'street'
const porches = [new Vector3(34, 9, -60), new Vector3(-36, 15, -60), new Vector3(0, 12, 5)]
const niches = [
  new Vector3(33.9, 15.25, -60),
  new Vector3(34, 15.1, -48),
  new Vector3(34, 15.1, -72),
  ...[-14.7, -8.6, -6.2, 6.2, 8.6, 14.7].map((z) => new Vector3(34, Math.abs(z) > 10 ? 7.6 : 9.96, -60 + z)),
  // The scenes of the Passion, from the pavement to the crucifixion.
  ...[-17, -7.5, 0, 7.5, 17].map((u) => new Vector3(-34, 3.7, -60 + u)),
  ...[-12.2, 0, 12.2].map((u) => new Vector3(-32.7, u ? 12.4 : 14.6, -60 + u)),
  ...[-12.2, 0, 12.2].map((u) => new Vector3(-32.3, u ? 18.6 : 22.4, -60 + u)),
  ...[-12, -8, -3, 3, 8, 12].map((x) => new Vector3(x, 10.92, 3.7)),
]
function projection(dir: Vector3, cascade: Cascade, porch: number, focus: Vector3, anchor: Vector3) {
  // A second sun cascade covers the city all the way to the shore. The
  // vertical depth map measures obstruction by surrounding roof terraces.
  if (cascade === 'skyline' || cascade === 'roof') {
    const roof = cascade === 'roof'
    const width = roof ? 1650 : 2670
    const c = new OrthographicCamera(-width, width, width, -width, 1, roof ? 760 : 9400)
    if (roof) c.up.set(0, 0, -1)
    c.position
      .copy(roof ? new Vector3(0, 1, 0) : dir)
      .multiplyScalar(roof ? 610 : 4650)
      .add(anchor)
    c.lookAt(anchor)
    c.updateMatrixWorld()
    return new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
  }
  if (cascade === 'street') {
    const c = new OrthographicCamera(-73, 73, 73, -73, 0.3, 630)
    c.position.copy(dir).multiplyScalar(360).add(focus)
    c.lookAt(focus)
    c.updateMatrixWorld()
    return new Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
  }
  const district = cascade === 'city',
    throughGlass = cascade === 'windows',
    entrance = cascade === 'entrance',
    sculpture = cascade === 'sculpture'
  const w = sculpture ? 3.76 : district ? 354 : entrance ? [19, 26, 25][porch] : throughGlass ? 54 : 111,
    h = sculpture ? 3.76 : district ? 354 : entrance ? [20, 24, 20][porch] : throughGlass ? 45 : 130
  const target = sculpture
    ? focus
    : entrance
      ? porches[porch]
      : new Vector3(0, throughGlass ? 10 : 51, throughGlass ? -37 : -46)
  const camera = new OrthographicCamera(-w, w, h, -h, 0.2, district ? 1130 : throughGlass ? 225 : 540)
  camera.position
    .copy(dir)
    .multiplyScalar(district ? 560 : throughGlass ? 110 : 260)
    .add(target)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  return new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
}
// Preserve registration order: parking and furniture depend on earlier footprints.
export function* buildEnvironment(ground: Ground | undefined, m: Palette) {
  const landscape = yield* buildHorizon(ground, m.street)
  if (!ground) return { landscape, layers: [] }
  yield
  const shops = shopfronts(ground, m)
  const trees = streetTrees(ground, m)
  yield
  const detail = yield* buildStreetDetail(ground, m)
  const cars = parkedVehicles(ground)
  const grass = quality.turf ? [turf(quality.turf)] : []
  yield
  const furniture = yield* buildStreetFurniture(ground)
  return { landscape, layers: [shops, trees, detail, cars, ...grass, furniture] }
}

export function engine(
  canvas: HTMLCanvasElement,
  scene: Scene,
  camera: PerspectiveCamera,
  m: Palette,
  field: Field,
  ground?: Ground,
  prepared = preparePrograms(canvas),
  { landscape, layers } = buildNow(buildEnvironment(ground, m)),
) {
  const { gl, programs } = prepared
  // Many phones can draw into half floats only, which is all that is needed.
  const packed = !!gl.getExtension('EXT_color_buffer_float')
  const hdr = packed || !!gl.getExtension('EXT_color_buffer_half_float')
  const tex = textures(gl),
    store = geometryStore(gl, () => changed())
  let changed = () => {}
  const { surfaces, particles, beacon, sky, prefilter, shadow, solid, pierced, trace, air, gather, scatter, shade, reach, smear, finishPass, temporal, calm, output } = programs
  const heaven = skylight(gl, prefilter, hdr, tier === 'leicht' ? 256 : 512)
  let shader = surfaces[0]
  uploadField(gl, field)
  function equip(list: typeof surfaces) {
    for (shader of list) {
      shader.use()
      shader.int('probes', 9)
      shader.v3('sizeField', ...field.size)
      shader.v3('stepField', ...field.step)
      shader.v3('originField', ...field.start)
      shader.float('peakField', field.peak)
    }
  }
  equip(surfaces)
  const sizes = shadowPlan(tier, gl.getParameter(gl.MAX_TEXTURE_SIZE))
  const shadowTarget = (side: number) => framebuffer(gl, side, side, 'shadow')
  const sun = shadowTarget(sizes.sun), room = shadowTarget(sizes.room)
  const district = shadowTarget(sizes.city), contact = shadowTarget(sizes.entrance)
  const niche = shadowTarget(sizes.niche)
  const skyline = shadowTarget(sizes.skyline), roof = shadowTarget(sizes.roof)
  const targets = {
    skyline,
    roof,
    city: district,
    basilica: sun,
    windows: room,
    entrance: contact,
    sculpture: niche,
    street: niche,
  }
  const lifts = elevators()
  const keys = consoleAction()
  const subterranean = lowerWorld()
  store.ride([...lifts.parts, ...keys.parts, ...subterranean.moving])
  const cells = [...(scene.children as InstancedMesh[]), ...lifts.parts, ...keys.parts, ...landscape]
  const heads = layers.flatMap((l) => ('lamps' in l ? [l.lamps] : []))
  const beacons = layers.flatMap((l) => ('beacons' in l ? [l.beacons as Float32Array] : []))[0]
  const beaconList = beacons && gl.createVertexArray()
  if (beacons) {
    gl.bindVertexArray(beaconList!)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, beacons, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
  }
  // Pictures of the street trees for the distance, taken once.
  const grove = layers.flatMap((l) => ('grove' in l ? [l.grove] : []))[0]
  const cards = grove && portraits(gl, grove.sitters, grove.views, ...grove.size)
  const details = layers.flatMap((l) => l.meshes)
  let permanent = cells.length
  let era: Era = '2026'
  let studyYear: number | undefined
  function excluded(mesh: InstancedMesh) {
    const { stage, era: variant } = mesh.userData
    if (variant && (variant !== era || (studyYear !== undefined && studyYear < 2026))) return true
    return !visibleStage(stage, studyYear)
  }
  let season: Season = 'rundgang'
  let gloryMounted = false
  let gloryFailed = false
  let gloryPromise: Promise<void> | undefined
  cells.push(...details)
  // Keep the fine shadow caster even if the initial view opens on the other side of town.
  const sculpture = cells.find((mesh) => mesh.material === m.familia)!
  for (const mesh of cells) if (mesh.count && !mesh.boundingSphere) mesh.computeBoundingSphere()
  const simplified = store.prepare(cells.filter((mesh) => mesh.count))
  // The inspection map can resolve either a portrait or the leaves of a
  // plane tree. Anchor it to the model so the shadows stay still in flight.
  const recesses = [...niches]
  for (const tree of cells) {
    if (tree.geometry.name !== 'Platane / Stamm') continue
    if (!tree.boundingBox) tree.computeBoundingBox()
    const crown = tree.boundingBox!.getCenter(new Vector3())
    crown.y = tree.boundingBox!.max.y * 0.72
    recesses.push(crown)
    const reach = Math.min(3.6, tree.boundingBox!.max.y * 0.282)
    for (const axis of ['x', 'z'] as const) {
      for (const side of [-1, 1]) {
        const outer = crown.clone()
        outer[axis] += side * reach
        recesses.push(outer)
      }
    }
  }
  const frustum = new Frustum()
  const direction = m.toSun.value
  let night = 0,
    power = 1
  let nocturne: typeof surfaces | undefined
  let evening: Promise<void> | undefined
  let waitingForNight = false
  let sunMatrix: Matrix4,
    roomMatrix: Matrix4,
    nicheMatrix: Matrix4,
    detailMatrix: Matrix4,
    districtMatrix: Matrix4,
    skylineMatrix: Matrix4,
    roofMatrix: Matrix4 | undefined,
    needsSun = true,
    // The nearby shadow maps still show the previous hour.
    relit = true
  let porch = 0,
    recess = 0
  let localShadow = false,
    streetLevel = false
  const streetCenter = new Vector3(),
    cityCenter = new Vector3(0, 30, -45)
  function shadowMap(cascade: Cascade) {
    const street = cascade === 'street'
    const vp = projection(direction, cascade, porch, street ? streetCenter : recesses[recess], cityCenter)
    const target = targets[cascade]
    target.bind()
    shadow.use()
    shadow.mat('vp', vp.elements)
    shadow.int('throughGlass', Number(cascade === 'windows'))
    shadow.v2('nearStreet', street ? streetCenter.x : 1e6, street ? streetCenter.z : 1e6)
    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(1.18, 2)
    gl.clear(gl.DEPTH_BUFFER_BIT)
    frustum.setFromProjectionMatrix(vp)
    const e = vp.elements
    const lens: Lens = {
      eye: camera.position,
      pixels: 0.5 * target.w * Math.hypot(e[0], e[4], e[8]),
      parallel: true,
    }
    store.begin(frustum)
    for (let i = 0; i < (street ? cells.length : permanent); i++) {
      const mesh = cells[i]
      // Cards would turn to the visitor instead of the sun. They stand beyond the shadows anyway.
      if (!mesh.count || mesh.material === grove?.material) continue
      if (excluded(mesh)) continue
      const { name } = mesh.material as MeshStandardMaterial
      if (cascade === 'skyline' || cascade === 'roof') {
        if (name !== 'neighbourhood' && name !== 'skyline') continue
      } else if (!mesh.castShadow && !(street && (name === 'skyline' || i >= permanent))) continue
      if (!store.inside(mesh.boundingSphere!)) continue
      const shape = mesh === sculpture && cascade === 'sculpture' && mesh.userData.nearest
        ? mesh.userData.nearest : mesh.geometry
      store.select(mesh, lens, shape, perforated(mesh))
    }
    const casters = store.upload()
    let prior = -1
    for (const caster of casters) {
      const mat = caster.mesh.material as MeshStandardMaterial
      if (prior !== mat.id) {
        shadow.float('cut', mat.alphaTest)
        shadow.sampler('surface', 0, tex(mat.alphaTest ? mat.map : null))
        prior = mat.id
      }
      store.draw(caster, shadow)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    return vp
  }
  let disc = sunDisc(0), shadowPhase = 0
  function lighting(pass: ReturnType<typeof program>, eye: Vector3) {
    pass.v3('eye', eye.x, eye.y, eye.z)
    if (tier === 'ultra') pass.v2('disc', disc.x, disc.y)
    if (tier === 'leicht') pass.float('shadowPhase', shadowPhase)
    pass.v3('toSun', direction.x, direction.y, direction.z)
    pass.v2('hours', night, power)
    pass.mat('sunMatrix', sunMatrix.elements)
    pass.mat('roomMatrix', roomMatrix.elements)
    pass.sampler('skylight', 3, sun.depth!)
    pass.sampler('daylight', 4, room.depth!)
    pass.sampler('cold', 5, tex(m.east.map))
    pass.sampler('warm', 6, tex(m.west.map))
  }
  function material(mat: MeshStandardMaterial) {
    const { color: c, emissive: e, emissiveIntensity: k } = mat
    shader.v3('base', c.r, c.g, c.b)
    // What shines after dark says so in its material.
    const [r, g, b] = (mat.userData.night as number[] | undefined) ?? [0, 0, 0]
    shader.v3('emission', (e ? e.r * k : 0) + r * night, (e ? e.g * k : 0) + g * night, (e ? e.b * k : 0) + b * night)
    shader.int('finish', finish(mat))
    shader.float('strength', mat.normalMap ? mat.normalScale.x : 0)
    shader.float('rough', mat.roughness ?? 1)
    shader.float('metal', mat.metalness ?? 0)
    shader.float('cut', mat.alphaTest)
    shader.float('scale', mat.userData.scale ?? 1)
    shader.int('planar', Number(!!mat.userData.scale && !mat.userData.wrap))
    shader.sampler('surface', 0, shown(mat))
    shader.sampler('relief', 1, tex(mat.normalMap))
    shader.sampler('roughnessMap', 2, tex(mat.roughnessMap))
  }
  const walls = occlusion(gl, quality.thrifty ? 96 : 320)
  const candidates: InstancedMesh[] = []
  let lastEye = new Vector3()
  // Seen from the street, rows of houses hide these blocks. Water and floors never show them.
  const blocks = new Set(cells.filter((mesh) => mesh.geometry.name.startsWith('Litoral / Distrito')))
  type Bucket = ReturnType<typeof store.upload>[number]
  const batches: Bucket[][] = surfaces.map(() => [])
  const sways = (mat: MeshStandardMaterial) => (mat === grove?.material ? -grove.views : Number(mat.name === 'leaf'))
  /** What a surface shows: the sheet with the distant trees, or its own picture. */
  const shown = (mat: MeshStandardMaterial) => (mat === grove?.material ? cards! : tex(mat.map))
  const pierce = new WeakMap<InstancedMesh, boolean>()
  // The openings of stairs and lifts, see lowerHole() in depth.frag. They end at y = 0.24.
  const openings = [
    ...[-21, 21].map((x) => [x, -81.8, 2.827]),
    ...[-31, 31].map((x) => [x, -85, 1.345]),
    [184, -108, 1.345],
  ].map(([x, z, r]) => new Box3(new Vector3(x - r, -Infinity, z - r), new Vector3(x + r, 0.25, z + r)))
  const copy = new Matrix4(),
    extent = new Box3()
  /** Whether one of the copies reaches into an opening. */
  function opened(mesh: InstancedMesh) {
    const { geometry: g, boundingSphere } = mesh
    if (boundingSphere!.center.y - boundingSphere!.radius >= 0.25) return false
    if (!openings.some((o) => o.intersectsSphere(boundingSphere!))) return false
    if (!g.boundingBox) g.computeBoundingBox()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, copy)
      extent.copy(g.boundingBox!).applyMatrix4(copy)
      if (openings.some((o) => o.intersectsBox(extent))) return true
    }
    return false
  }
  /** Coarse houses and trees make room for the detailed ones. Their texture height marks them. */
  function gives(mesh: InstancedMesh) {
    const uv = mesh.geometry.attributes.uv
    if (!uv) return false
    // The points may have been handed to the graphics card for good.
    if (!uv.array.length) return true
    for (let i = 0; i < uv.count; i++) if (uv.getY(i) < -766) return true
    return false
  }
  // Only surfaces at these openings, cut-outs, leaves and the coarse city need the
  // slower test. Everything else can use early depth rejection.
  function perforated(mesh: InstancedMesh) {
    let known = pierce.get(mesh)
    if (known === undefined) {
      const mat = mesh.material as MeshStandardMaterial
      known =
        mat.alphaTest > 0 ||
        sways(mat) !== 0 ||
        finish(mat) === styles.STREETDETAIL ||
        (family.get(finish(mat))! >= firstOfCity && gives(mesh)) ||
        (!store.isStreamed(mesh) && !store.isRide(mesh) && opened(mesh))
      pierce.set(mesh, known)
    }
    return known
  }
  const coefficients = Array.from({ length: 9 }, (_, i) => `sh[${i}]`)
  function paintSky(inverse: Matrix4, eye: Vector3, chart: boolean) {
    sky.use()
    sky.int('chart', Number(chart))
    sky.mat('invVP', inverse.elements)
    sky.v3('eye', eye.x, eye.y, eye.z)
    sky.float('clock', clock)
    sky.v3('toSun', direction.x, direction.y, direction.z)
    sky.v2('hours', night, power)
    sky.sampler('atmosphere', 7, tex(scene.environment))
    if (chart) fullscreen()
    else {
      // The fullscreen triangle lies at far depth. Run procedural clouds,
      // sea and stars only on samples not already covered by the building.
      gl.depthFunc(gl.LEQUAL)
      gl.depthMask(false)
      gl.bindVertexArray(null)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      gl.depthMask(true)
      gl.depthFunc(gl.LESS)
    }
  }
  /** The lanterns nearest to the viewer. The last of them fade in from nothing. */
  const glowing = new Float32Array(quality.defines.LAMPS * 4)
  let burning = 0
  function kindle({ x, y, z }: Vector3) {
    const all = [...lanterns.map((l) => [...l, 17]), ...heads.flatMap((h) => (h as () => number[][])().map((l) => [...l, 30]))].map((l) => ({
      l,
      d: Math.hypot(l[0] - x, l[1] - y, l[2] - z),
    }))
    all.sort((a, b) => a.d - b.d)
    const edge = all[quality.defines.LAMPS]?.d ?? 1e4
    burning = Math.min(all.length, quality.defines.LAMPS)
    for (let i = 0; i < burning; i++) {
      const { l, d } = all[i]
      glowing.set([l[0], l[1], l[2], l[3] * Math.min(1, (edge - d) / (0.25 * edge))], i * 4)
    }
  }
  const plane = new Matrix4().makeScale(1, -1, 1)
  // After rain the squares and streets around the visitor mirror the city.
  let rain = 0
  const puddles = new Box3()
  /** The water stands on the square, or lower down on the road. */
  function waterLevel({ x, z }: Vector3) {
    const within = (w: number, near: number, far: number) =>
      Math.min(w - Math.abs(x), z - near, far - z)
    const square = Math.max(within(44, -109, 19), Math.min(within(111, -101, 15), Math.abs(x) - 55))
    return -0.13 + 0.092 * Math.max(0, Math.min(1, 0.5 + square / 3))
  }
  function fullscreen() {
    gl.disable(gl.DEPTH_TEST)
    gl.bindVertexArray(null)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function view(
    target: ReturnType<typeof framebuffer>,
    vp: Matrix4,
    eye: Vector3,
    reflected: boolean,
    mirror: WebGLTexture,
    clipWalls: boolean,
    moving: boolean,
  ) {
    target.bind()
    gl.clear(gl.DEPTH_BUFFER_BIT)
    if (target.motion) {
      target.track()
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0])
      target.bind()
    }
    const inverse = vp.clone().invert()
    gl.enable(gl.DEPTH_TEST)
    frustum.setFromProjectionMatrix(vp)
    if (reflected) {
      // Paint only the part of the mirror image that water or floor can show.
      reflectionRect = mirrored(vp)
      if (reflectionRect) clipMirror(target)
    }
    const lakeVisible = reflected && (shining.includes(puddles) || frustum.intersectsBox(floorBounds[2]))
    // Earlier milestones leave the transept open. The completed building's
    // wall masks cannot occlude geometry across those gaps.
    if (studyYear !== undefined && studyYear < 2010) clipWalls = false
    const hidden = !clipWalls
      ? undefined
      : reflected
        ? lakeVisible
          ? undefined
          : (throughDoor(eye) ?? insideWalls(eye))
        : (behindPortal(eye) ?? insideWalls(eye))
    // This one allows for the steps between two choices, the others are exact.
    const doors = hidden || !clipWalls || reflected ? undefined : fromOutside(eye, moving ? stride : 0)
    const screen = hidden ?? doors
    const lens: Lens = {
      eye,
      // Ripples and polish blur the mirror image, so it needs less detail.
      pixels: ((reflected ? quality.mirrorDetail : 1) * quality.detail * gear().detail * target.h) / (2 * Math.tan((camera.fov * Math.PI) / 360)),
      parallel: false,
    }
    for (const list of batches) list.length = 0
    candidates.length = 0
    const cull = moving && !reflected
    if (cull) walls.begin(camera.quaternion.angleTo(priorTurn) > 1e-4 || camera.fov !== priorFov)
    const shape = (mesh: InstancedMesh) => (reflected && distantGeometry.get(mesh.geometry)) || mesh.geometry
    store.begin(frustum, moving ? lens : undefined, moving ? (reflected ? 'mirror' : 'eye') : undefined, !!hidden)
    const collect = (mesh: InstancedMesh, screened?: typeof hidden) =>
      store.select(mesh, lens, shape(mesh), perforated(mesh), screened)
    const underground =
      !reflected && eye.y < -3.15 && eye.x > -66 && eye.x < 196 && eye.z > -125 && eye.z < -19
    const low = Math.abs(eye.y) - elevation(eye.x, eye.z) < 30
    for (let i = 0; !underground && i < (streetLevel ? cells.length : permanent); i++) {
      const mesh = cells[i]
      if (!mesh.count) continue
      if (excluded(mesh)) continue
      if (low && blocks.has(mesh) && (reflected || (quality.thrifty && mesh.boundingSphere!.distanceToPoint(eye) > 1500))) continue
      if (!store.inside(mesh.boundingSphere!) || screen?.(mesh.boundingSphere!)) continue
      if (cull && mesh.instanceMatrix.usage !== DynamicDrawUsage) {
        candidates.push(mesh)
        if (walls.hidden(mesh)) continue
      }
      collect(mesh, screen)
    }
    if (!reflected && eye.x > -360 && eye.x < 500 && eye.z > -440 && eye.z < 300) {
      const nearStairs = Math.hypot(Math.abs(eye.x) - 21, eye.z + 81.8) < 12
      for (const mesh of eye.y < 1 || nearStairs ? subterranean.parts() : subterranean.entrances)
        if (mesh.count && frustum.intersectsObject(mesh)) collect(mesh)
    }
    for (const bucket of store.upload())
      batches[family.get(finish(bucket.mesh.material as MeshStandardMaterial))!].push(bucket)
    // Lay down depth first. The material shader then runs once per visible pixel.
    gl.colorMask(false, false, false, false)
    // Compilers may round the two vertex programs differently. Leave a hair of
    // room, and let the colour pass write the exact depth so ivy stays above its door.
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(0.4, 1.5)
    for (const holes of reflected ? [] : [false, true]) {
      // Leaves write their movement along with their depth.
      const tracing = holes && !!target.motion
      const pass = tracing ? trace : holes ? pierced : solid
      if (tracing) {
        target.track()
        gl.colorMask(true, true, true, true)
      }
      pass.use()
      pass.mat('vp', vp.elements)
      pass.float('clock', clock)
      if (holes) {
        pass.v3('eye', eye.x, eye.y, eye.z)
        pass.int('streetLevel', Number(streetLevel))
      }
      if (tracing) {
        pass.mat('priorVP', priorView.elements)
        pass.float('elapsed', stale ? 0 : elapsed)
        pass.int('water', 0)
      }
      for (const [k, list] of batches.entries()) {
        // Distant blocks come late, hide behind the rest and are cheap to paint.
        // Phones are short of triangles, not of these pixels.
        if (quality.thrifty && k === distant) continue
        for (const bucket of list) {
          const mat = bucket.mesh.material as MeshStandardMaterial
          if (bucket.holes !== holes || finish(mat) === styles.SUBLEVEL) continue
          pass.float('sway', sways(mat))
          if (holes) {
            pass.float('cut', mat.alphaTest)
            pass.sampler('surface', 0, mat.alphaTest || sways(mat) < 0 ? shown(mat) : tex(null))
          }
          store.draw(bucket, pass)
        }
      }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.colorMask(true, true, true, true)
    target.bind()
    let depthMode = -1
    for (const [k, list] of batches.entries()) {
      if (!list.length) continue
      shader = (night > 0 ? nocturne! : surfaces)[k]
      shader.use()
      lighting(shader, eye)
      shader.mat('skylineVP', skylineMatrix.elements)
      shader.mat('roofVP', roofMatrix!.elements)
      shader.sampler('skylineDepth', 14, skyline.depth!)
      shader.sampler('roofDepth', 15, roof.depth!)
      shader.mat('districtVP', districtMatrix.elements)
      shader.sampler('portraits', 12, tex(m.familia.userData.atlas))
      shader.sampler('districtDepth', 11, district.depth!)
      shader.mat('nicheVP', nicheMatrix.elements)
      shader.int('localShadow', Number(localShadow))
      shader.int('streetLevel', Number(streetLevel))
      shader.sampler('nicheDepth', 13, niche.depth!)
      shader.mat('entranceVP', detailMatrix.elements)
      shader.sampler('entranceDepth', 10, contact.depth!)
      shader.v2('viewport', target.w, target.h)
      shader.mat('vp', vp.elements)
      shader.int('reflected', Number(reflected))
      shader.mat('priorVP', priorView.elements)
      shader.float('elapsed', reflected || stale ? 0 : elapsed)
      shader.sampler('environment', 7, heaven.map)
      for (let i = 0; i < 9; i++)
        shader.v3(coefficients[i], heaven.harmonics[i * 3], heaven.harmonics[i * 3 + 1], heaven.harmonics[i * 3 + 2])
      shader.sampler('mirror', 8, mirror)
      shader.int('lampCount', night > 0 ? burning : 0)
      if (night > 0) shader.v4s('lamps[0]', glowing)
      shader.float('clock', clock)
      shader.v3('wet', rain, shining.includes(puddles) ? 2 : 1, level)
      let prior = -1
      for (const bucket of list) {
        const mat = bucket.mesh.material as MeshStandardMaterial
        if (prior !== mat.id) {
          material(mat)
          shader.float('sway', sways(mat))
          prior = mat.id
        }
        const single = reflected || finish(mat) === styles.SUBLEVEL
        const mode = single ? gl.LESS : gl.LEQUAL
        if (mode !== depthMode) gl.depthFunc(depthMode = mode)
        store.draw(bucket, shader)
      }
    }
    paintSky(inverse, eye, false)
    if (target.motion) {
      target.track()
      traces()
      target.bind()
    }
    gl.depthFunc(gl.LESS)
    gl.disable(gl.SCISSOR_TEST)
    if (cull) {
      const step = eye.distanceTo(lastEye)
      walls.test(candidates, vp, eye, 0.35 + 8 * Math.min(step, 3))
      lastEye.copy(eye)
    }
    return inverse
  }
  /** The movement of water and lifts, for all of them in sight. Follows the leaves in view(). */
  function traces() {
    trace.use()
    trace.float('sway', 0)
    // The depth is there already. Allow for programs that round differently.
    gl.depthMask(false)
    gl.depthFunc(gl.LEQUAL)
    gl.enable(gl.POLYGON_OFFSET_FILL)
    gl.polygonOffset(-0.4, -1.5)
    for (const list of batches) for (const bucket of list) {
      const mat = bucket.mesh.material as MeshStandardMaterial
      const water = mat.name === 'lake'
      if (!water && !store.moved(bucket.mesh)) continue
      trace.int('water', Number(water))
      trace.float('cut', mat.alphaTest)
      trace.sampler('surface', 0, tex(mat.alphaTest ? mat.map : null))
      store.draw(bucket, trace)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    gl.depthMask(true)
  }
  /** Light scattered in the lens: halve the picture step by step, then add the steps up again. */
  function bloom() {
    gather.use()
    let source: Target = world
    for (const [i, target] of glow.entries()) {
      target.bind()
      gather.sampler('frame', 0, source.color!)
      gather.v2('pixel', 1 / source.w, 1 / source.h)
      gather.int('first', Number(!i))
      fullscreen()
      source = target
    }
    scatter.use()
    gl.enable(gl.BLEND)
    // Each step weighs a little less than the finer one before.
    gl.blendColor(0.62, 0.62, 0.62, 1)
    gl.blendFunc(gl.CONSTANT_COLOR, gl.ONE_MINUS_CONSTANT_COLOR)
    for (let i = glow.length - 1; i > 0; i--) {
      glow[i - 1].bind()
      scatter.sampler('frame', 0, glow[i].color!)
      scatter.v2('pixel', 1 / glow[i].w, 1 / glow[i].h)
      fullscreen()
    }
    gl.disable(gl.BLEND)
  }
  type Target = ReturnType<typeof framebuffer>
  let world: Target, developed: Target, mirror: Target, mist: Target, shades: Target
  let tiles: Target | undefined
  // Mirror images gathered over time. The first one belongs to the current frame.
  let floors: Target[] = []
  let glow: Target[] = []
  let past: Target, latest: Target
  const pace = pacemaker(quality, true)
  // A photograph and a visitor who stands still get every pixel.
  let posing = false,
    resting = false
  const budget = bufferBudget(quality.slow, quality.thrifty)
  const maxSide = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number
  let peak = 1
  let changing = false
  const smooth = { ...pace.step }
  const gear = () => posing ? quality.steps[0] : smooth
  let detailTime = 0
  function refineDetail() {
    const now = performance.now()
    const weight = 1 - Math.exp(-Math.min(80, now - detailTime) / 135)
    changing = budget.advance(now - detailTime, pace.sharp, resting, pace.step.soft, peak)
    fit()
    detailTime = now
    const goal = resting ? quality.steps[0] : pace.step
    for (const key of ['detail', 'contact'] as const) {
      const gap = goal[key] - smooth[key]
      if (Math.abs(gap) < (key === 'detail' ? 0.002 : 0.2)) smooth[key] = goal[key]
      else {
        smooth[key] += gap * weight
        changing = true
      }
    }
  }
  /** Share of the display resolution used for the scene. The temporal filter rebuilds the full size. */
  const share = () => native * (posing ? 1 : budget.scale)
  /** The part of the screen's resolution this device is meant to calculate. The filter adds the rest. */
  let native = 1
  /** For how many frames in a row the mirror image has been gathered. */
  let mirrorAge = 0
  let lastMirror = -Infinity
  let stale = true
  const target = (factor: number, mode: 'scene' | 'blur' | 'visibility' | 'radiance', levels = 1, moves = false) =>
    framebuffer(gl, Math.ceil(canvas.width * factor), Math.ceil(canvas.height * factor), mode, hdr, levels, moves)
  const mirrorLimit = tier === 'ultra' ? 1 : quality.mirror
  const hazeLimit = tier === 'ultra' ? 1 : quality.thrifty ? .42 : .5
  const bloomLimit = quality.thrifty ? .75 : 1
  // The history buffers are output-sized. Only the current samples change
  // footprint, so reprojection always sees a complete previous frame.
  function fit() {
    if (!world) return
    const size = share()
    const effects = posing ? 1 : budget.soft
    const region = (t: Target, factor: number) => t.region(canvas.width * factor, canvas.height * factor)
    region(world, size)
    region(developed, size)
    // Reconstruct moving contact shadows from a quarter as many evaluations.
    // Use the full target for stationary detail and exports.
    region(shades, size * (tier === 'leicht' && !resting && !posing ? 0.5 : 1))
    region(mirror, mirrorLimit * effects)
    region(mist, hazeLimit * effects)
    const glowScale = bloomLimit * Math.min(1, size) * Math.sqrt(effects)
    for (let i = 0; i < glow.length; i++) region(glow[i], glowScale / (2 << i))
  }
  let capacity = 0, photoTargets = false
  function resize(width = innerWidth, height = innerHeight, fine = 0) {
    // The finished picture may be larger than what is drawn. A browser would enlarge it with blur.
    const size = fine ? { ratio: fine, native: 1 } : renderSize(tier, touch, width, height, devicePixelRatio)
    const ratio = size.ratio
    native = size.native
    const w = Math.max(1, Math.round(width * ratio))
    const h = Math.max(1, Math.round(height * ratio))
    peak = peakScale(tier === 'ultra' && !posing, w, h, maxSide)
    const allocation = native * peak
    if (photoTargets === posing && capacity === allocation && latest && latest.w === w && latest.h === h && canvas.width === w && canvas.height === h) {
      fit()
      return
    }
    canvas.width = w
    canvas.height = h
    camera.aspect = canvas.width / canvas.height
    camera.updateProjectionMatrix()
    for (const t of [tiles, past, latest, world, shades, developed, mirror, mist, ...floors, ...glow]) t?.free()
    capacity = allocation
    photoTargets = posing
    world = target(capacity, 'scene', 1, quality.moves)
    // Ultra encodes coloured diffuse visibility and direct visibility in
    // RGBA8. The other tiers need only two scalar values (RG8).
    shades = tier === 'ultra'
      ? framebuffer(gl, world.w, world.h, 'blur', false)
      : target(capacity, 'visibility')
    // Tone mapping already clamps these samples to display range. Retain
    // floating-point history and lighting, including on low-memory devices.
    developed = quality.thrifty && !posing
      ? framebuffer(gl, world.w, world.h, 'blur', false)
      : target(capacity, 'blur')
    mirror = target(mirrorLimit, 'scene')
    const levels = Math.min(6, 1 + Math.floor(Math.log2(Math.max(mirror.w, mirror.h))))
    floors = [target(mirrorLimit, 'blur', levels), target(mirrorLimit, 'blur', levels)]
    mirrorAge = 0
    dimmed = false
    // Bloom and air contain only positive RGB. Store both in four bytes
    // per texel when the driver supports renderable packed floats.
    const radiance = packed ? 'radiance' : 'blur'
    mist = target(hazeLimit, radiance)
    // As wide as the longest blur, 1/54 of the height.
    tiles = quality.motionBlur ? framebuffer(gl, Math.ceil(canvas.width / (canvas.height / 54)), 54, 'blur', hdr) : undefined
    glow = Array.from({ length: quality.thrifty ? 5 : 6 }, (_, i) => target(bloomLimit / (2 << i), radiance))
    fit()
    past = target(1, 'blur')
    latest = target(1, 'blur')
    stale = true
  }
  /** Average frame time in milliseconds. Returns true when the picture has changed. */
  function adapt(time: number, seconds: number) {
    if (resting) return false
    const resized = budget.observe(time, seconds, pace.sharp, pace.even, pace.step === quality.steps[0] ? peak : 1)
    return pace.judge(time, seconds) || resized
  }
  function rest(still: boolean) {
    resting = still
    return resting
  }
  const halton = (i: number, base: number) => {
    let f = 1,
      r = 0
    for (; i; i = Math.floor(i / base)) r += (f /= base) * (i % base)
    return r
  }
  // The first sample is unshifted, the others spread evenly over the pixel.
  const offsets = Array.from({ length: tier === 'ultra' ? 128 : 64 }, (_, i) => (i ? [halton(i, 2) - 0.5, halton(i, 3) - 0.5] : [0, 0]))
  let clock = 0,
    tick = 0
  let priorView = new Matrix4(),
    priorMirror = new Matrix4()
  const priorEye = new Vector3(),
    priorTurn = new Quaternion()
  let priorFov = 0
  // Seconds since the last frame, 0 while the picture stands still.
  let gathered = 1
  let elapsed = 0,
    riding = false
  const floorBounds = [
    new Box3(new Vector3(-22.52, -0.16, -90), new Vector3(22.52, 0.025, 0)),
    new Box3(new Vector3(-30, -0.16, -75), new Vector3(30, 0.025, -45)),
    new Box3(new Vector3(69.95, -0.03, -78.1), new Vector3(94.05, 0.03, -41.9)),
  ]
  const pond = floorBounds.slice(2)
  let shining = floorBounds,
    level = 0
  let dimmed = false
  /** Without a mirror image polished stone reflects an even, warm half-light. */
  function dim() {
    if (dimmed) return
    dimmed = true
    floors[0].bind()
    gl.clearBufferfv(gl.COLOR, 0, [0.1, 0.078, 0.055, 1])
    floors[0].soften()
    mirrorAge = 0
  }
  /**
   * Gather the mirror image over several frames, following what it shows. The
   * filter of the finished picture follows the floor instead and would let every
   * bright window in it flicker as soon as somebody walks.
   */
  function calmed(steady: Matrix4, sample: number, moving: boolean) {
    floors.reverse()
    const [now, before] = floors
    if (stale || (!moving && !sample)) mirrorAge = 0
    now.bind()
    calm.use()
    calm.sampler('frame', 0, mirror.color!)
    calm.sampler('depth', 1, mirror.depth!)
    calm.sampler('history', 2, before.color!)
    calm.mat('reproject', priorMirror.multiply(steady.clone().invert()).elements)
    calm.v2('pixel', 1 / mirror.w, 1 / mirror.h)
    calm.v2('offset', offsets[sample][0], offsets[sample][1])
    calm.v2('screenSize', now.w, now.h)
    calm.float('spacing', now.w / mirror.w)
    calm.int('deep', Number(hdr))
    calm.float('nearClip', camera.near)
    calm.float('farClip', camera.far)
    calm.int('fresh', Number(!mirrorAge))
    calm.int('still', Number(!moving))
    calm.float('weight', moving ? Math.max(0.1, 1 / ++mirrorAge) : 1 / ++mirrorAge)
    if (reflectionRect) {
      gl.clearBufferfv(gl.COLOR, 0, [0.1, 0.078, 0.055, 1])
      clipMirror(now)
    }
    fullscreen()
    gl.disable(gl.SCISSOR_TEST)
    now.soften()
    priorMirror = steady
  }
  const corner = new Vector4()
  let reflectionRect: readonly number[] | undefined
  function clipMirror(target: Target) {
    const [x0,y0,x1,y1] = reflectionRect!
    const left = Math.floor((x0*.5+.5)*target.w), low = Math.floor((y0*.5+.5)*target.h)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(left,low,Math.ceil((x1*.5+.5)*target.w)-left,Math.ceil((y1*.5+.5)*target.h)-low)
  }
  // Clip against the water horizon even when part of the floor is behind
  // the camera. Include enough guard pixels for the rough reflection mip chain.
  function mirrored(vp: Matrix4) {
    let left=1,right=-1,bottom=1,top=-1
    const eye=camera.position
    const doorway=shining===floorBounds && eye.x>33 && Math.abs(eye.z+60)<13 &&
      eye.y>0 && eye.y<12 && !frustum.intersectsBox(floorBounds[2]) && studyYear===undefined
    for(const box of doorway?[doorBounds]:shining){
      if(!doorway&&!frustum.intersectsBox(box))continue
      const {min,max}=box
      for(let i=0;i<(doorway?8:4);i++){
        corner.set(i&1?min.x:max.x,doorway && (i&4)?-eye.y:level,i&2?min.z:max.z,1).applyMatrix4(vp)
        if(corner.w<.1){left=bottom=-1;right=top=1;break}
        left=Math.min(left,corner.x/corner.w)
        right=Math.max(right,corner.x/corner.w)
        bottom=Math.min(bottom,corner.y/corner.w)
        top=Math.max(top,corner.y/corner.w)
      }
    }
    if(left>=right)return
    const e=camera.matrixWorld.elements
    const slope=Math.tan(camera.fov*Math.PI/360)
    if(e[5]>.05 && eye.y>level+.05 && !shining.includes(puddles))
      top=Math.min(top,(e[9]+Math.abs(e[1])*slope*camera.aspect)/(e[5]*slope))
    const padX=.05+64/mirror.w, padY=.08+64/mirror.h
    const x0=Math.max(-1,left-padX), x1=Math.min(1,right+padX)
    const y0=Math.max(-1,bottom-padY),y1=Math.min(1,top+padY)
    if(x0>=x1||y0>=y1)return
    const crop = new Matrix4().makeScale(2 / (x1 - x0), 2 / (y1 - y0), 1)
    crop.setPosition(-(x1 + x0) / (x1 - x0), -(y1 + y0) / (y1 - y0), 0)
    frustum.setFromProjectionMatrix(crop.multiply(vp))
    return [x0, y0, x1, y1] as const
  }
  const doorBounds = new Box3(new Vector3(29.92, -0.15, -63.55), new Vector3(30.08, 8.53, -56.45))
  function recentred() {
    const { x, z } = camera.position
    if (Math.hypot(x - cityCenter.x, z - cityCenter.z) <= 1060) return false
    if (Math.hypot(x, z + 45) < 900) cityCenter.set(0, 30, -45)
    else cityCenter.set(x, elevation(x, z) + 30, z)
    return true
  }
  /** Light for a new hour. In portions, so that the loading bar can move in between. */
  function* relight(defer = false) {
    if (!needsSun) return
    // The sky comes first: reading it back would otherwise wait for all the shadows.
    heaven.bake(() => paintSky(new Matrix4(), camera.position, true), fullscreen, defer)
    yield
    const elsewhere = recentred()
    skylineMatrix = shadowMap('skyline')
    yield
    if (!roofMatrix || elsewhere) {
      roofMatrix = shadowMap('roof')
      if (defer) yield
    }
    districtMatrix = shadowMap('city')
    yield
    sunMatrix = shadowMap('basilica')
    yield
    roomMatrix = shadowMap('windows')
    if (defer) {
      yield
      detailMatrix = shadowMap('entrance')
      yield
      if (localShadow) {
        streetCenter.set(camera.position.x, elevation(camera.position.x, camera.position.z) + 11, camera.position.z)
        nicheMatrix = shadowMap('street')
      } else {
        nicheMatrix = shadowMap('sculpture')
      }
      needsSun = false
      relit = false
    } else {
      needsSun = false
      relit = true
    }
    yield
  }
  /** A single still sample. Repeated calls with a rising index refine the same view. */
  const render = (sample = 0, clipWalls = true) => compose(sample, clipWalls, false)
  /** The next frame of a moving picture. Time is in seconds. */
  function live(time: number, noBlur = false) {
    elapsed = Math.min(0.1, Math.max(0, time - clock))
    clock = time
    riding = store.advance()
    // The fewer samples a picture has, the more pictures share the work.
    const period = resting && tier === 'ultra' ? 64 : share() < 0.99 ? 16 : 8
    compose((++tick % period) + 1, true, true, noBlur)
  }
  function compose(sample: number, clipWalls: boolean, moving: boolean, noBlur = false) {
    if (tier === 'ultra') disc = sunDisc(sample)
    if (tier === 'leicht') shadowPhase = sample * 2.39996323
    if (!posing) refineDetail()
    heaven.poll()
    if (gliding !== undefined && moving) {
      // One shadow map a frame keeps a day in fast motion smooth.
      if (!flow) {
        setClock(gliding)
        stale = false
        gliding = undefined
        flow = relight(true)
      }
    }
    if (flow && moving) {
      if (flow.next().done) flow = undefined
    } else {
      flow = undefined
      for (const _ of relight());
    }
    const { x, z } = camera.position
    const altitude = camera.position.y - elevation(x, z)
    streetLevel = !!ground && altitude < 115
    if (streetLevel && (moving || !sample)) for (const layer of layers) layer.update(x, z, altitude)
    if (night > 0) kindle(camera.position)
    const priorStreet = localShadow
    localShadow = streetLevel && Math.max(Math.abs(x), Math.abs(z + 45)) > 88
    if (
      localShadow &&
      (relit || !priorStreet || Math.hypot(x - streetCenter.x, z - streetCenter.z) > 20)
    ) {
      streetCenter.set(x, elevation(x, z) + 11, z)
      nicheMatrix = shadowMap('street')
    }
    // Reuse the contact atlas on whichever portico is currently closest.
    // A two metre deadband prevents rebuilding it at every step near a tie.
    const previous = porch
    for (let i = 0; i < porches.length; i++) {
      if (camera.position.distanceTo(porches[i]) + 2 < camera.position.distanceTo(porches[porch])) porch = i
    }
    if (previous !== porch || relit) detailMatrix = shadowMap('entrance')
    // The small depth texture resolves millimetre-scale folds and edges.
    // Move it only when close to a different group, not at every camera step.
    const oldRecess = recess
    for (const [i, p] of recesses.entries()) {
      const gap = camera.position.distanceTo(p)
      if (gap < 13 && gap + 0.407 < camera.position.distanceTo(recesses[recess])) recess = i
    }
    if (!localShadow && (oldRecess !== recess || relit || priorStreet))
      nicheMatrix = shadowMap('sculpture')
    relit = false
    if (recentred()) {
      skylineMatrix = shadowMap('skyline')
      roofMatrix = shadowMap('roof')
    }
    // Conserve depth precision at altitude. At 250 m a 9 cm near plane
    // gives only a few depth values between the paving and the road.
    const farView = Math.max(0, Math.min(1, (altitude - 45) / 90))
    const offTower = Math.max(
      0,
      Math.min(1, (Math.hypot(camera.position.x, camera.position.z + 45) - 42) / 45),
    )
    const clip = 0.09 + 1.04 * farView * farView * offTower
    // Use the same far plane for the terrain, streets and depth reconstruction.
    const range = 9700
    if (camera.near !== clip || camera.far !== range) {
      camera.far = range
      camera.near = clip
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
    const steady = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const projection = camera.projectionMatrix.clone()
    projection.elements[8] += (2 * offsets[sample][0]) / world.w
    projection.elements[9] += (2 * offsets[sample][1]) / world.h
    const vp = new Matrix4().multiplyMatrices(projection, camera.matrixWorldInverse)
    const eye = camera.position
    const floorInView = camera.rotation.x < (camera.fov * Math.PI) / 360 + 0.02
    frustum.setFromProjectionMatrix(vp)
    const inChurch = Math.abs(eye.x) < 30 && eye.z > -92 && eye.z < 0
    const outside = eye.x > 31 && Math.abs(eye.z + 60) < 14 && eye.y < 28
    const floorVisible =
      clipWalls && outside
        ? frustum.intersectsBox(doorBounds)
        : frustum.intersectsBox(floorBounds[0]) || frustum.intersectsBox(floorBounds[1])
    // Phones leave the church floor without its mirror image as long as it is only seen through a door.
    const away = quality.thrifty && (Math.abs(eye.x) > 33 || eye.z > 6 || eye.z < -92)
    shining = away ? pond : floorBounds
    // The church stands between the western streets and the pond.
    const behind = eye.x < -33 && eye.y < 20
    const damp = rain > 0 && !quality.thrifty && !inChurch && eye.y > 0 && eye.y < 30
    if (damp) {
      puddles.min.set(eye.x - 80, -0.14, eye.z - 80)
      puddles.max.set(eye.x + 80, 0.02, eye.z + 80)
      shining = [...floorBounds, puddles]
    }
    level = damp ? waterLevel(eye) : 0
    plane.elements[13] = 2 * level
    const reflect =
      (damp && floorInView) ||
      eye.y > 0 && floorInView && ((floorVisible && !away) || (!behind && frustum.intersectsBox(floorBounds[2])))
    if (away && !reflect) dim()
    else dimmed = false
    // Keep a converged reflection while only dust and leaves animate.
    // Use the unjittered matrix, including the projection, for exact camera
    // equality. Lighting changes, lifts and still exports always redraw.
    const reuseMirror = quality.thrifty && moving && resting && !changing &&
      !stale && !riding && !flow && !gliding && mirrorAge >= 8 &&
      clock > 0 && clock >= lastMirror && clock - lastMirror < 1 / 12 &&
      steady.equals(priorView)
    if (!reflect) mirrorAge = 0
    else if (!reuseMirror) {
      lastMirror = clock
      // Its pixels are larger, so their samples spread wider.
      const wide = camera.projectionMatrix.clone()
      wide.elements[8] += (2 * offsets[sample][0]) / mirror.w
      wide.elements[9] += (2 * offsets[sample][1]) / mirror.h
      view(
        mirror,
        wide.multiply(camera.matrixWorldInverse).multiply(plane),
        new Vector3(eye.x, 2 * level - eye.y, eye.z),
        true,
        tex(),
        clipWalls,
        moving,
      )
      calmed(steady.clone().multiply(plane), sample, moving)
    }
    const inverse = view(world, vp, eye, false, floors[0].color!, clipWalls, moving)
    if (beacons && night > 0 && eye.y > 0) {
      beacon.use()
      beacon.mat('vp', vp.elements)
      beacon.v3('eye', eye.x, eye.y, eye.z)
      beacon.float('scale', world.h / Math.tan((camera.fov * Math.PI) / 360) / 2)
      beacon.float('night', night)
      gl.bindVertexArray(beaconList!)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
      gl.drawArrays(gl.POINTS, 0, beacons.length / 3)
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      gl.bindVertexArray(null)
    }
    const beams = Math.abs(eye.x) < 36 && eye.y > 0 && eye.y < 42 && eye.z < 2 && eye.z > -92
    if (beams) {
      particles.use()
      lighting(particles, eye)
      particles.mat('vp', vp.elements)
      particles.float('scale', world.h)
      particles.float('clock', clock)
      gl.bindVertexArray(null)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE)
      gl.drawArrays(gl.POINTS, 0, quality.dust)
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      mist.bind()
      air.use()
      lighting(air, eye)
      air.float('noiseOffset', ((moving ? tick % 64 : sample) * 0.618034) % 1)
      air.mat('invVP', inverse.elements)
      air.sampler('depth', 0, world.depth!)
      air.v2('sceneSize', world.w, world.h)
      fullscreen()
    }
    bloom()
    shades.bind()
    shade.use()
    const y = Math.tan((camera.fov * Math.PI) / 360)
    const toLight = direction.clone().transformDirection(camera.matrixWorldInverse)
    shade.sampler('frame', 0, world.color!)
    shade.sampler('depth', 1, world.depth!)
    shade.v2('pixel', 1 / world.w, 1 / world.h)
    shade.v2('extent', y * camera.aspect, y)
    shade.v3('sunView', toLight.x, toLight.y, -toLight.z)
    shade.float('nearClip', camera.near)
    shade.float('farClip', camera.far)
    shade.float('reach', gear().contact)
    if (tier === 'ultra') shade.float('bounceGain', posing ? 1 : Math.max(0, 2 * budget.soft - 1))
    shade.float('turn', moving ? tick % 64 : sample)
    fullscreen()
    developed.bind()
    finishPass.use()
    finishPass.float('nearClip', camera.near)
    finishPass.float('farClip', camera.far)
    finishPass.sampler('frame', 0, world.color!)
    finishPass.sampler('depth', 1, world.depth!)
    finishPass.sampler('air', 2, mist.color!)
    finishPass.sampler('glow', 3, glow[0].color!)
    finishPass.sampler('shade', 4, shades.color!)
    if (tier === 'leicht') finishPass.v2('shadeSize', shades.w, shades.h)
    finishPass.v2('airSize', mist.w, mist.h)
    finishPass.v2('glowSize', glow[0].w, glow[0].h)
    finishPass.int('shafts', Number(beams))
    finishPass.v2('pixel', 1 / world.w, 1 / world.h)
    const k = Math.max(
      0,
      Math.min(1, (35 - Math.abs(eye.x)) / 10, (eye.z + 94) / 6, (4 - eye.z) / 6, (47 - eye.y) / 10),
    )
    // Indoors the eye opens, and the soft light of the glass needs a firmer curve.
    const indoors = k * k * (3 - 2 * k)
    finishPass.float('exposure', 1.5 + 3.7 * indoors)
    finishPass.float('look', 1.3 + 0.52 * indoors)
    fullscreen()
    // Resolve in display space, where a single bright leaf cannot dominate.
    ;[past, latest] = [latest, past]
    latest.bind()
    temporal.use()
    temporal.sampler('frame', 0, developed.color!)
    temporal.sampler('depth', 1, world.depth!)
    temporal.sampler('history', 2, past.color!)
    if (world.motion) temporal.sampler('drift', 3, world.motion)
    const reproject = priorView.clone().multiply(steady.clone().invert())
    temporal.mat('reproject', reproject.elements)
    temporal.v2('pixel', 1 / world.w, 1 / world.h)
    temporal.v2('offset', offsets[sample][0], offsets[sample][1])
    temporal.v2('screenSize', canvas.width, canvas.height)
    temporal.float('spacing', canvas.width / world.w)
    temporal.int('deep', Number(hdr))
    temporal.float('nearClip', camera.near)
    temporal.float('farClip', camera.far)
    // After a jump the first pictures count in full, so that detail gathers quickly.
    if (stale) gathered = 1
    temporal.int('fresh', Number(stale || (!moving && !sample)))
    temporal.int('still', Number(!moving))
    temporal.float('weight', moving ? Math.max(0.1, 1 / ++gathered) : 1 / (sample + 1))
    fullscreen()
    let picture = latest
    // Only a moving camera or lift leaves visible trails.
    const travelled = eye.distanceTo(priorEye) + 2 * camera.quaternion.angleTo(priorTurn)
    if (!noBlur && tiles && elapsed > 0 && !stale && (travelled > 0.0008 || riding)) {
      const shutter = Math.min(1.3, 1 / 120 / elapsed)
      for (const pass of [reach, smear]) {
        // Temporal resolve consumed the previous history. Its buffer is now free
        // until the next swap, when resolve overwrites it with a new frame.
        const target = pass === reach ? tiles : past
        target.bind()
        pass.use()
        pass.v2('sceneSize', world.w, world.h)
        pass.sampler('depth', 1, world.depth!)
        pass.sampler('drift', 3, world.motion!)
        pass.mat('reproject', reproject.elements)
        pass.float('shutter', shutter)
        pass.float('aspect', camera.aspect)
        pass.float('limit', 1 / 54)
        if (pass === smear) {
          pass.sampler('frame', 0, latest.color!)
          pass.sampler('tiles', 2, tiles.color!)
          pass.v2('screenSize', canvas.width, canvas.height)
          pass.float('nearClip', camera.near)
          pass.float('farClip', camera.far)
          pass.float('turn', tick % 64)
        }
        fullscreen()
      }
      picture = past
    }
    priorView = steady
    priorEye.copy(eye)
    priorTurn.copy(camera.quaternion)
    priorFov = camera.fov
    stale = false
    present(picture)
  }

  // Both passes use the same drawing buffer. Keep only its last colour until
  // the higher-detail shading converges. No second context or camera is needed.
  let preview: WebGLTexture | undefined
  let transitionStart = Infinity
  function beginRefinement(reduced: boolean) {
    if (preview) gl.deleteTexture(preview)
    preview = undefined
    if (reduced) return
    preview = gl.createTexture()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, preview)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.copyTexImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 0, 0, canvas.width, canvas.height, 0)
    unbound()
    transitionStart = Infinity
  }
  function continueRefinement() {
    if (!preview) return
    transitionStart = performance.now()
    function advance() {
      changed()
      if (preview) requestAnimationFrame(advance)
    }
    advance()
  }
  function present(picture: Target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, canvas.width, canvas.height)
    output.use()
    output.sampler('frame', 0, picture.color!)
    const blend = preview ? Math.max(0, Math.min(1, (performance.now() - transitionStart) / 460)) : 1
    if (preview && blend === 1) {
      gl.deleteTexture(preview)
      preview = undefined
      unbound()
    }
    output.sampler('initial', 1, preview ?? picture.color!)
    output.float('refinement', blend)
    // A picture that is enlarged on its way to the screen needs a firmer hand.
    const whole = Math.min(1, canvas.width / (innerWidth * devicePixelRatio) * share())
    output.float('crisp', 0.13 + Math.min(0.05, 0.25 * (1 - whole)))
    fullscreen()
  }
  /**
   * Look around once without showing it. Whatever stands behind the visitor
   * reaches the graphics card now and not during the first quick turn.
   */
  function* lookAround(steps = 8) {
    const head = camera.quaternion.clone()
    for (let i = 1; i < steps; i++) {
      camera.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), (i * 2 * Math.PI) / steps).multiply(head)
      camera.updateMatrixWorld()
      const vp = new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      camera.quaternion.copy(head)
      camera.updateMatrixWorld()
      view(world, vp, camera.position, false, floors[0].color!, true, false)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.flush()
      yield i / steps
    }
  }
  /**
   * Night has programs of its own, so that a visit by day neither waits nor pays
   * for them. They are translated on the side once the building stands.
   */
  function prepareNight() {
    return (evening ??= (async () => {
      const list = prepared.nocturne()
      if (!(await waitForPrograms(gl, list, 40))) return
      equip(list)
      nocturne = list
      canvas.dataset.night = ''
      if (waitingForNight) {
        gliding = undefined
        setClock(wanted)
        changed()
      }
    })())
  }
  let gliding: number | undefined
  let flow: Generator | undefined
  function setRain(on: boolean) {
    if (rain === Number(on)) return
    rain = Number(on)
    stale = true
  }
  function setClock(hour: number) {
    const [darkness, strength] = nightfall(hour, season)
    // Winter needs lamps even in the morning. Keep the last complete lighting
    // until the programs are ready, then apply only the latest requested time.
    waitingForNight = darkness > 0 && !nocturne
    if (waitingForNight) {
      void prepareNight()
      return
    }
    // A partially finished time-lapse pass would otherwise mark the new
    // shadows complete while some maps still belong to the previous hour.
    flow = undefined
    m.time.value = hour
    direction.copy(sunDirection(hour, season))
    night = darkness
    power = strength
    needsSun = true
    // Thin twigs would keep the light of the old hour for a while.
    stale = true
  }
  let wanted = m.time.value
  /** Resolves once the graphics card has caught up. */
  async function settled(signal?: AbortSignal) {
    const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    if (!fence) throw Error('WebGL fence unavailable')
    try {
      gl.flush()
      while (!signal?.aborted) {
        const state = gl.clientWaitSync(fence, 0, 0)
        if (state === gl.WAIT_FAILED) throw Error('WebGL fence failed')
        if (state !== gl.TIMEOUT_EXPIRED) break
        await new Promise((next) => setTimeout(next, 24))
      }
    } finally {
      gl.deleteSync(fence)
    }
  }
  return {
    render,
    // WebGL may discard the default framebuffer after compositing. Reuse
    // the resolved still for export without rendering the geometry again.
    presentStill: () => present(latest),
    setRain,
    live,
    beginRefinement,
    continueRefinement,
    settled,
    relight,
    refresh: tex.refresh,
    upgrade(entrance: boolean) {
      if (entrance) {
        void store.prepare(cells.filter(mesh => mesh.geometry.userData.entrancePart !== undefined))
        relit = true
      } else needsSun = true
      stale = true
      changed()
    },
    /** Resolves once distant objects have their coarser shapes. */
    simplified,
    /** Frees the memory of shapes that the graphics card already holds. */
    release: () => store.release(cells),
    /** Called when better shapes arrive, for a picture that stands still. */
    onChange: (call: () => void) => (changed = call),
    adapt,
    rest,
    get belowPeak() {
      return budget.scale !== peak || budget.soft !== 1
    },
    get resizing() {
      return changing
    },
    /** Thirty even pictures a second, as sixty are out of reach. */
    get even() {
      return pace.even
    },
    /** Everything that can give way has done so. */
    get strained() {
      return pace.even || budget.demand < 0.95
    },
    /** Pixels of the picture's height, weighed by the detail in use. */
    get detail() {
      return canvas.height * quality.detail * gear().detail
    },
    /** A sharp picture first, or a fluid one. */
    prefer(sharp: boolean) {
      pace.prefer(sharp)
    },
    /** Forget the previous picture after a jump to another place. */
    lookAround,
    cut() {
      stale = true
      walls.forget()
    },
    setLift: lifts.set,
    /** Keys and stops of the organ. */
    organ: keys,
    setLowerLift: subterranean.setLowerLift,
    warmUnderground: subterranean.warm,
    setSeason(next: Season) {
      if (season === next) return
      season = next
      gliding = undefined
      setClock(wanted)
      changed()
    },
    setStudyYear(year?: number) {
      if (year === studyYear) return
      studyYear = year
      needsSun = relit = stale = true
      walls.forget()
      changed()
    },
    setEra(next: Era) {
      if (era === next && !gloryFailed) return
      era = next
      ground?.setEra(next)
      if (next === 'complete' && !gloryMounted) {
        gloryFailed = false
        gloryPromise ??= import('../glory').then(({ buildGlory }) => {
          if (gloryMounted) return
          const added = buildGlory(m, ground)
          gloryMounted = true
          cells.splice(permanent, 0, ...added)
          permanent += added.length
          void store.prepare(added)
          needsSun = true
          relit = true
          stale = true
          walls.forget()
          changed()
        }).catch((error) => {
          gloryFailed = true
          gloryPromise = undefined
          console.warn(error)
          changed()
        })
      }
      needsSun = true
      relit = true
      stale = true
      walls.forget()
      changed()
    },
    resize,
    /** Enough for a still picture without visible steps. */
    samples: 16,
    /**
     * One picture of the selected frame, averaged from
     * many samples. The caller holds the walk still and calls resize() afterwards.
     */
    async photograph(request: PhotoRequest, samples: number, signal: AbortSignal, advance: (completed: number) => void) {
      // Freeze the requested time, including an unfinished time-lapse pass.
      // Never mix daylight and night shaders in the same exposure.
      if (gliding !== undefined || flow) {
        gliding = undefined
        setClock(wanted)
      }
      if (waitingForNight) {
        const cancelled = new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve(), { once: true })
        })
        await Promise.race([prepareNight(), cancelled])
        if (signal.aborted || !nocturne) return null
      }
      const size = photoFrame(request, gl.getParameter(gl.MAX_TEXTURE_SIZE))
      const fov = camera.fov
      posing = true
      try {
        // Render the crop directly. Narrow formats only trim the sides.
        camera.fov = croppedFov(fov, size.share)
        camera.updateProjectionMatrix()
        resize(size.width, size.height, 1)
        elapsed = 0
        for (let i = 0; i < samples; i++) {
          // Reading the canvas works only in the same breath as the last drawing.
          if (i % 4 === 3) {
            await settled(signal)
            if (signal.aborted) return null
            advance(i)
          }
          render(i)
        }
        // The browser owns JPEG encoding. Let the visitor leave immediately
        // and ignore a late callback if the capture was cancelled.
        return await new Promise<Blob | null>((done) => {
          const cancel = () => done(null)
          signal.addEventListener('abort', cancel, { once: true })
          canvas.toBlob((blob) => {
            signal.removeEventListener('abort', cancel)
            done(blob)
          }, 'image/jpeg', 0.95)
        })
      } finally {
        camera.fov = fov
        camera.updateProjectionMatrix()
        posing = false
      }
    },
    prepareNight,
    // Do not freeze a still while the requested facade or lighting is missing.
    get comparisonState(): 'pending' | 'ready' | 'failed' {
      if (era === 'complete' && !gloryMounted) return gloryFailed ? 'failed' : 'pending'
      return waitingForNight ? 'pending' : 'ready'
    },
    get requestedHour() {
      return wanted
    },
    /** The next moment of a day in fast motion. End it with setTime(). */
    glide(hour: number) {
      wanted = hour
      gliding = hour
    },
    setTime(hour: number) {
      gliding = undefined
      wanted = hour
      setClock(hour)
    },
  }
}
