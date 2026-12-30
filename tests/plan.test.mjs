import { readFileSync } from 'node:fs'
import { createServer } from 'vite'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'

const vite = await createServer({
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, ws: false },
  appType: 'custom',
})
const load = (id) => vite.ssrLoadModule('/src/' + id + '.ts')
const [
  { Fabric, distantGeometry, visibleStage },
  { church },
  { skyline, peaks },
  { quarter },
  { route, free, leap, slide, studies, minFov, cityStarts },
  { upperStep, landing, leapStep, floorBelow, gallery },
  { walks, parseWalk },
  { sunDirection, nightfall },
] = await Promise.all(
  ['fabric', 'church', 'skyline', 'quarter', 'route', 'levels', 'walks', 'daylight'].map(load),
)
const { westfront } = await load('westfront')
const { stoneworks } = await load('stoneworks')
const { project, harmonic } = await load('engine/skylight')
const { levelsOf } = await load('engine/levels')
const { modest } = await load('card')
const { chirps, song, sing, lengthOf, cricket, voices } = await load('nature')
const { seed } = await load('fabric')
const asset = (name) => new Response(readFileSync('public/atelier/' + name + '.sgz'))
const { unpack, contents } = await load('unpack')
const { meter } = await load('meter')
const { familySculpture } = await load('familia')
const { readBusts } = await load('busts')
const busts = await readBusts(asset('portraits'))
const { useCarvers } = await load('carvers')
useCarvers(busts)
const entrance = await stoneworks(asset('portal'), asset('familia'))
const { Gait, enclosure } = await load('footfall')
const { approach } = await load('approach')
const { behindPortal } = await load('engine/visibility')
const { readField } = await load('engine/indirect')
const { stairTrack, liftX, liftZ, towerHeight, stairX, stairZ, onBridge } = await load('ascent')
const { walkProgress } = await load('walkProgress')
const { Escort } = await load('escort')
const { journey, journeyStats, destinations, cityDestinations, ride, rideTime } = await load('directions')
const { horizon } = await load('horizon')
const { lowerGoals, belowFree, lowerLanding, shafts } = await load('below')
const { elevation, surface, coast } = await load('land')
const { landingPoint, streetHeading } = await load('teleport')
const { streetDetail, fronts, edges } = await load('streetDetail')
const { streetFurniture } = await load('streetFurniture')
const { parkedVehicles } = await load('parkedVehicles')
const { streetTrees } = await load('streetTrees')
const { lattice } = await load('towers')
const { buildGlory } = await load('glory')
const { visitor, visitors } = await load('visitors')
const { filmPose } = await load('tourFilm')
const { filmCaption } = await load('filmCaptions')
const { constructionPlan } = await load('constructionPlan')
const { milestones } = await load('buildingHistory')
const foley = await load('foley')
await vite.close()

test('Jede Filmeinstellung hat vier kurze Untertitel und eine reproduzierbare Kamerafahrt', () => {
  for (const { place } of walks.flatMap(w => w.stops)) {
    for (const lang of ['de', 'en', 'ca', 'es']) {
      const text = filmCaption(place, lang)
      assert.ok(text?.length > 15 && text.length <= 130, place + ' · ' + lang)
    }
    const camera = new T.PerspectiveCamera(60, 0.45)
    camera.position.set(27, 12, -6)
    camera.lookAt(0, 19, -54)
    const start = camera.clone()
    const pose = filmPose(camera, place)
    pose(0.5)
    assert.ok(camera.fov < 60 && camera.fov >= minFov)
    const middle = camera.clone()
    pose(1)
    assert.ok(camera.fov < middle.fov && camera.fov >= minFov)
    if (![5,6,7,8,10].includes(place)) assert.ok(camera.position.equals(start.position))
    pose(0.5)
    assert.ok(camera.position.equals(middle.position))
    assert.ok(camera.quaternion.equals(middle.quaternion))
    pose(0)
    assert.ok(camera.position.equals(start.position))
    assert.ok(camera.quaternion.equals(start.quaternion))
    assert.equal(camera.fov, start.fov)
    pose(0.7, 72)
    pose(0)
    assert.equal(camera.fov, 72)
  }
})

test('visitor models stand on the paving and grow in detail without additional draws', () => {
  for (let id = 0; id < 4; id++) {
    let prior = 0
    for (let detail = 0; detail <= 3; detail++) {
      const mesh = visitor(id, detail)
      mesh.computeBoundingBox()
      const { min, max } = mesh.boundingBox
      assert.ok(Math.abs(min.y) < 0.01 && max.y > 1.7 && max.y < 1.8)
      assert.ok(mesh.index.count > prior && mesh.index.count < 18000)
      prior = mesh.index.count
      for (const name of ['position', 'normal', 'color', 'uv']) {
        const attribute = mesh.attributes[name]
        assert.equal(attribute.count, mesh.attributes.position.count)
        assert.ok(attribute.array.every(Number.isFinite))
      }
    }
  }
})

test('visitors leave the whole processional route open', () => {
  const figures = []
  const obstacles = []
  visitors({
    add: (_, mesh, position) => figures.push(position),
    solid: (x, z, w, d) => obstacles.push([x, z, w, d]),
  })
  assert.ok(figures.length >= 2)
  assert.equal(obstacles.length, figures.length)
  obstacles.forEach(([x, z, w, d], i) => {
    assert.deepEqual(figures[i], [x, 0, z])
    assert.ok(Math.abs(z + 60) - d / 2 > 3 && w > 0)
  })
})

