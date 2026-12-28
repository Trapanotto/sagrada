import { sunDirection } from './daylight'
import * as T from 'three'
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js'
import { circle, seed } from './fabric'
import type { Depot } from './depot'
import { light } from './quality'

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
const maps = ['Diffuse', 'nor_gl', 'Rough']
type Refresh = (texture: T.Texture, image: ImageBitmap) => Promise<void>

/**
 * All materials, ready to build with. Their pictures arrive while the building
 * goes up. Location-specific scans replace the previews during the visit.
 */
export function atelier(scene: T.Scene, files: Depot) {
  const pictures: { path: string; texture: T.Texture }[] = []
  function scan(id: string) {
    const [map, normalMap, roughnessMap] = maps.map((k) => {
      const texture = new T.Texture()
      texture.wrapS = texture.wrapT = T.RepeatWrapping
      texture.flipY = false
      // The original in public/materials, for the reference pictures in Blender.
      texture.name = id + '-' + k + '.jpg'
      pictures.push({ path: id + '-' + k + '.webp', texture })
      return texture
    })
    map.colorSpace = T.SRGBColorSpace
    roughnessMap.format = T.RedFormat
    return { map, normalMap, roughnessMap }
  }
  const stone = scan('grey_plaster_03'),
    marble = scan('marble_01'),
    ashlar = scan('sandstone_blocks_08'),
    oak = scan('rosewood_veneer_02'),
    lawn = scan('grass_path_2'),
    road = scan('asphalt_01'),
    vein = scan('marble_rock_02'),
    oxide = scan('rusty_metal_02'),
    platanus = scan('bark_platanus'),
    palm = scan('palm_tree_bark'),
    oldSand = scan('old_sandstone_02'),
    midSand = scan('sandstone_blocks_04'),
    largeBlocks = scan('large_sandstone_blocks'),
    tiles = scan('granite_tile_04'),
    duff = scan('forest_leaves_04'),
    outcrop = scan('rock_face_03')
  async function sky(path: string) {
    const data = await files.file(path)
    const { data: pixels, width, height } = new RGBELoader().parse(data)
    const panorama = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.HalfFloatType)
    panorama.flipY = true
    panorama.mapping = T.EquirectangularReflectionMapping
    scene.environment = panorama
  }
  const ready = Promise.all([
    files.previews().then(images => Promise.all(pictures.map(async ({ path, texture }) => {
      texture.image = await createImageBitmap(images.get(path)!, {
        imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none',
      })
    }))),
    sky('sky-preview.sgz'),
  ])
  // The nave and the city share stonework. Wood and marble can wait outside,
  // just as street surfaces and trees can wait while exploring the nave.
  const pending = new Set(pictures)
  let failures = 0
  async function refine(refresh: Refresh, inside: () => boolean, stopped: () => boolean) {
    const folder = light ? 'coarse/' : 'fine/'
    while (pending.size && !stopped() && failures < 3) {
      const interior = inside()
      const next = Array.from(pending).find(({path}) => {
        if (/^(rosewood|marble_01)/.test(path)) return interior
        if (/^(grass|asphalt|bark|palm|forest|rock_face)/.test(path)) return !interior
        return true
      })
      if (!next) return
      pending.delete(next)
      const { texture, path } = next
      let image: ImageBitmap | undefined
      try {
        image = await files.image(folder + path, false)
        if (!stopped()) await refresh(texture, image)
        failures = 0
      } catch (error) {
        if (files.signal.aborted || ++failures >= 3) throw error
        console.warn(folder + path, error)
      } finally {
        image?.close()
      }
    }
  }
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
  const plain = (color: T.ColorRepresentation, roughness: number, metalness = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, vertexColors: true, side: T.DoubleSide })
  const palette = {
    // Procedural split sandstone, sawn granite and glazed tiles of the towers.
    quarry: Object.assign(plain(new T.Color(1, 1, 1), 0.95), { userData: { scale: 0.36, wrap: true } }),
    strata: Object.assign(plain(new T.Color(1.1, 1.06, 1), 0.95), { userData: { scale: 0.25, wrap: true } }),
    granito: plain(new T.Color(0.235, 0.215, 0.205), 0.78),
    enamel: plain(new T.Color(0.74, 0.735, 0.705), 0.3),
    palestone: plain(new T.Color(0.545, 0.49, 0.405), 0.86),
    travertine: plain(new T.Color(0.5, 0.428, 0.33), 0.93),
    // Dark cast bronze with a breath of green in the hollows.
    castBronze: plain(new T.Color(0.3, 0.325, 0.31), 0.46, 0.45),
    // Bronze under coloured patina, on the side doors of the Nativity front.
    linen: plain('#eee6d6', 0.92),
    doorBronze: plain(new T.Color(0.92, 0.92, 0.92), 0.5, 0.15),
    slate: plain(new T.Color(0.15, 0.143, 0.132), 0.88),
    nightGlass: plain(new T.Color(0.03, 0.036, 0.042), 0.12),
    straw: plain(new T.Color(0.4, 0.31, 0.13), 0.85),
    wordGold: plain(new T.Color(0.95, 0.62, 0.2), 0.3, 0.85),
    concrete: plain(new T.Color(0.4, 0.385, 0.36), 0.92),
    // Bells and handrails: bronze that hands and weather have browned.
    oldBronze: plain(new T.Color(0.17, 0.112, 0.06), 0.5, 0.3),
    // The horizontal cross of the Passion: two rolled joists under dark paint.
    joist: new T.MeshStandardMaterial({ color: 0x2f3135, roughness: 0.52, metalness: 0.5 }),
    rebar: new T.MeshStandardMaterial({ color: 0x5b3524, roughness: 0.8, metalness: 0.3 }),
    galvanised: new T.MeshStandardMaterial({ color: 0x8d9496, roughness: 0.46, metalness: 0.55 }),
    craneOrange: plain(new T.Color(0.6, 0.3, 0.05), 0.55),
    siteBlue: plain(new T.Color(0.05, 0.125, 0.27), 0.5),
    siteYellow: plain(new T.Color(0.47, 0.29, 0.045), 0.55),
    siteRed: plain(new T.Color(0.68, 0.11, 0.03), 0.5),
    tarpaulin: plain(new T.Color(0.5, 0.49, 0.45), 0.95),
    craneBlue: plain(new T.Color(0.55, 0.33, 0.07), 0.55),
    enamelWhite: new T.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.26 }),
    shade: plain(new T.Color(0.022, 0.018, 0.015), 1),
    pane: plain(new T.Color(0.05, 0.085, 0.13), 0.16, 0.35),
    // Laminated glass of the cross on the highest tower.
    crystal: plain(new T.Color(0.36, 0.44, 0.47), 0.1, 0.1),
    corpus: plain(new T.Color(0.4, 0.235, 0.135), 0.45),
    starlight: new T.MeshStandardMaterial({
      color: new T.Color(0.5, 0.62, 0.7),
      roughness: 0.14,
      metalness: 0.2,
      vertexColors: true,
      side: T.DoubleSide,
      emissive: new T.Color(0.42, 0.5, 0.56),
    }),
    ceramic,
    copper,
    gilt,
    honeyStone: finish(oldSand, '#fffdf8', 3.654, 1.716, 0.976),
    // The Passion front is cut from paler, cooler stone than the Nativity.
    ashen: finish(midSand, '#f7f1e6', 3.654, 1.5, 0.976),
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
    crust: carved.clone(),
    ivory: finish(stone, '#fff1dc', 3.2, 2.35),
    bone: finish(stone, '#ffe5c9', 2.4, 2.25, 0.93, true),
    granite: finish(vein, '#ded3c7', 3.6, 1.62, 0.79, true),
    porphyry: finish(vein, '#96665a', 3.1, 1.74, 0.8, true),
    // Honed cladding of the columns, one stone for each rank.
    shaftPorphyry: finish(stone, '#b89a8b', 3, 1, 0.56),
    shaftBasalt: finish(stone, '#716a63', 3, 1, 0.5),
    shaftGranite: finish(stone, '#c6b8a6', 3, 1, 0.62),
    shaftSandstone: finish(stone, '#d6bd98', 3, 1, 0.78),
    vault: finish(stone, '#fff0dc', 2.4, 2.5, 0.9),
    blocks: finish(ashlar, '#fff2e6', 6, 1.46),
    spire: finish(ashlar, '#efd3ab', 7, 1.2, 1, true),
    paving: finish(marble, '#ded2bf', 4, 1.42, 0.43),
    timber: finish(oak, '#9da07f', 1.52, 1.22, 0.68),
    oak: finish(oak, '#a8b48c', 1.12, 0.8, 0.68),
    grass: finish(lawn, '#b2c56e', 4.5, 0.85),
    bark,
    boulder: finish(stone, '#968472', 1.26, 1.35, 1, true),
    street: finish(road, '#ffffff', 7, 1.08),
    // Milk glass of the lanterns outside, unlit by day.
    lantern: new T.MeshBasicMaterial({ color: new T.Color(0.42, 0.4, 0.34) }),
    pendant: new T.MeshBasicMaterial({ color: new T.Color(2.45, 1.32, 0.37) }),
    lamp: new T.MeshBasicMaterial({ color: new T.Color(7.5, 4.7, 1.67) }),
    gold: new T.MeshStandardMaterial({
      color: 0xd9a95c,
      metalness: 0.76,
      roughness: 0.31,
      emissive: 0x2c1806,
    }),
    iron: new T.MeshStandardMaterial({ color: 0x392e29, metalness: 0.58, roughness: 0.5 }),
  }
  for (const material of [palette.ashen, palette.chalkStone, palette.dressed, palette.honeyStone, copper, gilt])
    material.vertexColors = true
  palette.crust.roughness = 0.97
  // Lamps inside the towers, the star, the glass of the cross and the lanterns.
  const { shade, starlight, crystal, pendant, lantern, lamp, nightGlass } = palette
  for (const [material, light] of [
    [shade, [0.2, 0.105, 0.036]],
    [starlight, [2.2, 2.35, 2.5]],
    [crystal, [1.8, 1.7, 1.45]],
    [pendant, [6, 3.6, 1.3]],
    [lantern, [8, 4.6, 1.5]],
    [nightGlass, [0.5, 0.29, 0.12]],
    [lamp, [0, 0, 0]],
  ] as const)
    material.userData.night = light
  for (const [key, m] of Object.entries(palette)) if (m instanceof T.Material) m.name = key
  return { palette, ready, refine, fullSky: () => sky(light ? 'sky-light.sgz' : 'sky.sgz') }
}
export type Palette = ReturnType<typeof atelier>['palette']
