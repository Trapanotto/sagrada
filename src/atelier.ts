import { sunDirection } from './daylight'
import * as T from 'three'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { circle, seed } from './fabric'

function stainedGlass(east: boolean) {
  const c = document.createElement('canvas')
  c.width = 768
  c.height = 1536
  const g = c.getContext('2d')!,
    rng = seed(east ? 91 : 109)
  const palette = east
    ? ['#152492', '#1a6fcb', '#06bbc4', '#16ab73', '#cce78b', '#d1f3ff']
    : ['#951637', '#d92213', '#ef4a15', '#ff9d03', '#ffda57', '#fff5be']
  g.fillStyle = '#15181c'
  g.fillRect(0, 0, c.width, c.height)
  const nodes = Array.from({ length: 68 }, (_, j) =>
    Array.from({ length: 36 }, (_, i) => [(i + rng() * 0.89 - 1) * 24, (j + rng() * 0.91 - 1) * 24]),
  )
  for (let j = 0; j < 67; j++)
    for (let i = 0; i < 35; i++) {
      const f =
        3.9 -
        j * 0.04 +
        1.48 * Math.sin(0.18 * j + 0.29 * i) +
        0.83 * Math.sin(0.41 * j - 0.27 * i) +
        rng() * 1.7
      g.fillStyle = palette[Math.max(0, Math.min(5, Math.floor(f)))]
      g.globalAlpha = 0.65 + 0.35 * rng()
      g.beginPath()
      for (const [x, y] of [nodes[j][i], nodes[j + 1][i], nodes[j + 1][i + 1], nodes[j][i + 1]])
        g.lineTo(x, y)
      g.closePath()
      g.fill()
      // Kiln streaks and the light-catching lip beside each lead came.
      g.lineJoin = 'round'
      g.save()
      g.clip()
      for (let n = 0; n < 24; n++) {
        const bx = i * 24 + rng() * 40 - 20,
          by = j * 24 + rng() * 40 - 20
        g.fillStyle = n % 3 ? '#fff6d4' : '#201427'
        g.globalAlpha = 0.04 + 0.16 * rng()
        g.fillRect(bx, by, 0.35 + 1.9 * rng(), 1 + rng() * 5)
      }
      g.restore()
      g.globalAlpha = 0.74
      g.strokeStyle = '#ffe0bb'
      g.lineWidth = 2.9
      g.stroke()
      g.globalAlpha = 0.92
      g.strokeStyle = '#16121a'
      g.lineWidth = 1.9
      g.stroke()
    }
  g.globalAlpha = 1
  for (let i = -1; i <= 4; i++)
    for (let j = 0; j <= 5; j++) {
      g.beginPath()
      g.ellipse(i * 256, j * 315, 172, 267, ((i + j) % 2) * 0.53, 0, circle)
      g.lineWidth = 7
      g.strokeStyle = '#3a3029'
      g.stroke()
    }
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 2; i++) {
      const x = i * 384 + 192,
        y = j * 384 + 192
      g.strokeStyle = '#2b1d1c'
      g.lineWidth = 3
      for (const r of [21, 28, 139, 146]) {
        g.beginPath()
        g.arc(x, y, r, 0, circle)
        g.stroke()
      }
      g.save()
      g.translate(x, y)
      for (let k = 0; k < 12; k++) {
        g.rotate(circle / 12)
        g.beginPath()
        g.moveTo(28, 0)
        g.bezierCurveTo(74, -28, 102, -27, 139, 0)
        g.bezierCurveTo(102, 27, 74, 28, 28, 0)
        g.stroke()
      }
      g.restore()
    }
  }
  const tex = new T.CanvasTexture(c)
  tex.anisotropy = 8
  tex.colorSpace = T.SRGBColorSpace
  tex.wrapS = tex.wrapT = T.MirroredRepeatWrapping
  return tex
}
export async function atelier(scene: T.Scene, progress: (p: number) => void) {
  const base = import.meta.env.BASE_URL + 'materials/'
  const manager = new T.LoadingManager()
  manager.onProgress = (_, n, total) => progress(n / total)
  const loader = new T.TextureLoader(manager)
  async function scan(id: string) {
    const [map, normalMap, roughnessMap] = await Promise.all(
      ['Diffuse', 'nor_gl', 'Rough'].map((k) => loader.loadAsync(base + id + '-' + k + '.jpg')),
    )
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 8
    }
    map.colorSpace = T.SRGBColorSpace
    return { map, normalMap, roughnessMap }
  }
  const [
    stone,
    marble,
    ashlar,
    oak,
    lawn,
    road,
    panorama,
    vein,
    oxide,
    platanus,
    palm,
    oldSand,
    midSand,
    largeBlocks,
    tiles,
    duff,
    outcrop,
  ] = await Promise.all([
    scan('grey_plaster_03'),
    scan('marble_01'),
    scan('sandstone_blocks_08'),
    scan('rosewood_veneer_02'),
    scan('grass_path_2'),
    scan('asphalt_01'),
    new RGBELoader(manager).loadAsync(base + 'sky.hdr'),
    scan('marble_rock_02'),
    scan('rusty_metal_02'),
    scan('bark_platanus'),
    scan('palm_tree_bark'),
    scan('old_sandstone_02'),
    scan('sandstone_blocks_04'),
    scan('large_sandstone_blocks'),
    scan('granite_tile_04'),
    scan('forest_leaves_04'),
    scan('rock_face_03'),
  ])
  panorama.mapping = T.EquirectangularReflectionMapping
  scene.environment = panorama
  const time = { value: 16.5 }
  const toSun = { value: sunDirection(time.value) }

  const west = stainedGlass(false),
    east = stainedGlass(true)
  function finish(
    scan: typeof stone,
    tint: string,
    scale: number,
    exposure: number,
    polish = 1,
    wrap = false,
  ) {
    const m = new T.MeshStandardMaterial({
      ...scan,
      color: new T.Color(tint).multiplyScalar(exposure),
      roughness: polish,
      side: T.DoubleSide,
      normalScale: new T.Vector2(0.45, 0.45),
    })
    if (wrap) {
      m.envMapIntensity = 0.13
      m.roughnessMap = null
    }
    m.userData = { scale, wrap, mineral: scan === vein }
    return m
  }
  const brass = new T.MeshStandardMaterial({
    ...oxide,
    metalness: 0.52,
    roughness: 0.66,
    color: new T.Color(1.46, 1.27, 0.88),
    normalScale: new T.Vector2(0.26, 0.26),
    side: T.DoubleSide,
  })
  const glass = (map: T.Texture) => {
    const material = new T.MeshBasicMaterial({ map, color: new T.Color(3.7, 3.7, 3.7), side: T.DoubleSide })
    return material
  }
  // Sandstone across the reliefs. Read separate cuts of the same scan for the
  // bed, mineral inclusions and fine grain so pits do not repeat over faces.
  const carved = new T.MeshStandardMaterial({
    ...stone,
    vertexColors: true,
    color: new T.Color(2.09, 1.929, 1.828),
    side: T.DoubleSide,
    roughness: 0.93,
    normalScale: new T.Vector2(1.07, 1.07),
  })
  const bark = finish(platanus, '#fff5da', 1.47, 2.39, 0.983)
  bark.normalScale.set(0.93, 0.93)
  const copper = finish(oxide, '#f8f5e4', 1.222, 1, 0.608)
  copper.metalness = 0.58
  const gilt = finish(oxide, '#ffd688', 1.172, 1.314, 0.521)
  gilt.metalness = 0.71
  const ceramic = new T.MeshStandardMaterial({
    color: new T.Color(1.51, 1.48, 1.544),
    roughness: 0.245,
    vertexColors: true,
    side: T.DoubleSide,
  })
  const palette = {
    ceramic,
    copper,
    gilt,
    honeyStone: finish(oldSand, '#fffdf8', 3.654, 1.716, 0.976),
    chalkStone: finish(midSand, '#e3f1ff', 3.91, 1.043, 0.976),
    dressed: finish(largeBlocks, '#ffebd3', 6.1, 2.147, 0.981),
    pavers: finish(tiles, '#fff0dc', 3.386, 1.91, 0.922),
    litter: finish(duff, '#fff2e5', 2.61, 1.073, 1),
    crag: finish(outcrop, '#eee9dc', 2.626, 1.252, 0.945),
    palmBark: finish(palm, '#fff4db', 1.887, 0.966, 0.914),
    time,
    toSun,
    brass,
    west: glass(west),
    east: glass(east),
    carved,
    familia: carved.clone(),
    ivory: finish(stone, '#fff1dc', 3.2, 2.35),
    bone: finish(stone, '#ffe5c9', 2.4, 2.25, 0.93, true),
    granite: finish(vein, '#ded3c7', 3.6, 1.62, 0.79, true),
    porphyry: finish(vein, '#b86957', 3.1, 1.74, 0.8, true),
    blocks: finish(ashlar, '#fff2e6', 6, 1.46),
    spire: finish(ashlar, '#ffeac7', 7, 1.45, 1, true),
    paving: finish(marble, '#ded2bf', 4, 1.42, 0.43),
    timber: finish(oak, '#ffdec7', 1.52, 1.22, 0.52),
    grass: finish(lawn, '#b2c56e', 4.5, 0.85),
    bark,
    boulder: finish(stone, '#968472', 1.26, 1.35, 1, true),
    street: finish(road, '#ffffff', 7, 1.08),
    pendant: new T.MeshBasicMaterial({ color: new T.Color(2.45, 1.32, 0.37) }),
    lamp: new T.MeshBasicMaterial({ color: new T.Color(7.5, 4.7, 1.67) }),
    gold: new T.MeshStandardMaterial({
      color: 0xe0a244,
      metalness: 0.72,
      roughness: 0.29,
      emissive: 0x4b2606,
    }),
    iron: new T.MeshStandardMaterial({ color: 0x392e29, metalness: 0.58, roughness: 0.5 }),
  }
  for (const material of [palette.chalkStone, palette.dressed, palette.honeyStone, copper, gilt])
    material.vertexColors = true
  for (const [key, m] of Object.entries(palette)) if (m instanceof T.Material) m.name = key
  return palette
}
export type Palette = Awaited<ReturnType<typeof atelier>>