const model = new Fabric()
const material = new T.MeshStandardMaterial()
const palette = new Proxy({ familia: new T.MeshStandardMaterial() }, { get: (obj, k) => obj[k] ?? material })
model.atStage(2010, () => church(model, palette))
skyline(model, palette, entrance, busts)
assert.equal(model.stage, undefined)
model.atStage(1976, () => westfront(model, palette))
constructionPlan(model, palette)
quarter(model, palette, material)
const sections = horizon(model.bounds, material)
const streets = [
  streetTrees(model.bounds, palette),
  streetDetail(model.bounds, palette),
  parkedVehicles(model.bounds),
  streetFurniture(model.bounds),
]
test('Alle Bodenansichten haben Platz zum Stehen', () => {
  const invalid = route.filter(([, [x, y, z]]) => y < 2 && !free(x, z, model.bounds))
  assert.deepEqual(invalid, [])
})
test('Vom Startplatz ist das offene Portal auf Augenhöhe frei und die Türflügel sperren die Seiten', () => {
  const [, [x, y, z], [tx, , tz]] = route[7]
  assert.ok(x > 35 && tx < x)
  assert.equal(y, 1.67)
  assert.equal(tz, z)
  for (const dz of [-1, 0, 1]) {
    const [a, b, height] = slide(x, z + dz, -x, 0, model.bounds)
    assert.ok(Math.abs(a) < 0.01)
    assert.equal(b, z + dz)
    assert.equal(height, 0)
    const [back] = slide(a, b, x, 0, model.bounds)
    assert.ok(Math.abs(x - back) < 0.01)
  }
  for (const sign of [-1, 1]) assert.equal(free(32, z + sign * 2.55, model.bounds), false)
})
test('Drei Portale führen zur Vierung', () => {
  for (const [x, z] of [
    [0, 25],
    [47, -60],
    // In the west a pillar and a statue stand on the axis.
    [-32.6, -58.75],
    [-32.6, -61.25],
  ]) {
    if (x < 0) assert.ok(Math.abs(slide(x, z, 6, 0, model.bounds)[0] + 26.6) < 0.01)
    if (x < 0) continue
    const [a, b] = slide(x, z, -x, -60 - z, model.bounds)
    assert.ok(Math.hypot(a, b + 60) < 0.01, JSON.stringify([a, b]))
  }
})
test('Bänke und Wände halten auch große Schritte auf', () => {
  assert.ok(slide(0, -8, 50, 0, model.bounds)[0] < 3)
  assert.ok(slide(0, -5, 50, 0, model.bounds)[0] < 22.5)
})
// Use the real collision solver on every leg without resetting the position or
// floor between checkpoints, including the return trip. Numbers refer to route
// stops and named studies use their horizontal coordinates at walking height.
function walkBackAndForth(...stops) {
  const points = stops.map((stop) => {
    if (Array.isArray(stop)) return stop
    const [, [x, y, z]] = typeof stop === 'number' ? route[stop] : studies[stop][1]
    return [x, z, landing(x, z, y)]
  })
  let [x, z] = points[0],
    level = 0
  for (const [u, v, floor] of [...points.slice(1), ...points.slice(0, -1).reverse()]) {
    ;[x, z, level] = slide(x, z, u - x, v - z, model.bounds, level)
    assert.ok(Math.hypot(x - u, z - v) < 0.001, `Blockiert bei ${x}, ${z} auf dem Weg nach ${u}, ${v}`)
    if (floor !== undefined) assert.equal(level, floor, `Falsche Ebene bei ${u}, ${v}`)
  }
  assert.equal(level, 0)
}
// Two passages lead by the central pillar and around the statue at the column.
const pastTheColumn = [[-27, -60], [-27, -58.75], [-32.6, -58.75], [-33, -57.2], [-38, -57.2], [-38, -60], [-84, -60]]
test('Alle Bodenstationen, der Chorumgang und die Zugänge im Querschiff sind verbunden', () => {
  walkBackAndForth(7, 3, ...pastTheColumn, 5)
  walkBackAndForth(3, 2, [0, -6.3], 0, [0, -6.3], [0, 31], 6)
  walkBackAndForth(2, [18, -55], [18, -25], [13.65, -25], 1)
  for (const side of [-1, 1]) {
    walkBackAndForth(3, [0, -70], [side * 3, -70], [side * 3, -76], 4, [0, -76], [0, -81])
    // Around the organ into the ambulatory. The middle belongs to the seats.
    walkBackAndForth(3, [side * 3, -70], [side * 3, -76], [side * 5.6, -76.9], [side * 5.6, -80], [side * 7.9, -80], [side * 7.9, -84.6], [0, -84.6])
    walkBackAndForth(3, [side * 25.75, -58.6], [side * 24.34, -61.4], [side * 24.34, -67.5])
  }
  walkBackAndForth(7, [36.647, -60], '#palme')
  walkBackAndForth(5, [-84, -60], '#passion')
  walkBackAndForth(6, '#gloria', [0, 11.52], '#vorhalle')
})
test('Vom Hauptschiff aus lässt sich die Empore ohne Ortswechsel erreichen und verlassen', () => {
  const stair = Array.from({ length: 241 }, (_, i) => {
    const a = ((6 * i) / 240 - 0.5) * Math.PI
    return [19 + 1.86 * Math.cos(a), -4 + 1.86 * Math.sin(a)]
  })
  walkBackAndForth(
    0,
    [1.87, -5],
    [16.6, -5],
    [16.6, -8.92],
    14,
    [19, -6.64],
    ...stair,
    [19, -6.64],
    [19, -19.1],
    12,
  )
})
test('Außenwege, beide Ufer und die Straßenecke sind begehbar, das Wasser bleibt gesperrt', () => {
  for (const z of [-109, 18]) walkBackAndForth(7, [45, -60], [45, z], [-45, z], [-45, -60], [-84, -60], 5)
  const shore = Array.from({ length: 65 }, (_, i) => {
    const a = (i / 32 - 1) * Math.PI
    const r = i >= 22 && i <= 27 ? 3.5 : 1.5 // skirt the large plane tree
    assert.equal(free(82 + 12 * Math.cos(a), -60 + 18 * Math.sin(a), model.bounds), false)
    return [82 + (12 + r) * Math.cos(a), -60 + (18 + r) * Math.sin(a)]
  })
  walkBackAndForth(7, ...shore)
  walkBackAndForth(7, '#platane')
  walkBackAndForth(shore[32], [95.6, -63.4], 8, [104, 7.385], '#stadt')
  walkBackAndForth(shore[48], '#dorn')
  assert.ok(slide(68.5, -60, 30, 0, model.bounds)[0] < 70)
})
const scene = new T.Scene()
model.mount(scene)
test('Zeitreise zeigt die fertiggestellten Turmgruppen und nimmt das Hilfsmodell wieder heraus', () => {
  const towers = scene.children.filter(m => m.geometry.name === 'Glockenturm / Mauerwerk' ||
    (m.geometry.name.startsWith('Turm ') && m.geometry.name.endsWith(' / Tafeln')))
  const count = year => towers.reduce((total,m) => total + (visibleStage(m.userData.stage, year) ? m.count : 0), 0)
  assert.deepEqual(milestones.slice(0,-1).map(([year]) => count(year)), [0,1,4,8,8,9,13,14])
  assert.equal(count(undefined),14)
  for (const [,copy] of milestones) assert.ok(copy.length === 4 && copy.every(s => s.length > 10))
  for (const stage of ['plan', 'eastBase', 'westBase']) {
    assert.ok(scene.children.some(m => m.userData.stage === stage))
    assert.equal(visibleStage(stage, 1976), true)
    assert.equal(visibleStage(stage, 2010), false)
    assert.equal(visibleStage(stage), false)
  }
})
test('Die Passionsfassade hat gültige Oberflächen und lässt beide Durchgänge frei', () => {
  for (const [side, parts, x, z] of [
    ['Passion', ['Apostel', 'Bronzetüren', 'Dach', 'Figuren low', 'Figuren middle', 'Figuren right', 'Figuren top', 'Giebel', 'Giebelfenster', 'Goldene Worte', 'Knochensäulen', 'Oberlichter', 'Schatten low', 'Schatten middle', 'Schatten right', 'Schatten top', 'Schiefertraufe', 'Schrägsäulen', 'Stahlkreuz', 'Tempelvorhang', 'Türreliefs', 'Türschrift', 'Wand', 'Wand vor den Rosen'], -30, -60],
  ]) {
    const meshes = scene.children.filter((o) => o.geometry.name.startsWith(side + ' / '))
    assert.deepEqual([...new Set(meshes.map((o) => o.geometry.name.split(' / ')[1]))].sort(), parts)
    for (const object of meshes) {
      assert.equal(object.count, 1)
      const matrix = new T.Matrix4()
      object.getMatrixAt(0, matrix)
      assert.deepEqual(new T.Vector3().setFromMatrixPosition(matrix).toArray(), [x, 0, z])
      const near = object.geometry
      const far = distantGeometry.get(near)
      if (far) assert.ok(far.index.count < near.index.count, near.name)
      for (const g of far ? [near, far] : [near]) {
        const { position, normal, color } = g.attributes
        assert.equal(position.count, color.count)
        assert.equal(normal.count, color.count)
        assert.ok([position, normal, color].every((a) => a.array.every(Number.isFinite)))
        assert.ok(g.index.array.every((i) => i < position.count))
        assert.equal(g.index.count % 3, 0)
      }
    }
    // Collision proxies and the actual meshes must both leave the threshold open.
    const ray = new T.Raycaster()
    const front = new T.Vector3(1, 0, 0)
    for (const lane of [-1.7, -1, 1, 1.7]) {
      for (const height of [0.23, 1.67, 2.19]) {
        // Behind the statue, which everyone walks around.
        ray.set(new T.Vector3(-33.3, height, -60 + lane), front)
        assert.equal(ray.intersectObjects(meshes, false).length, 0, side + ' ' + lane)
      }
    }
  }
})
test('Die Außenwerke sind vollständig und der Lebensbaum steht nur am Ostportal', () => {
  const group = (prefix) => scene.children.filter((o) => o.geometry.name.startsWith(prefix))
  const count = (prefix) => group(prefix).reduce((n, o) => n + o.count, 0)
  assert.equal(count('Außenwerk / Fenstergewände'), 30)
  assert.equal(count('Außenwerk / Giebelblätter'), 12)
  assert.equal(count('Außenwerk / Strebepfeiler'), 14)
  assert.equal(count('Außenwerk / Wasserspeier'), 8)
  assert.equal(count('Trencadís '), 8)
  assert.equal(count('Lebensbaum /'), 1)
  for (const prefix of ['Lebensbaum /', 'Trencadís ']) {
    for (const { geometry: g } of group(prefix)) {
      assert.ok(distantGeometry.get(g).index.count < g.index.count)
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
    }
  }
})
test('Jede Detailansicht hat eine freie Kamera und ein Ziel', () => {
  for (const [key, [station, [title, eye, focus], lens, hour]] of Object.entries(studies)) {
    assert.ok(route[station] && title)
    assert.ok(new T.Vector3(...eye).distanceTo(new T.Vector3(...focus)) > 1, key)
    assert.ok(lens >= minFov && lens <= 89 && hour >= 6 && hour <= 23)
    if (lens < 24) assert.ok(eye[1] > 60 && station === 11, key)
    if (eye[1] < 2) assert.ok(free(eye[0], eye[2], model.bounds), key)
  }
})
test('Alle sechs Pfeilerfiguren tragen eigene Oberflächen und vereinfachte Fernnetze', () => {
  for (const title of ['Harfe', 'Lilie', 'Schriftrolle', 'Panflöte', 'Gebet', 'Schale']) {
    const figure = scene.children.find((o) => o.geometry.name === title)
    assert.ok(figure, title)
    // Each figure stands once beside a door. The crust repeats some of them.
    assert.ok(figure.count >= 1)
    const g = figure.geometry
    assert.ok(g.attributes.position.count > 9500)
    assert.ok(g.attributes.color.array.every(Number.isFinite))
    assert.ok(distantGeometry.get(g).index.count < g.index.count)
  }
})
test('Die Kronen tragen gefaltete Blattflächen und die Wohnhäuser schließen die acht Blöcke', () => {
  const total = (prefix) =>
    scene.children.filter((o) => o.geometry.name.startsWith(prefix)).reduce((n, o) => n + o.count, 0)
  assert.equal(total('Platane / Stamm'), 8)
  assert.ok(total('Platane / Blattzweig') >= 1000)
  assert.ok(total('Palme / Wedel') >= 200)
  assert.ok(total('Agave /') >= 50)
  assert.equal(total('Eixample / Eckhaus'), 32)
  assert.equal(total('Eixample / Eckhaus 14'), 1)
  assert.equal(total('Eixample / Wohnhaus'), 160)
  for (const mesh of scene.children.filter(
    (o) => o.material.name === 'leaf' || o.material.name === 'neighbourhood',
  )) {
    const g = mesh.geometry
    assert.equal(g.attributes.color.count, g.attributes.position.count)
    assert.ok(g.attributes.normal.array.every(Number.isFinite))
    assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
  }
})
test('Die Emporen liegen hinter dem Glas und jeder Querriegel ist nur einmal vorhanden', () => {
  const matrix = new T.Matrix4()
  for (const side of [-1, 1]) {
    const ribs = [],
      slabs = [],
      panes = []
    for (const mesh of scene.children) {
      const type = mesh.geometry.type
      if (type !== 'BoxGeometry' && type !== 'PlaneGeometry') continue
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, matrix)
        const e = matrix.elements
        if (type === 'PlaneGeometry' && Math.abs(e[12] - side * 22.5) < 0.001 && e[14] > -45 && e[14] < 0)
          panes.push(e[12])
        if (type !== 'BoxGeometry') continue
        if (
          Math.abs(e[13] - 15) < 0.001 &&
          Math.abs(e[5] - 0.66) < 0.001 &&
          Math.abs(e[10]) > 30 &&
          e[12] * side > 0
        ) {
          slabs.push(e[12] * side + Math.abs(e[0]) / 2)
        }
        if (
          Math.abs(e[12] - side * 22.5) < 0.001 &&
          Math.abs(e[5] - 0.18) < 0.001 &&
          e[14] > -45 &&
          e[14] < 0
        )
          ribs.push([e[13], e[14]].join('/'))
      }
    }
    assert.equal(panes.length, 6)
    assert.equal(slabs.length, 1)
    assert.ok(panes.every((x) => Math.abs(x) - slabs[0] > 0.33))
    assert.equal(ribs.length, 24)
    assert.equal(new Set(ribs).size, 24)
  }
})
test('Die drei Reliefs besetzen die richtigen Nischen und haben gültige Oberflächen', () => {
  const reliefs = ['Flucht nach Ägypten', 'Geburtsgruppe', 'Heimsuchung']
  reliefs.forEach((name, i) => {
    const sculptures = scene.children.filter((mesh) => mesh.geometry.name === name)
    assert.equal(sculptures.length, 1, name)
    const mesh = sculptures[0]
    assert.equal(mesh.count, 1)
    const land = new T.Box3().setFromObject(mesh)
    const center = land.getCenter(new T.Vector3())
    assert.ok(Math.abs(center.z + 60 + 12 * (i - 1)) < 0.15, name)
    assert.ok(land.min.x > 30 && land.max.x < 36 && land.min.y > 11 && land.max.y < 20, name)
    for (const attr of Object.values(mesh.geometry.attributes)) {
      assert.equal(attr.count, mesh.geometry.attributes.position.count)
      assert.ok(attr.array.every(Number.isFinite), name)
    }
    assert.ok(mesh.geometry.index.array.every((i) => i < mesh.geometry.attributes.position.count))
  })
})
test('14 Türme und 172,5 Meter bis zur Kreuzspitze', () => {
  assert.equal(peaks.length, 14)
  const bounds = new T.Box3()
  for (const mesh of scene.children) {
    if (!mesh.material.transparent) bounds.expandByObject(mesh)
  }
  assert.ok(Math.abs(bounds.max.y - 172.5) < 0.05, String(bounds.max.y))
})
test('Alle Zielrichtungen sind gültig', () => {
  assert.equal(new Set(route.map(([name]) => name)).size, 15)
  for (const [, p, q] of route) assert.ok(new T.Vector3(...p).distanceTo(new T.Vector3(...q)) > 1)
})
test('Spirale lässt sich bis auf die Empore und zurück gehen', () => {
  let level = 0
  for (const dir of [1, -1]) {
    for (let j = 0; j <= 960; j++) {
      const angle = -Math.PI / 2 + (6 * Math.PI * (dir === 1 ? j : 960 - j)) / 960
      level = upperStep(19 + Math.cos(angle) * 1.86, -4 + Math.sin(angle) * 1.86, level)
      assert.notEqual(level, null)
    }
    level = upperStep(19, -6.64, level)
    assert.equal(level, dir === 1 ? 15.33 : 0)
  }
})
test('Erhöhte Wege erlauben kein Durchqueren des Geländers', () => {
  assert.equal(landing(17, -20, 17), 15.33)
  assert.equal(landing(27, -60, 61.67), 60)
  assert.equal(upperStep(15.4, -20, 15.33), null)
  assert.equal(upperStep(29, -60, 60), null)
})

