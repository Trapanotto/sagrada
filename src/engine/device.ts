import { DynamicDrawUsage, DataTexture, Matrix4, Sphere, type Frustum } from 'three'
import type { BufferAttribute, InstancedMesh, Texture } from 'three'
import { SRGBColorSpace, MirroredRepeatWrapping, RepeatWrapping, HalfFloatType } from 'three'

type GL = WebGL2RenderingContext

export function program(gl: GL, vertex: string, fragment: string) {
  const id = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(
      shader,
      '#version 300 es\nprecision highp float;\nprecision highp int;\nprecision highp sampler2DShadow;\n' +
        source,
    )
    gl.compileShader(shader)
    gl.attachShader(id, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(id)
  if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
    const logs = gl
      .getAttachedShaders(id)
      ?.map((s) => gl.getShaderInfoLog(s))
      .join('\n')
    throw Error(logs + ' ' + gl.getProgramInfoLog(id))
  }
  const locations = new Map<string, WebGLUniformLocation | null>()
  function uniform(name: string) {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(id, name))
    return locations.get(name)!
  }
  return {
    use: () => gl.useProgram(id),
    int: (k: string, v: number) => gl.uniform1i(uniform(k), v),
    float: (k: string, v: number) => gl.uniform1f(uniform(k), v),
    v2: (k: string, a: number, b: number) => gl.uniform2f(uniform(k), a, b),
    v3: (k: string, a: number, b: number, c: number) => gl.uniform3f(uniform(k), a, b, c),
    mat: (k: string, v: Float32List) => gl.uniformMatrix4fv(uniform(k), false, v),
    sampler: (name: string, unit: number, t: WebGLTexture) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(uniform(name), unit)
    },
  }
}

