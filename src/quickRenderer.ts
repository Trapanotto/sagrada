import files from './walkFiles.json'
export type Part = keyof typeof files

// Content-addressed files. Cache only these small sectors and tolerate private
// browsing, quota failures and an offline package served by the service worker.
async function sector(part: Part) {
  const url = new URL('./pack/' + files[part], location.href).href
  let cache: Cache | undefined
  try {
    cache = await caches.open('sagrada-walk-1')
  } catch {}
  const cached = await cache?.match(url).catch(() => undefined)
  const response =
    cached ??
    (await fetch(url, {
      signal: typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(15000) : undefined,
    }))
  if (!response.ok || !response.body) throw Error(part)
  const copy = !cached && cache ? response.clone() : undefined
  try {
    const data = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    const count = new DataView(data).getUint32(0, true)
    const offset = 4 + 10 * count
    if (!count || count >= 65535 || data.byteLength <= offset || (data.byteLength - offset) % 6) throw Error(part)
    if (copy) void cache!.put(url, copy).catch(() => {})
    return { vertices: new Uint8Array(data, 4, offset - 4), indices: new Uint16Array(data, offset) }
  } catch (error) {
    if (cached) await cache?.delete(url).catch(() => {})
    throw error
  }
}

export function quickRenderer(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, powerPreference: 'low-power' })
  if (!gl) throw Error('WebGL2 unavailable')
  const program = gl.createProgram()!
  function shader(kind: number, source: string) {
    const s = gl!.createShader(kind)!
    gl!.shaderSource(s, '#version 300 es\nprecision highp float;\n' + source)
    gl!.compileShader(s)
    gl!.attachShader(program, s)
    gl!.deleteShader(s)
  }
  shader(
    gl.VERTEX_SHADER,
    `
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 paint;
    uniform vec3 eye;
    uniform vec4 turn;
    uniform vec2 lens;
    out vec3 world, color;
    void main(){
      world=point*.01;
      vec3 p=world-eye;
      float d=dot(p.xz,turn.xy);
      float depth=d*turn.w+p.y*turn.z;
      gl_Position=vec4(dot(p.xz,vec2(-turn.y,turn.x))*lens.x,
        (p.y*turn.w-d*turn.z)*lens.y,depth*1.0008-.2,depth);
      color=mix(paint,vec3(.94,.86,.72),smoothstep(34.,168.,length(p))*.64);
    }`,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `
    in vec3 world, color;
    out vec4 outColor;
    void main(){
      vec3 c=color;
      if(abs(world.y)<.012){
        vec2 tile=world.xz*vec2(.55,1.);
        vec2 edge=abs(fract(tile+.5)-.5)/max(fwidth(tile),vec2(.001));
        c*=.85+.15*smoothstep(.0,.85,min(edge.x,edge.y));
      }
      outColor=vec4(c,1.);
    }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program) ?? 'Shader')
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  const eye = gl.getUniformLocation(program, 'eye')
  const turn = gl.getUniformLocation(program, 'turn')
  const lens = gl.getUniformLocation(program, 'lens')
  const meshes = new Map<Part, { vao: WebGLVertexArrayObject; count: number }>()
  const pending = new Map<Part, Promise<void>>()
  async function upload(part: Part) {
    const { vertices, indices } = await sector(part)
    const vao = gl!.createVertexArray()!
    gl!.bindVertexArray(vao)
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer())
    gl!.bufferData(gl!.ARRAY_BUFFER, vertices, gl!.STATIC_DRAW)
    gl!.enableVertexAttribArray(0)
    gl!.vertexAttribPointer(0, 3, gl!.SHORT, false, 10, 0)
    gl!.enableVertexAttribArray(1)
    gl!.vertexAttribPointer(1, 3, gl!.UNSIGNED_BYTE, true, 10, 6)
    gl!.bindBuffer(gl!.ELEMENT_ARRAY_BUFFER, gl!.createBuffer())
    gl!.bufferData(gl!.ELEMENT_ARRAY_BUFFER, indices, gl!.STATIC_DRAW)
    meshes.set(part, { vao, count: indices.length })
  }
  return {
    has: (part: Part) => meshes.has(part),
    load(part: Part) {
      if (!pending.has(part))
        pending.set(
          part,
          upload(part).catch((error) => {
            pending.delete(part)
            throw error
          }),
        )
      return pending.get(part)!
    },
    draw(parts: Part[], x: number, z: number, yaw: number, pitch: number, quality: number) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      const ratio = Math.min(devicePixelRatio, Math.sqrt(920000 / (w * h))) * quality
      const width = Math.round(w * ratio),
        height = Math.round(h * ratio)
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width
        canvas.height = height
      }
      gl.viewport(0, 0, width, height)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.uniform3f(eye, x, 1.67, z)
      gl.uniform4f(turn, Math.sin(yaw), -Math.cos(yaw), Math.sin(pitch), Math.cos(pitch))
      const f = Math.min(1.43, Math.max(0.76, (w / h) * 1.1))
      gl.uniform2f(lens, (f * h) / w, f)
      for (const part of parts) {
        const mesh = meshes.get(part)
        if (!mesh) continue
        gl.bindVertexArray(mesh.vao)
        gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0)
      }
    },
  }
}