test('Sechs Rundgänge erschließen die Basilika, den Untergrund und die Fassadenskulpturen', () => {
  assert.equal(walks.length, 6)
  const stops = walks.flatMap((w) => w.stops)
  const visited = new Set(stops.map((s) => s.place).filter(Number.isInteger))
  const links = stops.map((s) => s.place).filter((place) => typeof place === 'string')
  const below = links.filter(hash => !studies[hash])
  assert.deepEqual(links.filter(hash => studies[hash]), ['#madonna', '#kind', '#harfe', '#mantel', '#kreuzweg',
    '#kapitell', '#obergaden', '#faecher', '#vierungsblick', '#baldachin'])
  assert.deepEqual(below, ['#krypta', '#gaudi', '#museum', '#modell', '#werkstatt'])
  for (const hash of below) assert.ok(lowerGoals.some((d) => d.street === hash && d.height === -10))
  // The view over the city is left to those who find it.
  assert.deepEqual([...visited].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14])
  for (const w of walks) {
    assert.equal(w.stops.length, 5)
    for (const s of w.stops) {
      assert.ok(s.hour >= 7 && s.hour <= 18 && Number.isInteger(s.hour * 4))
      assert.ok(s.note.trim().length > 0)
    }
  }
})
test('Licht wandert ohne Sprung von einer Fensterwand zur anderen', () => {
  let previous = sunDirection(7)
  assert.ok(previous.x > 0)
  assert.equal(Math.abs(sunDirection(12).x), 0)
  for (let t = 7.25; t <= 18; t += 0.25) {
    const v = sunDirection(t)
    assert.ok(Math.abs(v.length() - 1) < 1e-6)
    assert.ok(v.y > 0)
    assert.ok(previous.angleTo(v) < 0.108)
    assert.ok(v.x < previous.x)
    previous = v
  }
  assert.ok(sunDirection(12).z > 0.4)
  assert.ok(previous.x < 0)
})

test('Kleine Ornamente behalten beim Annähern die volle Geometrie', () => {
  const batch = new Fabric()
  const world = new T.Scene()
  for (let n = 0; n < 50; n++) batch.jewel(material, [n * 0.1, 1, 2], [0.04, 0.04, 0.04])
  batch.mount(world)
  const mesh = world.children[0]
  const full = mesh.geometry
  batch.updateDetails(new T.Vector3(0, 1, 90), 72, 1404)
  assert.ok(mesh.geometry.index.count < full.index.count)
  batch.updateDetails(new T.Vector3(0, 1, 2.3), 72, 1404)
  assert.equal(mesh.geometry, full)
})

test('Reliefs wechseln nur aus der Ferne auf ein leichteres Netz', () => {
  const sculptures = scene.children.filter((mesh) =>
    ['Flucht nach Ägypten', 'Geburtsgruppe', 'Heimsuchung'].includes(mesh.geometry.name),
  )
  assert.equal(sculptures.length, 3)
  for (const mesh of sculptures) {
    const eye = mesh.boundingBox.getCenter(new T.Vector3())
    eye.x += 10
    model.updateDetails(eye, 36, 720)
    const full = mesh.geometry
    eye.x += 66
    model.updateDetails(eye, 72, 1404)
    const far = mesh.geometry
    assert.equal(far.attributes.position, full.attributes.position)
    assert.ok(far.index.count < 0.4 * full.index.count)
    assert.ok(far.index.array.every((i) => i < far.attributes.position.count))
    model.updateDetails(eye, 12, 1404)
    assert.equal(mesh.geometry, full)
  }
})

