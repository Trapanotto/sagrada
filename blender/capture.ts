import {
  PerspectiveCamera,
  MeshBasicMaterial,
  type InstancedMesh,
  type MeshStandardMaterial,
  type Texture,
} from 'three'
import { site } from '../src/site'
import { meter } from '../src/meter'
import { engine } from '../src/engine/render'
import { approach, viewpoints } from '../src/approach'

declare function sendFile(id: string, b64: string): Promise<void>
export async function capture(binary: boolean) {
  const { palette, scene, fabric, field } = await site(meter(() => {}))
  const camera = new PerspectiveCamera(72, 16 / 9, 0.09, 1100)
  const canvas = document.createElement('canvas')
  const pipeline = engine(canvas, scene, camera, palette, field)
  pipeline.resize(1280, 720)
  pipeline.setTime(8)
  const cells = scene.children as InstancedMesh[]
  const materials: Record<number, unknown> = {},
    meshes: Record<number, unknown> = {}
  const images: Record<number, string> = {}
  const buffers: BlobPart[] = []
  let bytes = 0
  function file(a: Float32Array | Uint32Array) {
    const part = [bytes, a.length]
    buffers.push(a as BlobPart)
    bytes += a.byteLength
    return part
  }
  function texture(t: Texture | null) {
    if (!t) return null
    if (t.name.endsWith('.jpg')) return t.name
    if (!images[t.id]) images[t.id] = t.image.toDataURL().split(',')[1]
    return t.id + '.png'
  }
  const batches = cells.map((mesh) => {
    const mat = mesh.material as MeshStandardMaterial
    if (!materials[mat.id])
      materials[mat.id] = {
        scale: mat.name === 'familia' ? 0.74 : mat.userData.scale,
        wrap: mat.userData.wrap,
        name: mat.name,
        base: mat.color.toArray(),
        metal: mat.metalness,
        rough: mat.roughness,
        basic: mat instanceof MeshBasicMaterial,
        cut: mat.alphaTest,
        emission: mat.emissive?.clone().multiplyScalar(mat.emissiveIntensity).toArray(),
        surface: texture(mat.map),
        normal: texture(mat.normalMap),
        roughness: texture(mat.roughnessMap),
        strength: mat.normalScale?.x,
      }
    return {
      material: mat.id,
      instances: file(mesh.instanceMatrix.array as Float32Array),
      variants: [] as number[],
    }
  })
  const cameras = []
  for (const [id, x] of viewpoints) {
    const { pitch, yaw, fov } = approach(x)
    camera.position.set(x, 1.67, -60)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    camera.fov = fov
    camera.updateProjectionMatrix()
    fabric.updateDetails(camera.position, fov, 720)
    for (let i = 0; i < pipeline.samples; i++) pipeline.render(i)
    await sendFile(id + '-webgl.png', canvas.toDataURL('image/png').split(',')[1])
    cameras.push({ id, fov, matrix: camera.matrixWorld.elements.slice() })
    cells.forEach(({ geometry: g }, i) => {
      batches[i].variants.push(g.id)
      if (meshes[g.id]) return
      const field = (name: string) =>
        g.attributes[name] ? file(g.attributes[name].array as Float32Array) : null
      meshes[g.id] = {
        name: g.name,
        pos: field('position'),
        normal: field('normal'),
        uv: field('uv'),
        color: field('color'),
        indices: g.index ? file(new Uint32Array(g.index.array)) : null,
      }
    })
  }
  if (binary) {
    for (const [key, data] of Object.entries(images)) await sendFile(key + '.png', data)
    const body = new Blob(buffers)
    for (let i = 0; i < body.size; i += 3 * 1024 * 1024) {
      const chunk = body.slice(i, i + 3 * 1024 * 1024),
        reader = new FileReader()
      const data = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve((reader.result as string).split(',')[1])
        reader.onerror = reject
        reader.readAsDataURL(chunk)
      })
      await sendFile('scene.bin', data)
    }
  }
  return { sun: palette.toSun.value.toArray(), cameras, materials, meshes, batches, bytes }
}
