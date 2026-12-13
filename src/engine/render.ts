import { elevators } from '../cabin'
import { lowerWorld } from '../underground'
import crypt from './crypt.glsl?raw'
import { distantGeometry } from '../fabric'
import { behindPortal, throughDoor, insideWalls } from './visibility'
import dustVert from './motes.vert?raw'
import dustFrag from './motes.frag?raw'
import { Box3 } from 'three'
import { uploadField, type Field } from './indirect'
import {
  Frustum,
  Matrix4,
  OrthographicCamera,
  Vector3,
  MeshBasicMaterial,
  type InstancedMesh,
  type MeshStandardMaterial,
  type PerspectiveCamera,
  type Scene,
} from 'three'
import { sunDirection, windowGLSL } from '../daylight'
import type { Palette } from '../atelier'
import { program, framebuffer, geometryStore, textures } from './device'
import vertex from './architecture.vert?raw'
import shadowCode from './shadow.frag?raw'
import { horizon } from '../horizon'
import { shopfronts } from '../shopfronts'
import { streetTrees } from '../streetTrees'
import { streetDetail } from '../streetDetail'
import { parkedVehicles } from '../parkedVehicles'
import { streetFurniture } from '../streetFurniture'
import shops from './shops.glsl?raw'
import roadDetail from './streetDetail.glsl?raw'
import { elevation } from '../land'
import type { Ground } from '../ground'
import exterior from './exterior.glsl?raw'
import foliage from './foliage.glsl?raw'
import skyCode from './sky.frag?raw'
import light from './light.glsl?raw'
import finishes from './finishes.glsl?raw'
import stone from './stone.frag?raw'
import atmosphere from './air.frag?raw'
import blurCode from './blur.frag?raw'
import develop from './develop.frag?raw'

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
}
const types = Object.entries(styles)
  .map(([key, value]) => '#define ' + key + ' ' + value + '\n')
  .join('')