test('Kamerafahrt und Referenzkamera haben denselben Anfangs- und Endpunkt', () => {
  assert.equal(approach(64).fov, 60)
  assert.equal(approach(34).fov, 62)
  assert.equal(approach(0).yaw, Math.PI)
  assert.equal(approach(0).fov, 65)
})
test('Der Schritt folgt der Strecke unabhängig von der Bildrate und verschiebt keine Kollisionsgrenze', () => {
  for (const hz of [24, 60, 144]) {
    const feet = [],
      gait = new Gait()
    const camera = new T.PerspectiveCamera()
    camera.position.set(64, 1.67, -60)
    camera.rotation.set(0.47, 1.57, 0, 'YXZ')
    const initial = camera.position.clone(),
      q = camera.quaternion.clone()
    for (let n = 0; n < 10 * hz; n++) {
      gait.advance(2 / hz, 1 / hz, (s) => feet.push(s))
      gait.draw(camera, () => {})
      assert.ok(camera.position.equals(initial) && camera.quaternion.equals(q))
    }
    for (let n = 0; n < hz; n++) gait.advance(0, 1 / hz, () => assert.fail())
    assert.deepEqual(
      feet,
      Array.from({ length: 24 }, (_, i) => (i % 2 ? -1 : 1)),
    )
  }
  assert.equal(enclosure(0, 1.67, -60), 1)
  assert.equal(enclosure(64, 1.67, -60), 0)
  assert.ok(enclosure(30, 1.67, -60) > 0.2 && enclosure(30, 1.67, -60) < 0.8)
})
test('Ein Hüpfer steigt unabhängig von der Bildrate, landet hörbar und verschiebt den Standort nicht', () => {
  for (const hz of [20, 60, 144]) {
    const gait = new Gait(), camera = new T.PerspectiveCamera(), feet = []
    camera.position.set(3, 1.67, -20)
    let top = 0, seconds = 0
    assert.ok(gait.hop())
    assert.ok(!gait.hop(), 'kein zweiter Sprung in der Luft')
    while (gait.airborne) {
      gait.advance(2 / hz, 1 / hz, (s) => feet.push(s))
      gait.draw(camera, () => (top = Math.max(top, camera.position.y - 1.67)))
      assert.equal(camera.position.y, 1.67)
      seconds += 1 / hz
    }
    assert.ok(top > 1.5 && top < 1.62, `Höhe ${top}`)
    assert.ok(seconds > 1.08 && seconds < 1.2, `Dauer ${seconds}`)
    assert.equal(feet.length, 1)
    for (let n = 0; n < hz; n++) gait.advance(0, 1 / hz, () => assert.fail())
    gait.draw(camera, () => assert.equal(camera.position.y, 1.67))
    assert.ok(gait.hop())
  }
})
test('Ein Sprung trägt von der Empore über das Geländer, ein Schritt nicht', () => {
  assert.equal(leapStep(15.4, -20, 0.8), null)
  assert.equal(leapStep(15.4, -20, 1.4), gallery)
  assert.equal(leapStep(21.2, -20, 1.4), null, 'nicht durch die Außenwand')
  for (const hz of [20, 60, 144]) {
    const gait = new Gait()
    let [x, z, level] = [16.5, -20, gallery]
    let seconds = 0
    gait.hop()
    while (gait.airborne) {
      const before = level
      ;[x, z, level] = leap(x, z, -2.4 / hz, 0, model.bounds, level, gait.lift)
      if (before && !level) gait.drop(before)
      gait.advance(0, 1 / hz, () => {})
      seconds += 1 / hz
    }
    assert.equal(level, 0, 'unten im Schiff')
    assert.ok(x < 15.25 && seconds > 1.9 && seconds < 2.7, x + ' ' + seconds)
  }
})
test('Wer den Flug verlässt, fällt auf den nächsten Boden unter sich', () => {
  assert.equal(floorBelow(0, -20, 40), 0)
  assert.equal(floorBelow(18, -20, 30), gallery)
  assert.equal(floorBelow(18, -20, 5), 0)
  const at = 9.5 * Math.SQRT1_2
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const [x, z] = [s * at, -60 + t * at]
      assert.equal(floorBelow(x, z, 120), 101.17)
      assert.equal(floorBelow(x, z, 95), 86.17)
      assert.equal(floorBelow(x, z, 60), 0)
      assert.equal(upperStep(x, z, 86.17), 86.17)
      assert.equal(upperStep(x + s, z - t, 86.17), null)
    }
})
test('An jedem Steg der Mitteltürme öffnet sich eine Tür', () => {
  const ray = new T.Raycaster()
  for (const [name, turn, radius] of [['Turm Jesu Christi', 0, 6], ['Turm eines Evangelisten', 0, 2]]) {
    const { wall } = lattice(name)
    const mesh = new T.Mesh(wall, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    const out = new T.Vector3(1, 0, 1).normalize()
    for (const y of [86.17, 101.17]) {
      ray.set(out.clone().multiplyScalar(14).setY(y + 1.2), out.clone().negate())
      const [hit] = ray.intersectObject(mesh)
      assert.ok(!hit || hit.point.setY(0).length() < radius + turn, name + ' ' + y)
    }
  }
})
test('Das Portal enthält drei Blender-Baugruppen mit gültigen Dreiecken', () => {
  for (const part of ['Palm', 'Tortuga', 'Archivolt']) {
    const group = scene.children.filter((o) => o.geometry.name.startsWith(part + ' / '))
    assert.ok(group.length >= 2)
    for (const { geometry: g } of group) {
      const color = g.attributes.color
      assert.equal(color.count, g.attributes.position.count)
      assert.ok(color.array.every((x) => x > 0 && x <= 1.25))
      assert.ok(color.array.some((x) => Math.abs(x - color.array[0]) > 0.035))
      assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
      assert.ok(g.attributes.normal.array.every(Number.isFinite))
    }
  }
})
test('Das gebackene Licht enthält sechs Richtungen je Messpunkt', async () => {
  const field = await readField(new Response(readFileSync('public/atelier/indirect.sgz')))
  const packed = await readField(new Response(readFileSync('public/pack/indirect.sgz')))
  assert.deepEqual(packed, field)
  assert.equal(field.pixels.length, 52 * 16 * 48 * 3 * 6)
  assert.ok(field.pixels.some((v) => v > 150))
  assert.ok(field.pixels.some((v) => v < 10))
})

test('Die Heilige Familie hat zwei eigenständige Netze und drei ausgefüllte Reliefkarten', () => {
  const mesh = scene.children.find((o) => o.geometry.name === 'Heilige Familie')
  assert.equal(mesh.count, 1)
  const { data, width, height } = mesh.material.userData.atlas.image
  assert.equal(height, 3 * width)
  for (let tile = 0; tile < 3; tile++) {
    let area = 0,
      concave = 0
    for (let i = tile * width * width * 4; i < (tile + 1) * width * width * 4; i += 4) {
      if (data[i + 2] > 0) {
        area++
        if (data[i + 3] < 228) concave++
      }
    }
    assert.ok(area > 0.49 * width * width && concave > 1000)
  }
  const centre = mesh.boundingBox.getCenter(new T.Vector3())
  const camera = centre.clone()
  camera.x += 3
  model.updateDetails(camera, 60, 1080)
  const near = mesh.geometry
  assert.ok(near.index.count > 750000)
  const [, [, eye, target]] = studies['#kind']
  const probe = new T.Mesh(near, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  mesh.getMatrixAt(0, probe.matrixWorld)
  const p = new T.Vector3(...eye)
  const ray = new T.Raycaster(p, new T.Vector3(...target).sub(p).normalize())
  const distance = ray.intersectObject(probe)[0].distance
  assert.ok(Math.abs(distance - 0.5) < 0.02, 'Abstand zum Kind ' + distance)
  camera.x += 70
  model.updateDetails(camera, 60, 1080)
  const far = mesh.geometry
  assert.ok(near.attributes.position !== far.attributes.position)
  assert.ok(far.index.count < 0.3 * near.index.count)
  for (const g of [near, far]) {
    for (const att of Object.values(g.attributes)) {
      assert.equal(att.count, g.attributes.position.count)
      assert.ok(att.array.every(Number.isFinite))
    }
    assert.ok(g.index.array.every((i) => i < g.attributes.position.count))
    assert.ok(g.attributes.uv.array.every((t) => t >= 0 && t <= 1))
    g.computeBoundingBox()
  }
  assert.ok(near.boundingBox.min.distanceTo(far.boundingBox.min) < 0.05)
  assert.ok(near.boundingBox.max.distanceTo(far.boundingBox.max) < 0.05)
  // Inside the hysteresis band walking in either direction keeps the current mesh.
  camera.x = mesh.boundingBox.max.x + 1080 / (2 * Math.tan(Math.PI / 6) * 28)
  model.updateDetails(camera, 60, 1080)
  assert.equal(mesh.geometry.id, far.id)
  camera.x -= 5
  model.updateDetails(camera, 60, 1080)
  assert.equal(mesh.geometry.id, near.id)
  camera.x += 5
  model.updateDetails(camera, 60, 1080)
  assert.equal(mesh.geometry.id, near.id)
})
test('Die Verdeckung am Portal lässt die Sicht durch die Tür und über das Dach frei', () => {
  const ball = (x, y, z, r = 0.25) => new T.Sphere(new T.Vector3(x, y, z), r)
  for (const x of [32, 36, 44, 64, 81]) {
    const visible = behindPortal(new T.Vector3(x, 1.67, -60))
    assert.equal(visible(ball(0, 1.67, -60)), false)
    assert.equal(visible(ball(21, 3, -60)), false)
    assert.equal(visible(ball(28.7, 1.67, -49, 0.09)), true)
    const upper = behindPortal(new T.Vector3(x, 15, -60))
    assert.equal(upper(ball(14, 15, -60)), true)
    assert.equal(upper(ball(28.8, 15, -60, 1)), false)
    assert.equal(upper(ball(28, 100, -60)), false)
    assert.equal(upper(ball(33.7, 15, -60)), false)
  }
})

test('Alle 342 gerichteten Verbindungen zwischen den 19 Fußzielen sind ohne Flug oder Sprung verbunden', () => {
  const goals = [...destinations, ...cityDestinations]
  assert.equal(goals.length, 19)
  function check(a, b) {
    const legs = journey(a.point, a.height, b, model.bounds)
    assert.ok(legs?.length, a.name + ' → ' + b.name)
    let [x, z] = a.point,
      h = a.height
    for (const leg of legs) {
      if (leg.kind === 'lift') {
        assert.equal(h, 0)
        assert.equal(leg.h, towerHeight)
        assert.equal(x, leg.x)
        assert.equal(z, leg.z)
        h = towerHeight
      } else {
        const next = slide(x, z, leg.x - x, leg.z - z, model.bounds, h)
        assert.ok(
          Math.hypot(next[0] - leg.x, next[1] - leg.z, next[2] - leg.h) < 0.006,
          a.name + ' → ' + b.name + ' gesperrt bei ' + next + ' statt ' + [leg.x, leg.z, leg.h],
        )
        x = leg.x
        z = leg.z
        h = leg.h
      }
    }
    assert.deepEqual([x, z, h], [...b.point, b.height])
  }
  for (const a of goals) for (const b of goals) if (a !== b) check(a, b)
})
test('Aufzug bewegt sich nur mit geschlossenen Türen und hält an beiden Schwellen', () => {
  for (let i = 0; i <= rideTime * 60; i++) {
    const { z, height, open } = ride(i / 60)
    if (height > 0 && height < towerHeight) assert.equal(open, 0)
    if (Math.abs(z + 53.7) < 0.42) assert.equal(open, 1)
  }
  assert.equal(ride(0).height, 0)
  assert.equal(ride(rideTime).height, towerHeight)
})
test('Kopfstudien lehnen fehlende und unvollständige Daten ab', async () => {
  await assert.rejects(() => readBusts(new Response(null, { status: 404 })), /fehlen/)
  const { gzipSync } = await import('node:zlib')
  await assert.rejects(() => readBusts(new Response(gzipSync(Buffer.alloc(8)))), /Beschädigte/)
})

test('Auf beiden Glockenbrücken liegt zwischen letzter Stufe und Aufzug massiver Boden', () => {
  const bridges = scene.children.filter((m) => m.geometry.name === 'Campanar / Pont')
  assert.equal(bridges.length, 2)
  const ray = new T.Raycaster()
  for (const side of [-1, 1]) {
    const above = (x, z) => {
      ray.set(new T.Vector3(side * x, towerHeight + 0.6, z), new T.Vector3(0, -1, 0))
      return ray.intersectObjects(bridges).some((hit) => Math.abs(hit.point.y - towerHeight) < 0.002)
    }
    for (let z = -69.91; z < -50.08; z += 0.29)
      for (let x = 24.16; x < 28.15; x += 0.285) {
        if (onBridge(side * x, z)) assert.ok(above(x, z), String([side * x, z]))
      }
    assert.equal(above(stairX - 1.35, stairZ), false)
    assert.equal(above(liftX, liftZ), false)
  }
})

test('Alle 182 Wege zwischen Geburtsfassade und Untergeschossen folgen begehbaren Stufen und Räumen', () => {
  const goals = [destinations.find((d) => d.index === 7), ...lowerGoals]
  assert.equal(goals.length, 14)
  for (const a of goals)
    for (const b of goals) {
      if (a === b) continue
      const route = journey(a.point, a.height, b, model.bounds)
      const label = a.name + ' → ' + b.name
      assert.ok(route?.length, label)
      let [x, z] = a.point,
        h = a.height
      for (const leg of route) {
        const p = slide(x, z, leg.x - x, leg.z - z, model.bounds, h)
        assert.ok(
          Math.hypot(p[0] - leg.x, p[1] - leg.z) < 0.13 && Math.abs(leg.h - p[2]) < 0.25,
          label + ' ' + JSON.stringify(leg),
        )
        ;[x, z, h] = p
      }
      assert.equal(h, b.height)
    }
})
test('Die Routen nutzen die Treppe am gewählten Eingang, auch am westlichen Podest', () => {
  for (const side of [-1, 1]) {
    for (const z of [-78.3, -79.8]) {
      const legs = journey([side * 21, z], 0, lowerGoals[0], model.bounds)
      const firstStep = legs?.find((leg) => leg.h < 0)
      assert.ok(firstStep && Math.abs(firstStep.x - side * 21) < 0.4)
    }
    const metro = journey([side * 37, -70], -10, lowerGoals[9], model.bounds)
    assert.equal(metro?.find((leg) => leg.h < -10)?.x, side * 37)
  }
})

test('Die Liftkabinen sperren beide Ebenen, Vorplätze und ausgewiesene Ziele sind frei', () => {
  for (const [x, z, h] of shafts) {
    assert.ok(!model.bounds.clear(x, z) && model.bounds.clear(x, z + 2.46))
    assert.ok(!belowFree(x, z, h) && belowFree(x, z + 2.46, h))
  }
  for (const d of lowerGoals) assert.deepEqual(lowerLanding(...d.point, d.height), d.point)
  assert.equal(lowerLanding(150, -110, -10), null)
  assert.equal(lowerLanding(0, -76, -18), null)
  assert.equal(lowerLanding(NaN, 4, -10), null)
})

test('Beide Glockentreppen lassen sich über alle Windungen in beiden Richtungen gehen', () => {
  for (const side of [-1, 1]) {
    const [bottom] = stairTrack(0, side)
    let position = [bottom, stairZ + 3, 0]
    const walk = (x, z, h) => {
      const [a, b, level] = position
      position = slide(a, b, x - a, z - b, model.bounds, level)
      assert.ok(Math.hypot(position[0] - x, position[1] - z, position[2] - h) < 1e-5, position.join(', '))
    }
    for (const dir of [1, -1]) {
      for (let i = 0; i <= 1980; i++) {
        const h = (towerHeight * (dir > 0 ? i : 1980 - i)) / 1980
        walk(...stairTrack(h, side), h)
        assert.ok(Math.abs(landing(position[0], position[1], h + 1.67) - h) < 1e-5)
      }
      walk(position[0], stairZ + 3, dir > 0 ? towerHeight : 0)
    }
  }
})

test('Geschlossene Schachttüren und die Geländer vor der Treppenöffnung sperren beide Ebenen', () => {
  for (const side of [-1, 1]) {
    for (const h of [0, towerHeight]) {
      const x = side * liftX
      assert.equal(upperStep(x, liftZ, h), null)
      assert.equal(upperStep(x, -53.91, h), h)
      const [, stop, end] = slide(x, -56, 0, 6, model.bounds, h)
      assert.ok(stop <= -53.91 && stop >= -54.02)
      assert.equal(end, h)
      assert.equal(upperStep(side * stairX, stairZ, h), null)
      assert.equal(upperStep(side * stairX, stairZ + 1.25, h), null)
      assert.equal(upperStep(side * (stairX + (h ? -1 : 1)), stairZ + 1.25, h), null)
    }
    assert.equal(landing(side * liftX, liftZ, towerHeight + 1.67), 0)
    assert.equal(landing(side * 27.38, -57.98, towerHeight + 1.67), towerHeight)
  }
})

function validateSurface(g) {
  const { position, normal, color, uv } = g.attributes
  for (const a of [position, normal, color, uv]) {
    assert.equal(a.count, position.count, g.name)
    assert.ok(a.array.every(Number.isFinite), g.name)
  }
  assert.ok(g.index.count > 0 && g.index.count % 3 === 0)
  assert.ok(
    g.index.array.every((i) => i < position.count),
    g.name,
  )
}

test('Durchgehende Straßen führen in allen vier Richtungen aus dem alten Kartenquadrat', () => {
  for (const sign of [-1, 1]) {
    // On the carriageway. Cars stand in the parking strips beside it.
    walkBackAndForth([sign * 156, -115], [sign * 1610, -115])
    walkBackAndForth([61.5, -45 + sign * 151], [61.5, -45 + sign * 1600])
  }
})

test('Straßen, Parkwege und die Diagonale bleiben offen, Häuser und das Meer sperren den Weg', () => {
  assert.equal(free(123, 357, model.bounds), true)
  assert.equal(free(246, 89, model.bounds), true)
  for (const p of [
    [492, -45],
    [1221, 1082],
    [-732, 2480],
    [150, coast(150) + 2],
  ])
    assert.equal(free(...p, model.bounds), false, String(p))
  const [, z] = slide(1221, 1000, 0, 140, model.bounds)
  assert.ok(z > 1000 && z < 1060)
  assert.ok(elevation(-1350, -6150) > 470 && elevation(-1350, -6150) < 540)
  assert.ok(elevation(150, 2804) < -5)
})

test('Kartenklicks behalten freie Positionen, versetzen Dachziele und lehnen Wasser und ungültige Ziele ab', () => {
  const world = model.bounds
  for (const p of [
    [150, coast(150) + 1],
    [-8001, 0],
    [0, -8071],
    [NaN, 88],
    [0, Infinity],
  ]) {
    assert.equal(landingPoint(world, ...p), null)
  }
  for (const [, x, z] of Object.values(cityStarts)) {
    assert.deepEqual(landingPoint(world, x, z), [x, z])
    assert.ok(Number.isFinite(streetHeading(world, x, z, -0.1)))
  }
  for (const [x, z] of [
    [492, -45],
    [1221, 1082],
    [-732, 2480],
  ]) {
    assert.ok(!free(x, z, world))
    const p = landingPoint(world, x, z)
    assert.ok(p && free(...p, world))
    assert.ok(world.clear(...p, 1.24))
    assert.ok(Math.hypot(p[0] - x, p[1] - z) <= 100)
    assert.deepEqual(landingPoint(world, ...p), p)
  }
})

test('Nach einem Ortswechsel stimmen Sichtbarkeit und Position der Straßenobjekte', () => {
  const used = new Set()
  const m = new T.Matrix4()
  for (const [x, z] of [
    [517, -112],
    [1585, 550],
    [-1843, 2062],
    [-2399, 2825],
    [1221, 1000],
    [-1180, -5880],
    [517, -112],
  ]) {
    for (const layer of streets) {
      layer.update(x, z)
      for (const mesh of layer.meshes) {
        if (!mesh.count) continue
        used.add(layer)
        assert.ok(mesh.count <= mesh.instanceMatrix.count)
        assert.ok(Number.isFinite(mesh.boundingSphere?.radius), mesh.geometry.name)
        for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, m)
          assert.ok(m.elements.every(Number.isFinite), mesh.geometry.name)
          if (layer === streets[2] || layer === streets[3]) {
            assert.ok(!model.bounds.clear(m.elements[12], m.elements[14]), mesh.geometry.name)
            assert.ok(Math.hypot(x - m.elements[12], z - m.elements[14]) < 180)
          }
        }
      }
    }
  }
  assert.equal(used.size, streets.length)
})

