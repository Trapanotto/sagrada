import type { BufferGeometry } from 'three'
import { program, unbound } from './device'

/** A tree that is photographed from all sides. Sizes in metres, the foot of the trunk stands at the origin. */
export type Sitter = { parts: { shape: BufferGeometry; stain: [number, number, number] }[]; half: number; low: number; high: number }

const studio = `
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=3) in vec3 pigment;
uniform vec3 frame,stain;
uniform vec2 side;
out vec3 tint,facing;
void main(){
    // side points to the right of the picture, the camera looks along the horizon.
    vec3 right=vec3(side.x,0.,side.y),ahead=vec3(-side.y,0.,side.x);
    float away=dot(position,ahead);
    // Nothing on a flat card shades anything else. Leaves deep in the crown and
    // the wood below it keep the dark of their place.
    float open=smoothstep(-.7,.85,away/frame.x)*smoothstep(-.1,.75,(position.y-frame.y)/(frame.z-frame.y));
    tint=pigment*stain*mix(.16,.82,open);
    facing=vec3(dot(normal,right),normal.y,dot(normal,ahead));
    gl_Position=vec4(dot(position,right)/frame.x,(position.y-frame.y)/(frame.z-frame.y)*2.-1.,-away/12.,1.);
}`
const film = `
in vec3 tint,facing;
uniform bool normals;
out vec4 result;
void main(){
    // Leaves have two sides. Keep the one that is seen.
    vec3 n=normalize(facing);
    if(n.z<0.)n=-n;
    // Pigments lie between 0 and 1, dark ones deserve finer steps.
    result=vec4(normals?n*.5+.5:sqrt(clamp(tint,0.,1.)),1.);
}`

/**
 * Pictures of every tree from `views` directions, one tree to a row. The upper
 * half of the sheet holds the colours, the lower half the directions of the
 * leaves, so that the light of every hour falls on them.
 */
export function portraits(gl: WebGL2RenderingContext, sitters: Sitter[], views: number, w: number, h: number) {
  const pass = program(gl, studio, film)
  const width = views * w,
    height = 2 * sitters.length * h
  const levels = 5
  const sheet = gl.createTexture()!
  gl.bindTexture(gl.TEXTURE_2D, sheet)
  unbound()
  gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, width, height)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  // Twigs are thinner than a point of the picture and need several samples.
  const samples = Math.min(8, gl.getParameter(gl.MAX_SAMPLES))
  const [fine, plain] = [gl.createFramebuffer(), gl.createFramebuffer()]
  const [ink, relief] = [gl.createRenderbuffer(), gl.createRenderbuffer()]
  gl.bindFramebuffer(gl.FRAMEBUFFER, plain)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sheet, 0)
  gl.bindFramebuffer(gl.FRAMEBUFFER, fine)
  gl.bindRenderbuffer(gl.RENDERBUFFER, ink)
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, width, h)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ink)
  gl.bindRenderbuffer(gl.RENDERBUFFER, relief)
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, width, h)
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, relief)
  pass.use()
  const color = gl.getParameter(gl.COLOR_CLEAR_VALUE) as Float32Array
  gl.clearColor(0, 0, 0, 0)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LESS)
  gl.depthMask(true)
  gl.disable(gl.CULL_FACE)
  gl.disable(gl.BLEND)
  const buffers: WebGLBuffer[] = []
  for (const [row, { parts, half, low, high }] of sitters.entries()) {
    const lists = parts.map(({ shape: g, stain }) => {
      const vao = gl.createVertexArray()
      gl.bindVertexArray(vao)
      for (const [i, name] of [
        [0, 'position'],
        [1, 'normal'],
        [3, 'color'],
      ] as const) {
        const data = gl.createBuffer()!
        buffers.push(data)
        gl.bindBuffer(gl.ARRAY_BUFFER, data)
        gl.bufferData(gl.ARRAY_BUFFER, g.attributes[name].array as Float32Array, gl.STATIC_DRAW)
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0)
      }
      const index = gl.createBuffer()!
      buffers.push(index)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, Uint32Array.from(g.index!.array), gl.STATIC_DRAW)
      return { vao, count: g.index!.count, stain }
    })
    pass.v3('frame', half, low, high)
    for (const normals of [0, 1]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fine)
      gl.viewport(0, 0, width, h)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      pass.int('normals', normals)
      for (let view = 0; view < views; view++) {
        gl.viewport(view * w, 0, w, h)
        const a = (2 * Math.PI * view) / views
        // Seen from the direction (cos a, sin a). architecture.vert turns the card the same way.
        pass.v2('side', Math.sin(a), -Math.cos(a))
        for (const { vao, count, stain } of lists) {
          pass.v3('stain', ...stain)
          gl.bindVertexArray(vao)
          gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0)
        }
      }
      const y = (row + normals * sitters.length) * h
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fine)
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain)
      // Multisampled pictures may only be copied to the same place. Go through a strip of its own.
      strip(y)
    }
    for (const { vao } of lists) gl.deleteVertexArray(vao)
  }
  function strip(y: number) {
    const between = gl.createRenderbuffer(),
      desk = gl.createFramebuffer()
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, desk)
    gl.bindRenderbuffer(gl.RENDERBUFFER, between)
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, width, h)
    gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, between)
    gl.blitFramebuffer(0, 0, width, h, 0, 0, width, h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, desk)
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plain)
    gl.blitFramebuffer(0, 0, width, h, 0, y, width, y + h, gl.COLOR_BUFFER_BIT, gl.NEAREST)
    gl.deleteFramebuffer(desk)
    gl.deleteRenderbuffer(between)
  }
  gl.bindVertexArray(null)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.clearColor(color[0], color[1], color[2], color[3])
  for (const b of buffers) gl.deleteBuffer(b)
  gl.deleteFramebuffer(fine)
  gl.deleteFramebuffer(plain)
  gl.deleteRenderbuffer(ink)
  gl.deleteRenderbuffer(relief)
  return sheet
}