// Share geometry and per-cell transform buffers between VAOs for the three LODs.
export function geometryStore(gl: GL) {
  const buffers = new WeakMap<BufferAttribute, WebGLBuffer>()
  const versions = new WeakMap<BufferAttribute, number>()
  const layout = new WeakMap<InstancedMesh, Map<number, WebGLVertexArrayObject>>()
  function bind(target: number, attr: BufferAttribute) {
    let buffer = buffers.get(attr)
    if (!buffer) {
      buffer = gl.createBuffer()!
      gl.bindBuffer(target, buffer)
      gl.bufferData(target, attr.array as BufferSource, gl.STATIC_DRAW)
      buffers.set(attr, buffer)
    } else gl.bindBuffer(target, buffer)
  }
  gl.vertexAttrib3f(3, 1, 1, 1)
  // A second, conservative cull inside large cells. Retain the matrices on the
  // CPU so the camera, mirror and shadow views can compact independently.
  const ranges = new WeakMap<InstancedMesh, { spheres: Sphere[]; packed: Float32Array }>()
  function subset(mesh: InstancedMesh) {
    let part = ranges.get(mesh)
    if (!part) {
      const g = mesh.geometry
      if (!g.boundingSphere) g.computeBoundingSphere()
      const matrix = new Matrix4()
      const spheres = Array.from({ length: mesh.count }, (_, i) => {
        mesh.getMatrixAt(i, matrix)
        return g.boundingSphere!.clone().applyMatrix4(matrix)
      })
      part = { spheres, packed: new Float32Array(mesh.count * 16) }
      ranges.set(mesh, part)
    }
    return part
  }
  return (mesh: InstancedMesh, frustum: Frustum, hidden?: (bound: Sphere) => boolean) => {
    const g = mesh.geometry
    let count = mesh.count
    const size = g.index?.count ?? g.attributes.position.count
    const dynamic = mesh.instanceMatrix.usage === DynamicDrawUsage
    if (dynamic && versions.get(mesh.instanceMatrix) !== mesh.instanceMatrix.version) {
      bind(gl.ARRAY_BUFFER, mesh.instanceMatrix)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, mesh.instanceMatrix.array as BufferSource)
      versions.set(mesh.instanceMatrix, mesh.instanceMatrix.version)
    }
    const compact = !dynamic && mesh.count > 3 && (size > 120 || (size > 36 && mesh.count > 300))
    if (compact) {
      const { spheres, packed } = subset(mesh)
      const elements = mesh.instanceMatrix.array
      count = 0
      for (let i = 0; i < spheres.length; i++) {
        if (!frustum.intersectsSphere(spheres[i]) || hidden?.(spheres[i])) continue
        for (let k = 0; k < 16; k++) packed[count * 16 + k] = elements[i * 16 + k]
        count++
      }
      if (!count) return
      bind(gl.ARRAY_BUFFER, mesh.instanceMatrix)
      gl.bufferData(gl.ARRAY_BUFFER, packed, gl.STREAM_DRAW, 0, count * 16)
    }
    let variants = layout.get(mesh)
    if (!variants) layout.set(mesh, (variants = new Map()))
    let vao = variants.get(g.id)
    if (!vao) {
      vao = gl.createVertexArray()!
      gl.bindVertexArray(vao)
      variants.set(g.id, vao)
      for (const [i, name] of ['position', 'normal', 'uv', 'color'].entries()) {
        const attr = g.attributes[name] as BufferAttribute
        if (!attr) continue
        bind(gl.ARRAY_BUFFER, attr)
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, attr.itemSize, gl.FLOAT, false, 0, 0)
      }
      bind(gl.ARRAY_BUFFER, mesh.instanceMatrix)
      for (let i = 0; i < 4; i++) {
        gl.enableVertexAttribArray(4 + i)
        gl.vertexAttribPointer(4 + i, 4, gl.FLOAT, false, 64, i * 16)
        gl.vertexAttribDivisor(4 + i, 1)
      }
      if (g.index) bind(gl.ELEMENT_ARRAY_BUFFER, g.index)
    } else gl.bindVertexArray(vao)
    if (g.index)
      gl.drawElementsInstanced(
        gl.TRIANGLES,
        g.index.count,
        g.index.array.BYTES_PER_ELEMENT === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT,
        0,
        count,
      )
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, g.attributes.position.count, count)
  }
}
export function textures(gl: GL) {
  const cache = new WeakMap<Texture, WebGLTexture>()
  const target = gl.TEXTURE_2D,
    aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  const max = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1
  // The scene fragment shader uses units 0–15, including the roof shadow on 15.
  // Texture uploads only need a binding, so use the last combined unit.
  const uploadUnit = gl.TEXTURE0 + gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) - 1
  const white = gl.createTexture()!
  gl.bindTexture(target, white)
  gl.texImage2D(target, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]))
  gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  return (asset?: Texture | null) => {
    if (!asset) return white
    let tex = cache.get(asset)
    if (tex) return tex
    tex = gl.createTexture()!
    // Upload on a reserved unit so loading one map can't overwrite the preceding sampler.
    gl.activeTexture(uploadUnit)
    gl.bindTexture(target, tex)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, asset.flipY)
    const img = asset.image
    if (asset.type === HalfFloatType)
      gl.texImage2D(target, 0, gl.RGBA16F, img.width, img.height, 0, gl.RGBA, gl.HALF_FLOAT, img.data)
    else if (asset instanceof DataTexture)
      gl.texImage2D(target, 0, gl.RGBA8, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.data)
    else
      gl.texImage2D(
        target,
        0,
        asset.colorSpace === SRGBColorSpace ? gl.SRGB8_ALPHA8 : gl.RGBA8,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      )
    const wrap = (w: number) =>
      w === MirroredRepeatWrapping ? gl.MIRRORED_REPEAT : w === RepeatWrapping ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.texParameteri(target, gl.TEXTURE_WRAP_S, wrap(asset.wrapS))
    gl.texParameteri(target, gl.TEXTURE_WRAP_T, wrap(asset.wrapT))
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(target)
    if (aniso && asset.type !== HalfFloatType) gl.texParameterf(target, aniso.TEXTURE_MAX_ANISOTROPY_EXT, max)
    cache.set(asset, tex)
    return tex
  }
}

export function framebuffer(gl: GL, w: number, h: number, mode: 'shadow' | 'scene' | 'blur', hdr = true) {
  const fbo = gl.createFramebuffer()!
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
  function attach(depth: boolean) {
    const tex = gl.createTexture()!,
      t = gl.TEXTURE_2D
    gl.bindTexture(t, tex)
    gl.texStorage2D(t, 1, depth ? gl.DEPTH_COMPONENT24 : hdr ? gl.RGBA16F : gl.RGBA8, w, h)
    const filter = depth && mode !== 'shadow' ? gl.NEAREST : gl.LINEAR
    gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (mode === 'shadow') gl.texParameteri(t, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, depth ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, t, tex, 0)
    return tex
  }
  const color = mode !== 'shadow' ? attach(false) : null
  const depth = mode !== 'blur' ? attach(true) : null
  if (!color) {
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
  }
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
    throw Error('Framebuffer ' + mode + ' ' + w + '×' + h)
  return {
    color,
    depth,
    w,
    h,
    bind: () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.viewport(0, 0, w, h)
    },
    free: () => {
      gl.deleteTexture(color)
      gl.deleteTexture(depth)
      gl.deleteFramebuffer(fbo)
    },
  }
}