test('Straßenfronten und Baumstandorte sind auch außerhalb des Zentrums räumlich erfasst', () => {
  const world = model.bounds
  for (const [x, z] of [
    [517, -112],
    [1585, 550],
    [-1843, 2062],
  ]) {
    const visible = Array.from(world.nearby(x, z, 200))
    assert.ok(
      visible.some((o) => o.facade?.lots?.length),
      String([x, z]),
    )
    assert.ok(
      visible.some((o) => o.tree?.radius > 0 && o.tree.height > 0),
      String([x, z]),
    )
  }
  for (const { facade } of world.buildings) {
    for (const { a, b, height, bays, floors } of facade?.lots ?? []) {
      assert.ok([...a, ...b, height, bays, floors].every(Number.isFinite))
      assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.001)
    }
  }
})

test('Höhe folgt den tatsächlich gerenderten Dreiecken bis an den Strand', () => {
  for (const { geometry: g } of sections.filter((m) => /Relieve|Carrers/.test(m.geometry.name))) {
    const coords = g.attributes.position
    for (let k = 0; k < g.index.count; k += 3 * 47) {
      const a = new T.Vector3()
      for (let j = 0; j < 3; j++) a.add(new T.Vector3().fromBufferAttribute(coords, g.index.getX(k + j)))
      a.divideScalar(3)
      assert.ok(Math.abs(a.y - surface(a.x, a.z)) < 0.004, String(a.toArray()))
    }
  }
})