function finish(mat: MeshStandardMaterial) {
  if (mat instanceof MeshBasicMaterial) return mat.map ? styles.GLASS : styles.LAMP
  if (mat.userData.mineral) return styles.MINERAL
  if (mat.name.startsWith('portal-') || mat.name === 'ivory') return styles.LIME
  if (mat.name === 'bone') return styles.LIME
  if (mat.name === 'blocks' || mat.name === 'spire') return styles.ASHLAR
  if (mat.name === 'paving') return styles.FLOOR
  return styles[mat.name.toUpperCase() as keyof typeof styles] ?? 0
}
type Cascade = 'skyline' | 'roof' | 'city' | 'basilica' | 'windows' | 'entrance' | 'sculpture' | 'street'
const porches = [new Vector3(34, 9, -60), new Vector3(-34, 12, -60), new Vector3(0, 12, 5)]
const niches = [
  new Vector3(33.9, 15.25, -60),
  new Vector3(34, 15.1, -50.5),
  new Vector3(34, 15.1, -69.5),
  ...[-13.4, -5.6, -3.9, 3.9, 5.6, 13.4].map((z) => new Vector3(34, 9.96, -60 + z)),
  new Vector3(-33.7, 11.13, -60),
  new Vector3(-33.3, 5.6, -48.4),
  new Vector3(-33.3, 5.6, -71.5),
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
  const w = sculpture ? 3.76 : district ? 354 : entrance ? (porch === 2 ? 25 : 19) : throughGlass ? 54 : 111,
    h = sculpture ? 3.76 : district ? 354 : entrance ? 20 : throughGlass ? 45 : 130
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
export function engine(
  canvas: HTMLCanvasElement,
  scene: Scene,
  camera: PerspectiveCamera,
  m: Palette,
  field: Field,
  ground?: Ground,
) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  })
  if (!context) throw Error('WebGL 2 nicht verfügbar')
  const gl = context
  const hdr = !!gl.getExtension('EXT_color_buffer_float')
  const tex = textures(gl),
    draw = geometryStore(gl)
  const shader = program(
    gl,
    vertex,
    types +
      windowGLSL +
      light +
      stone.replace('#include finishes', [finishes, exterior, foliage, shops, roadDetail, crypt].join('\n')),
  )
  uploadField(gl, field)
  shader.use()
  shader.int('probes', 9)
  shader.v3('sizeField', ...field.size)
  shader.v3('stepField', ...field.step)
  shader.v3('originField', ...field.start)
  shader.float('peakField', field.peak)
  const particles = program(gl, windowGLSL + light + dustVert, dustFrag)
  const sky = program(gl, screen, skyCode)
  const shadow = program(gl, vertex, shadowCode)
  const air = program(gl, screen, windowGLSL + light + atmosphere)
  const blur = program(gl, screen, blurCode)
  const finishPass = program(gl, screen, develop)
  const resolution = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE))
  const sun = framebuffer(gl, resolution, resolution, 'shadow'),
    room = framebuffer(gl, resolution, resolution, 'shadow')
  const district = framebuffer(gl, Math.min(3072, resolution), Math.min(3072, resolution), 'shadow')
  const contact = framebuffer(gl, Math.min(3072, resolution), Math.min(3072, resolution), 'shadow')
  const size = Math.min(2048, resolution)
  const niche = framebuffer(gl, size, size, 'shadow')
  const skyline = framebuffer(gl, resolution, resolution, 'shadow')
  const roof = framebuffer(gl, Math.min(2304, resolution), Math.min(2304, resolution), 'shadow')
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
  const subterranean = lowerWorld()
  const cells = [...(scene.children as InstancedMesh[]), ...lifts.parts, ...horizon(ground, m.street)]
  const layers = ground
    ? [
        shopfronts(ground, m),
        streetTrees(ground, m),
        streetDetail(ground, m),
        parkedVehicles(ground),
        streetFurniture(ground),
      ]
    : []
  const details = layers.flatMap((l) => l.meshes)
  const permanent = cells.length
  cells.push(...details)
  // Keep the fine shadow caster even if the initial view opens on the other side of town.
  const sculpture = cells.find((mesh) => mesh.material === m.familia)!
  const sculpted = sculpture.geometry
  for (const mesh of cells) if (mesh.count && !mesh.boundingSphere) mesh.computeBoundingSphere()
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
  let sunMatrix: Matrix4,
    roomMatrix: Matrix4,
    nicheMatrix: Matrix4,
    detailMatrix: Matrix4,
    districtMatrix: Matrix4,
    skylineMatrix: Matrix4,
    roofMatrix: Matrix4 | undefined,
    needsSun = true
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
    let prior = -1
    for (let i = 0; i < (street ? cells.length : permanent); i++) {
      const mesh = cells[i]
      if (!mesh.count) continue
      const mat = mesh.material as MeshStandardMaterial
      if (cascade === 'skyline' || cascade === 'roof') {
        if (mat.name !== 'neighbourhood' && mat.name !== 'skyline') continue
      } else if (!mesh.castShadow && !(street && (mat.name === 'skyline' || i >= permanent))) continue
      if (!frustum.intersectsObject(mesh)) continue
      if (prior !== mat.id) {
        shadow.float('cut', mat.alphaTest)
        shadow.sampler('surface', 0, tex(mat.alphaTest ? mat.map : null))
        prior = mat.id
      }
      if (mesh === sculpture && cascade === 'sculpture') {
        const visible = mesh.geometry
        mesh.geometry = sculpted
        draw(mesh, frustum)
        mesh.geometry = visible
      } else draw(mesh, frustum)
    }
    gl.disable(gl.POLYGON_OFFSET_FILL)
    return vp
  }
  function lighting(pass: ReturnType<typeof program>, eye: Vector3) {
    pass.v3('eye', eye.x, eye.y, eye.z)
    pass.v3('toSun', direction.x, direction.y, direction.z)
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
    if (e) shader.v3('emission', e.r * k, e.g * k, e.b * k)
    else shader.v3('emission', 0, 0, 0)
    shader.int('finish', finish(mat))
    shader.float('strength', mat.normalMap ? mat.normalScale.x : 0)
    shader.float('rough', mat.roughness ?? 1)
    shader.float('metal', mat.metalness ?? 0)
    shader.float('cut', mat.alphaTest)
    shader.float('scale', mat.userData.scale ?? 1)
    shader.int('planar', Number(!!mat.userData.scale && !mat.userData.wrap))
    shader.sampler('surface', 0, tex(mat.map))
    shader.sampler('relief', 1, tex(mat.normalMap))
    shader.sampler('roughnessMap', 2, tex(mat.roughnessMap))
  }
  const plane = new Matrix4().makeScale(1, -1, 1)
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
  ) {
    target.bind()
    gl.clear(gl.DEPTH_BUFFER_BIT)
    const inverse = vp.clone().invert()
    sky.use()
    sky.mat('invVP', inverse.elements)
    sky.v3('eye', eye.x, eye.y, eye.z)
    sky.v3('toSun', direction.x, direction.y, direction.z)
    sky.sampler('atmosphere', 7, tex(scene.environment))
    fullscreen()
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
    shader.sampler('environment', 7, tex(scene.environment))
    shader.sampler('mirror', 8, mirror)
    gl.enable(gl.DEPTH_TEST)
    frustum.setFromProjectionMatrix(vp)
    const lakeVisible = reflected && frustum.intersectsBox(floorBounds[2])
    const hidden = !clipWalls
      ? undefined
      : reflected
        ? lakeVisible
          ? undefined
          : (throughDoor(eye) ?? insideWalls(eye))
        : (behindPortal(eye) ?? insideWalls(eye))
    let prior = -1
    const underground =
      !reflected && eye.y < -3.15 && eye.x > -66 && eye.x < 196 && eye.z > -125 && eye.z < -19
    for (let i = 0; !underground && i < (streetLevel ? cells.length : permanent); i++) {
      const mesh = cells[i]
      if (!mesh.count) continue
      if (!frustum.intersectsObject(mesh) || hidden?.(mesh.boundingSphere!)) continue
      const mat = mesh.material as MeshStandardMaterial
      if (prior !== mat.id) {
        material(mat)
        prior = mat.id
      }
      const low = reflected && distantGeometry.get(mesh.geometry)
      if (low) {
        const visible = mesh.geometry
        mesh.geometry = low
        draw(mesh, frustum, hidden)
        mesh.geometry = visible
      } else draw(mesh, frustum, hidden)
    }
    if (!reflected && eye.x > -360 && eye.x < 500 && eye.z > -440 && eye.z < 300) {
      const nearStairs = Math.hypot(Math.abs(eye.x) - 21, eye.z + 81.8) < 12
      for (const mesh of eye.y < 1 || nearStairs ? subterranean.parts : subterranean.entrances) {
        if (!mesh.count || !frustum.intersectsObject(mesh)) continue
        const mat = mesh.material as MeshStandardMaterial
        if (prior !== mat.id) {
          material(mat)
          prior = mat.id
        }
        draw(mesh, frustum)
      }
    }
    return inverse
  }
  function filter(
    input: WebGLTexture,
    target: ReturnType<typeof framebuffer>,
    x: number,
    y: number,
    threshold: number,
  ) {
    target.bind()
    blur.use()
    blur.sampler('frame', 0, input)
    blur.float('threshold', threshold)
    blur.v2('axis', x / target.w, y / target.h)
    fullscreen()
  }
  type Target = ReturnType<typeof framebuffer>
  let native: Target | undefined
  let accumulation: Target, fine: Target, mirror: Target, mist: Target, first: Target, second: Target
  function resize(width = innerWidth, height = innerHeight) {
    const ratio = Math.min(devicePixelRatio, Math.sqrt(8300000 / (width * height)))
    canvas.width = Math.max(1, Math.round(width * ratio))
    canvas.height = Math.max(1, Math.round(height * ratio))
    camera.aspect = canvas.width / canvas.height
    camera.updateProjectionMatrix()
    for (const t of [native, fine, mirror, mist, first, second, accumulation]) t?.free()
    const aa = Math.min(1.48, Math.max(1, Math.sqrt(3686400 / (canvas.width * canvas.height))))
    const target = (factor: number, mode: 'scene' | 'blur') =>
      framebuffer(gl, Math.ceil(canvas.width * factor), Math.ceil(canvas.height * factor), mode, hdr)
    fine = target(aa, 'scene')
    native = aa > 1.08 ? target(1, 'scene') : undefined
    accumulation = framebuffer(gl, canvas.width, canvas.height, 'blur', false)
    mirror = target(0.54, 'scene')
    mist = target(0.5, 'blur')
    first = target(0.25, 'blur')
    second = target(0.25, 'blur')
  }
  // The first sample is unshifted for immediate interaction. Stationary views
  // converge using six subpixel offsets. Never reuse pixels after a camera move.
  const offsets = [
    [0, 0],
    [0.335, 0.172],
    [-0.335, -0.172],
    [-0.12, 0.355],
    [0.12, -0.355],
    [-0.317, 0.285],
    [0.317, -0.285],
  ]
  const floorBounds = [
    new Box3(new Vector3(-22.52, -0.16, -90), new Vector3(22.52, 0.025, 0)),
    new Box3(new Vector3(-30, -0.16, -75), new Vector3(30, 0.025, -45)),
    new Box3(new Vector3(69.95, -0.03, -78.1), new Vector3(94.05, 0.03, -41.9)),
  ]
  const doorBounds = new Box3(new Vector3(29.92, -0.15, -63.55), new Vector3(30.08, 8.53, -56.45))
  function render(sample = 0, clipWalls = true) {
    const { x, z } = camera.position
    const altitude = camera.position.y - elevation(x, z)
    streetLevel = !!ground && altitude < 115
    if (streetLevel && !sample) for (const layer of layers) layer.update(x, z)
    const priorStreet = localShadow
    localShadow = streetLevel && Math.max(Math.abs(x), Math.abs(z + 45)) > 88
    if (
      localShadow &&
      (needsSun || !priorStreet || Math.hypot(x - streetCenter.x, z - streetCenter.z) > 20)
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
    if (previous !== porch || needsSun) detailMatrix = shadowMap('entrance')
    // The small depth texture resolves millimetre-scale folds and edges.
    // Move it only when close to a different group, not at every camera step.
    const oldRecess = recess
    for (const [i, p] of recesses.entries()) {
      const gap = camera.position.distanceTo(p)
      if (gap < 13 && gap + 0.407 < camera.position.distanceTo(recesses[recess])) recess = i
    }
    if (!localShadow && (oldRecess !== recess || needsSun || priorStreet))
      nicheMatrix = shadowMap('sculpture')
    const recenter = Math.hypot(x - cityCenter.x, z - cityCenter.z) > 1060
    if (recenter) {
      if (Math.hypot(x, z + 45) < 900) cityCenter.set(0, 30, -45)
      else cityCenter.set(x, elevation(x, z) + 30, z)
    }
    if (needsSun || recenter) {
      skylineMatrix = shadowMap('skyline')
      if (!roofMatrix || recenter) roofMatrix = shadowMap('roof')
    }
    if (needsSun) {
      districtMatrix = shadowMap('city')
      sunMatrix = shadowMap('basilica')
      roomMatrix = shadowMap('windows')
      needsSun = false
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
    const projection = camera.projectionMatrix.clone()
    projection.elements[8] += (2 * offsets[sample][0]) / canvas.width
    projection.elements[9] += (2 * offsets[sample][1]) / canvas.height
    const vp = new Matrix4().multiplyMatrices(projection, camera.matrixWorldInverse)
    const eye = camera.position
    const floorInView = camera.rotation.x < (camera.fov * Math.PI) / 360 + 0.02
    frustum.setFromProjectionMatrix(vp)
    const outside = eye.x > 31 && Math.abs(eye.z + 60) < 14 && eye.y < 28
    const floorVisible =
      clipWalls && outside
        ? frustum.intersectsBox(doorBounds)
        : frustum.intersectsBox(floorBounds[0]) || frustum.intersectsBox(floorBounds[1])
    const reflect = eye.y > 0 && floorInView && (floorVisible || frustum.intersectsBox(floorBounds[2]))
    if (reflect)
      view(
        mirror,
        vp.clone().multiply(plane),
        eye.clone().multiply(new Vector3(1, -1, 1)),
        true,
        tex(),
        clipWalls,
      )
    // Render every moving frame at full display resolution. Spend the extra
    // supersampling budget on the six refinements once the camera settles.
    const world = sample === 0 && native ? native : fine
    const inverse = view(world, vp, eye, false, mirror.color!, clipWalls)
    const beams = Math.abs(eye.x) < 36 && eye.y > 0 && eye.y < 42 && eye.z < 2 && eye.z > -92
    if (beams) {
      particles.use()
      lighting(particles, eye)
      particles.mat('vp', vp.elements)
      particles.float('scale', world.h)
      gl.bindVertexArray(null)
      gl.depthMask(false)
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.drawArrays(gl.POINTS, 0, 57000)
      gl.disable(gl.BLEND)
      gl.depthMask(true)
      mist.bind()
      air.use()
      lighting(air, eye)
      air.float('noiseOffset', sample * 0.618034)
      air.mat('invVP', inverse.elements)
      air.sampler('depth', 0, world.depth!)
      fullscreen()
    }
    filter(world.color!, first, 1, 0, 0.79)
    filter(first.color!, second, 0, 1, 0)
    filter(second.color!, first, 2, 0, 0)
    filter(first.color!, second, 0, 2, 0)
    accumulation.bind()
    finishPass.use()
    if (sample) {
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    }
    finishPass.float('nearClip', camera.near)
    finishPass.float('farClip', camera.far)
    finishPass.float('weight', 1 / (sample + 1))
    finishPass.sampler('frame', 0, world.color!)
    finishPass.sampler('depth', 1, world.depth!)
    finishPass.sampler('air', 2, mist.color!)
    finishPass.sampler('glow', 3, second.color!)
    finishPass.int('shafts', Number(beams))
    finishPass.v2('pixel', 1 / world.w, 1 / world.h)
    const y = Math.tan((camera.fov * Math.PI) / 360)
    finishPass.v2('extent', y * camera.aspect, y)
    const k = Math.max(
      0,
      Math.min(1, (35 - Math.abs(eye.x)) / 10, (eye.z + 94) / 6, (4 - eye.z) / 6, (47 - eye.y) / 10),
    )
    finishPass.float('exposure', 0.724 + 0.714 * k * k * (3 - 2 * k))
    fullscreen()
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null)
    gl.blitFramebuffer(
      0,
      0,
      canvas.width,
      canvas.height,
      0,
      0,
      canvas.width,
      canvas.height,
      gl.COLOR_BUFFER_BIT,
      gl.NEAREST,
    )
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  }
  return {
    render,
    setLift: lifts.set,
    setLowerLift: subterranean.setLowerLift,
    resize,
    samples: offsets.length,
    setTime(hour: number) {
      m.time.value = hour
      direction.copy(sunDirection(hour))
      needsSun = true
    },
  }
}