test('Von jedem Stadteinstieg und den Stadträndern führt ein begehbarer Weg bis zur Kirche', () => {
  const portal = destinations.find((d) => d.index === 7)
  for (const [name, x, z] of [...Object.values(cityStarts), ['West', -5280, 0], ['Ost', 5320, 0]]) {
    assert.ok(free(x, z, model.bounds), name)
    const path = journey([x, z], 0, portal, model.bounds)
    assert.ok(path?.length, name)
    assert.ok(path.every((leg) => leg.kind === 'walk' && leg.h === 0))
    assert.deepEqual([path.at(-1).x, path.at(-1).z], portal.point)
    walkBackAndForth([x, z], ...path.map((leg) => [leg.x, leg.z]))
  }
})

test('Die Stadt reicht über die Küste bis in die Hanglagen und enthält alle Materialklassen', () => {
  const district = sections.filter((m) => m.geometry.name.startsWith('Litoral / Distrito '))
  assert.ok(district.reduce((sum, m) => sum + m.count, 0) > 2800)
  assert.ok(sections.some((m) => m.geometry.name.startsWith('Litoral / Ladera ')))
  const kinds = new Set()
  for (const { geometry: g, instanceMatrix } of sections) {
    if (g.name.includes('Carrers')) {
      assert.ok(g.index.count > 0 && g.attributes.normal.array.every(Number.isFinite))
      continue
    }
    validateSurface(g)
    assert.ok(instanceMatrix.array.every(Number.isFinite))
    const { uv } = g.attributes
    for (let i = 0; i < uv.count; i++) kinds.add(uv.getX(i))
  }
  assert.deepEqual([...kinds].sort(), [-1, 0, 1, 2, 3, 4, 5, 6])
})

test('Platanen behalten getrennte Blatt- und Holzflächen in beiden Detailstufen', () => {
  // Other tests move the same camera. Resolve every crown at the near level before inspecting it.
  model.updateDetails(new T.Vector3(55, 7, -65), 1, 1080)
  const shoots = scene.children.filter((m) => m.geometry.name.startsWith('Platane / Blattzweig '))
  assert.ok(shoots.reduce((n, m) => n + m.count, 0) >= 1400)
  const templates = new Set(shoots.map((m) => m.geometry))
  assert.ok(templates.size >= 6)
  for (const near of templates) {
    const far = distantGeometry.get(near)
    assert.ok(far && far.index.count < near.index.count)
    for (const g of [near, far]) {
      validateSurface(g)
      const { uv } = g.attributes
      const idx = g.index.array
      const layers = new Set()
      for (let i = 0; i < idx.length; i += 3) {
        const leaf = uv.getX(idx[i]) < 20
        assert.equal(uv.getX(idx[i + 1]) < 20, leaf)
        assert.equal(uv.getX(idx[i + 2]) < 20, leaf)
        if (leaf) {
          // Reversed chart triangles invert the rib relief on individual lobes.
          const a = idx[i],
            b = idx[i + 1],
            c = idx[i + 2]
          const area =
            (uv.getX(b) - uv.getX(a)) * (uv.getY(c) - uv.getY(a)) -
            (uv.getY(b) - uv.getY(a)) * (uv.getX(c) - uv.getX(a))
          assert.ok(area > 0, g.name + ' at index ' + i)
        }
        layers.add(leaf)
      }
      assert.equal(layers.size, 2)
    }
  }
})
test('Sky light is even below an even sky and strongest towards a bright zenith', () => {
  const w = 32,
    h = 16
  const light = (sky, [x, y, z]) => {
    const pixels = new Float32Array(w * h * 4)
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) pixels[(j * w + i) * 4] = sky(Math.sin(((j + 0.5) / h - 0.5) * Math.PI))
    const sh = project(pixels, w, h)
    return harmonic(x, y, z).reduce((sum, b, k) => sum + b * sh[k * 3], 0)
  }
  const directions = [[1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0.6, 0, -0.8]]
  for (const d of directions) assert.ok(Math.abs(light(() => 1, d) - 1) < 0.01, d.join())
  // Half a sky lights an upright wall half as much as the ground.
  const half = (y) => Number(y > 0)
  assert.ok(Math.abs(light(half, [0, 1, 0]) - 1) < 0.04)
  assert.ok(Math.abs(light(half, [1, 0, 0]) - 0.5) < 0.04)
  assert.ok(Math.abs(light(half, [0, -1, 0])) < 0.04)
})
test('Simplified reliefs keep every layer in its own plane', () => {
  // A wall of many panes with a second one 4 cm before it, each in its own colour.
  const wall = new T.PlaneGeometry(20, 20, 60, 60),
    n = wall.attributes.position.count
  const position = [],
    normal = [],
    color = [],
    index = []
  for (const [k, z] of [0, 0.04].entries()) {
    for (let i = 0; i < n; i++) {
      position.push(wall.attributes.position.getX(i), wall.attributes.position.getY(i), z)
      normal.push(0, 0, 1)
      color.push(k, 0.5, 0.5)
    }
    index.push(...Array.from(wall.index.array, (v) => v + k * n))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  const { levels } = levelsOf(g)
  assert.ok(levels.length > 0)
  for (const { shape } of levels) {
    const seen = new Set()
    for (let i = 0; i < shape.index.count; i += 3) {
      const layer = [0, 1, 2].map((k) => shape.attributes.position.getZ(shape.index.getX(i + k)) > 0.02)
      assert.ok(layer[0] === layer[1] && layer[1] === layer[2])
      seen.add(layer[0])
    }
    assert.equal(seen.size, 2)
  }
})

test('unpack preserves unfiltered gaps and wraps signed deltas at each word width', () => {
  const header = new TextEncoder().encode(JSON.stringify([[1, 3, 1, 1], [6, 2, 2, 1], [12, 2, 4, 1]]))
  // Three filtered regions interspersed with plain bytes, including a trailing byte.
  const payload = [
    42, 1, 2, 4, 9, 8,
    1, 2, 0, 0, 7, 6,
    255, 1, 255, 0, 255, 0, 255, 0, 5,
  ]
  const file = new Uint8Array(4 + header.length + payload.length)
  new DataView(file.buffer).setUint32(0, header.length, true)
  file.set(header, 4)
  file.set(payload, 4 + header.length)
  const result = new Uint8Array(unpack(file.buffer))
  assert.deepEqual([...result], [
    42, 255, 0, 2, 9, 8,
    255, 255, 0, 0, 7, 6,
    0, 0, 0, 128, 255, 255, 255, 127, 5,
  ])
  assert.deepEqual([...file.subarray(4 + header.length)], payload)
})

test('packed downloads restore the original geometry byte for byte', async () => {
  const packed = async (name) =>
    unpack(await contents(new Response(readFileSync('public/pack/' + name + '.sgz')), name))
  const body = (buffer) => new Uint8Array(buffer, 4 + new DataView(buffer).getUint32(0, true))
  assert.deepEqual(new Uint8Array(await packed('portraits')), new Uint8Array(await contents(asset('portraits'), 'portraits')))
  assert.deepEqual(new Uint8Array(await packed('portal')), new Uint8Array(await contents(asset('portal'), 'portal')))
  assert.deepEqual(body(await packed('familia')), body(await contents(asset('familia'), 'familia')))
})

test('preview sculptures have the same slots and upgrade to the original close-up geometry', async () => {
  const packed = async (name) =>
    unpack(await contents(new Response(readFileSync('public/pack/' + name + '-preview.sgz')), name))
  const preview = await stoneworks(await packed('portal'), await packed('familia'))
  assert.deepEqual(preview.shapes.map(g => g.name), entrance.shapes.map(g => g.name))
  assert.ok(preview.shapes[0].index.count < entrance.shapes[0].index.count / 10)
  const scene = new T.Scene()
  const fabric = new Fabric()
  preview(fabric, palette, (x,y,z) => [x,y,z], 0)
  fabric.mount(scene)
  assert.ok(scene.children.length > 1)
  for (const mesh of scene.children) {
    const g = mesh.geometry
    const full = entrance.shapes[g.userData.entrancePart]
    assert.ok(g.attributes.position.count > 0)
    g.computeBoundingSphere()
    full.computeBoundingSphere()
    assert.ok(Math.abs(g.boundingSphere.radius-full.boundingSphere.radius) < 0.1)
  }
  fabric.upgradeEntrance(scene, entrance.shapes)
  for (const mesh of scene.children)
    assert.equal(mesh.geometry, entrance.shapes[mesh.geometry.userData.entrancePart])
})

test('light downloads build the same places with coarser shapes', async () => {
  const packed = async (name) =>
    unpack(await contents(new Response(readFileSync('public/pack/' + name + '.sgz')), name))
  const { near } = await familySculpture(await packed('familia-light'))
  assert.ok(!distantGeometry.get(near))
})

test('loading totals replace estimates and count cumulative chunks only once', () => {
  const seen = []
  const m = meter((v) => seen.push(v))
  m.expect('a', 500)
  m.expect('a', 100)
  m.expect('b', 100)
  m.loaded('a', 40)
  m.loaded('a', 40)
  m.loaded('a', 80)
  m.loaded('a', 120)
  m.loaded('b', 100)
  assert.deepEqual(seen, [11, 22, 27, 55])
})

test('loading progress only rises and ends at 100', () => {
  const seen = []
  const m = meter((v) => seen.push(v))
  m.expect('a', 100)
  m.loaded('a', 60)
  // A file that is ordered later must not push the bar back.
  m.expect('b', 300)
  m.loaded('b', 10)
  m.built(0.5)
  m.built(0.2)
  m.loaded('a', 100)
  m.loaded('b', 300)
  m.built(1)
  assert.equal(seen.at(-1), 99)
  m.finish()
  assert.equal(seen.at(-1), 100)
  assert.ok(seen.every((v, i) => !i || v > seen[i - 1]))
})

test('built-in and old graphics cards start with the light setting', async () => {
  const d3d = (name) => `ANGLE (Vendor, ${name} (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)`
  for (const name of [
    'Intel(R) UHD Graphics 620',
    'Intel(R) Iris(R) Xe Graphics',
    'Intel(R) HD Graphics 4000',
    'Intel(R) Arc(TM) Graphics',
    'AMD Radeon(TM) Graphics',
    'AMD Radeon(TM) Vega 8 Graphics',
    'NVIDIA GeForce MX150',
    'NVIDIA GeForce GT 1030',
    'NVIDIA GeForce GTX 750 Ti',
    'NVIDIA GeForce 940M',
    'Microsoft Basic Render Driver',
  ])
    assert.ok(modest(d3d(name)), name)
  for (const name of [
    'NVIDIA GeForce RTX 3080',
    'NVIDIA GeForce GTX 1060 6GB',
    'NVIDIA GeForce GTX 1650',
    'NVIDIA RTX A2000',
    'AMD Radeon RX 6700 XT',
    'AMD Radeon RX 580 Series',
    'AMD Radeon Pro W6600',
    'Intel(R) Arc(TM) A770 Graphics',
    'Apple M2 Pro',
  ])
    assert.ok(!modest(d3d(name)), name)
  assert.ok(!modest(''))
})

test('the evening fades without a jump and the moon stands above the roofs', () => {
  assert.deepEqual(nightfall(12), [0, 1])
  assert.deepEqual(nightfall(18), [0, 1])
  let [night, power] = nightfall(18)
  for (let h = 18; h <= 23; h += 0.05) {
    const [n, p] = nightfall(h)
    assert.ok(n >= night && n - night < 0.06)
    // The light changes from sun to moon only while neither shines.
    if (sunDirection(h).distanceTo(sunDirection(h + 0.05)) > 0.3) assert.ok(p < 0.001)
    assert.ok(Math.abs(p - power) < 0.12)
    assert.ok(sunDirection(h).y > 0)
    ;[night, power] = [n, p]
  }
  assert.ok(night === 1 && power < 0.05 && sunDirection(22).y > 0.4)
})

test('birds sing by day, crickets at night, and no voice clips', () => {
  const random = seed(11)
  for (const make of [chirps, song])
    for (let k = 0; k < 6; k++) {
      const notes = make(random),
        voice = sing(notes)
      for (let t = 0; t < lengthOf(notes); t += 1 / 22050) assert.ok(Math.abs(voice(t)) <= 1)
      assert.equal(voice(lengthOf(notes)), 0)
    }
  // A loop of ten seconds holds whole beats and whole waves.
  for (const [pitch, beat] of [[4210, 0.5], [4475, 0.4], [4330, 0.625]]) {
    assert.ok(Math.abs(10 / beat - Math.round(10 / beat)) < 1e-9)
    assert.ok(Math.abs(cricket(10 - 1 / 48000, pitch, beat)) < 0.01)
  }
  assert.equal(voices(12).crickets, 0)
  assert.equal(voices(22).chirps, 0)
  assert.ok(voices(7).song > 0.9 && voices(22).crickets === 1 && voices(22).song < 0.01)
})

test('Vereinfachte Zylinder bleiben an ihrem Platz', () => {
  // The pipes of the organ once sank to half their height in the distance.
  const pipe = new T.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0)
  const { levels } = levelsOf(pipe)
  assert.equal(levels.length, 2)
  for (const { shape } of levels) {
    shape.computeBoundingBox()
    assert.ok(Math.abs(shape.boundingBox.min.y) < 1e-6 && Math.abs(shape.boundingBox.max.y - 1) < 1e-6)
  }
  assert.equal(levelsOf(new T.CylinderGeometry(1, 1, 5, 18).rotateZ(1)).levels.length, 0)
})

test('Vollendete Glorienfassade hat vier Türme, gültige Netze und offenen Zugang', () => {
  const meshes = buildGlory(palette, model.bounds)
  assert.ok(meshes.length > 0)
  let tops = 0
  for (const mesh of meshes) {
    assert.equal(mesh.userData.era, 'complete')
    const g = mesh.geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite), g.name)
    if (g.attributes.normal) assert.ok(g.attributes.normal.array.every(Number.isFinite), g.name)
    if (g.index) assert.ok(g.index.array.every((i) => i < g.attributes.position.count), g.name)
    if (mesh.boundingBox && mesh.boundingBox.max.y > 95) tops += mesh.count
  }
  assert.ok(tops >= 4, 'Expected at least 4 tall Glory bell tower meshes, got ' + tops)
  model.bounds.setEra('complete')
  try {
    // Formerly fenced construction yard opens, while the central portal stays walkable.
    assert.equal(free(15, 12.5, model.bounds), true)
    assert.equal(free(6.6, 8.4, model.bounds), false)
    const [x, z] = slide(0, 25, 0, -25, model.bounds)
    assert.ok(Math.hypot(x, z) < 0.01, JSON.stringify([x, z]))
  } finally {
    model.bounds.setEra('2026')
  }
})

test('Walking preview uses 3D stair lengths and a fixed lift cycle', () => {
  assert.deepEqual(journeyStats([0, 0], 0, []), { metres: 0, seconds: 0 })
  const stats = journeyStats([0, 0], -3, [
    { x: 23.2, z: 0, h: -3, kind: 'walk' },
    { x: 23.2, z: 4, h: 0, kind: 'steps' },
    { x: 23.2, z: 4, h: 60, kind: 'lift' },
  ])
  assert.equal(stats.metres, 88.2)
  assert.ok(Math.abs(stats.seconds - (10 + 5 / 1.58 + rideTime)) < 1e-8)
})

test('Walking progress tracks stairs, acceleration, cabin doors and pauses', () => {
  const camera = new T.PerspectiveCamera()
  camera.position.set(liftX, 1.67, liftZ - 2.15)
  const origin = { x: liftX, z: liftZ - 2.15, h: 0 }
  const legs = [
    { ...origin, h: 60, kind: 'lift' },
    { ...origin, h: 60, z: origin.z + 23.2, kind: 'walk' },
    { ...origin, h: 57, z: origin.z + 27.2, kind: 'steps' },
  ]
  const escort = new Escort(legs, () => {}, origin)
  let height = 0
  const advance = (seconds, fast = false) => {
    height = escort.advance(camera, height, seconds, fast, true)
  }
  advance(1)
  assert.equal(escort.remaining.metres, 88.2)
  advance(10)
  assert.ok(Math.abs(escort.remaining.metres - (88.2 - height)) < 1e-8)
  const paused = { ...escort.remaining }
  escort.paused = true
  advance(4)
  assert.deepEqual(escort.remaining, paused)
  escort.paused = false
  advance(12)
  assert.equal(escort.riding, false)
  advance(3, true)
  const split = escort.mapRoute(camera.position.x, camera.position.z, height)
  assert.deepEqual(split.past.slice(0, -1), [origin, legs[0]])
  assert.deepEqual(split.ahead.slice(1), legs.slice(1))
  assert.deepEqual(split.past.at(-1), split.ahead[0])
  assert.ok(Math.abs(split.ahead[0].z - origin.z - 9 * 2.32) < 1e-8)
  assert.ok(Math.abs(escort.remaining.seconds - (1 + 5 / 1.58)) < 1e-8)
  advance(10)
  assert.ok(escort.done)
  assert.ok(Math.abs(escort.remaining.metres) < 1e-8)
  assert.ok(Math.abs(escort.remaining.seconds) < 1e-8)
})

test('Tour progress skips visited stops for every partial selection and keeps shared viewpoints separate', () => {
  for (const walk of walks) {
    const total = walk.stops.length
    for (let mask = 1; mask < 1 << total; mask++) {
      for (let last = 0; last < total; last++) {
        if (!(mask & (1 << last))) continue
        // Node versions with Web Storage enabled share one session across masks.
        globalThis.sessionStorage?.removeItem('sagrada.walks.v1')
        const progress = walkProgress()
        const expected = walk.stops.map((_, i) => !!(mask & (1 << i)))
        expected.forEach((seen, i) => { if (seen) progress.record(walk, i) })
        progress.record(walk, last)
        const { count, visited, next } = progress.summary(walk)
        assert.deepEqual(visited, expected)
        assert.equal(count, expected.filter(Boolean).length)
        const open = expected.map((_, i) => (last + i + 1) % total).find(i => !expected[i])
        assert.equal(next, open ?? -1)
        for (const other of walks) {
          if (other !== walk) assert.equal(progress.summary(other).count, 0)
        }
      }
    }
  }
})

test('Die ruhige Kamera behält beim Sprung nur die tatsächliche Höhe und stellt die Position bei Fehlern wieder her', () => {
  const gait = new Gait()
  const camera = new T.PerspectiveCamera()
  camera.position.set(2, 1.67, 4)
  gait.advance(0.15, 0.05, () => {})
  gait.hop()
  gait.advance(0.1, 0.05, () => {})
  assert.ok(gait.lift > 0)
  assert.throws(() => gait.draw(camera, () => {
    assert.deepEqual(camera.position.toArray(), [2, 1.67 + gait.lift, 4])
    assert.equal(camera.rotation.x, 0)
    assert.equal(camera.rotation.z, 0)
    throw new Error('render interrupted')
  }, true), /render interrupted/)
  assert.deepEqual(camera.position.toArray(), [2, 1.67, 4])
})

test('soundscape sources have headroom, distinct surfaces and continuous loop splices', () => {
  const { ambience, bronze, foot, splash, render, rate } = foley
  const random = seed(92731)
  function peak(data) {
    let value = 0
    for (const x of data) value = Math.max(value, Math.abs(x))
    assert.ok(value > 0.01 && value < 1, 'unexpected sample peak ' + value)
    return value
  }
  const surfaces = ['paving', 'marble', 'crypt'].map(floor => foot(seed(12), floor))
  assert.equal(new Set(surfaces.map(peak)).size, 3)
  for (let i = 0; i < 5; i++) peak(splash(random))
  for (const deep of [true, false]) {
    const bell = bronze(deep, random)
    peak(bell)
    assert.ok(Math.abs(bell.at(-1)) < 0.0001)
    assert.ok(peak(bell.subarray(0, rate)) > peak(bell.subarray(rate * 2, rate * 3)))
  }
  for (const kind of ['leaves', 'rain', 'pond', 'avenue', 'nave']) peak(ambience(random, kind, 8))
  const oscillator = t => Math.sin(2 * Math.PI * 73.25 * t)
  const loop = render(1, oscillator, true)
  assert.ok(Math.abs(loop[0] - oscillator(1)) < 1e-6)
  assert.equal(voices(1).crickets, 1)
  assert.equal(voices(1).chirps, 0)
})

test('2D and 3D resolve all 30 shared stations and preserve optional portal details', () => {
  for (const [index, walk] of walks.entries()) {
    for (const stop of walk.stops.keys()) {
      assert.deepEqual(parseWalk('#rundgang/' + walk.cover + '/' + (stop + 1)), { index, stop, detail: '' })
    }
  }
  assert.deepEqual(parseWalk('#rundgang/stadt/2/hoffnungsportal/detail'), {
    index: 2, stop: 1, detail: 'hoffnungsportal/detail',
  })
  for (const path of ['stadt/0', 'licht/6', 'unbekannt/1', 'stadt/-2', 'stadt/1a']) {
    assert.equal(parseWalk('#rundgang/' + path), undefined)
  }
})

test('Straßenmöbel behalten 43-m-Fronten und Gehwege auch die kurzen Seiten', () => {
  const lot = [[0, 0], [43, 0], [43, 20], [0, 20]]
  for (const outline of [lot, lot.slice().reverse()]) {
    const long = fronts(outline, 2, 43)
    assert.equal(long.length, 2)
    const all = edges(outline, 2)
    assert.equal(all.length, 4)
    assert.deepEqual(long, all.filter(e => e.len === 43).map(({ start, end, ...e }) => e))
    for (const [i, e] of all.entries()) {
      assert.deepEqual(e.end, all[(i + 1) % all.length].start)
      assert.equal(e.start[0], e.a[0] === 0 ? -3.94 : 43 + 3.94)
      assert.equal(e.start[1], e.a[1] === 0 ? -3.94 : 20 + 3.94)
    }
  }
})
