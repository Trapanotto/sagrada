/**
 * Whether a graphics card, by the name the browser gives it, is one built into
 * the processor or an old small one. These draw a tenth of what a card for
 * games does. An unknown name counts as strong: the picture size still adapts.
 */
export function modest(name: string) {
  if (/swiftshader|llvmpipe|basic render|software/i.test(name)) return true
  if (/intel/i.test(name)) return !/\barc\b.*\b[ab]\d{3}/i.test(name)
  if (/geforce (gt |mx ?\d|\d{3}m|gtx? [4-9]\d\d(?!\d))/i.test(name)) return true
  // Built-in Radeons carry no model number of their own, or name the Vega cores they have.
  if (/radeon(\(tm\)|™)?( (hd|r[2-7]|vega \d{1,2}))?( \d+)? ?(graphics|series)/i.test(name)) return !/radeon.* (rx|pro) /i.test(name)
  return /mali|adreno|powervr|videocore/i.test(name)
}

/**
 * How the picture is asked for. The first request decides, so the question for
 * the name and the engine share it: a second surface would cost half a second.
 */
export const surface: WebGLContextAttributes = {
  alpha: false,
  antialias: false,
  powerPreference: 'high-performance',
}

/** The name of the card in use, or nothing if the browser keeps it to itself. */
export function cardName() {
  if (typeof document === 'undefined') return ''
  const gl = document.querySelector('canvas')?.getContext('webgl2', surface)
  if (!gl) return ''
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
}

/**
 * How fast the graphics card calculates, 1 being an RTX 3080. A small picture is
 * worked on for about fifty milliseconds. Cards at rest wake up slowly, and other
 * programs may be using them, so the best round counts.
 */
export function strength() {
  if (typeof document === 'undefined') return NaN
  const gl = document.querySelector('canvas')?.getContext('webgl2', surface)
  if (!gl) return NaN
  const size = 512
  const work = gl.createProgram()!
  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, 'void main(){gl_Position=vec4(vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.),0.,1.);}'],
    // The number of rounds is a uniform, or Windows spends half a second unrolling them.
    [
      gl.FRAGMENT_SHADER,
      `uniform int rounds;out vec4 o;void main(){
        vec4 a=gl_FragCoord.xyxy*.013,b=a.yzwx+1.7;
        for(int i=0;i<rounds;i++){a=a*b+vec4(.31,.17,.23,.41);b=fract(b*a.wzyx+.37);a=fract(a)*1.3;}
        o=a*b;}`,
    ],
  ]
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + source)
    gl.compileShader(shader)
    gl.attachShader(work, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(work)
  if (!gl.getProgramParameter(work, gl.LINK_STATUS)) return NaN
  const picture = gl.createTexture(),
    target = gl.createFramebuffer()
  gl.bindTexture(gl.TEXTURE_2D, picture)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, size, size)
  gl.bindFramebuffer(gl.FRAMEBUFFER, target)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0)
  gl.viewport(0, 0, size, size)
  gl.useProgram(work)
  gl.uniform1i(gl.getUniformLocation(work, 'rounds'), 128)
  const one = new Uint8Array(4)
  const round = (n: number) => {
    const start = performance.now()
    for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3)
    // Only a pixel that has been read is certain to be finished.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one)
    return performance.now() - start
  }
  round(1)
  let best = Infinity
  const start = performance.now()
  for (let n = 1; performance.now() - start < 50; ) {
    const time = round(n)
    // Browsers round their clock. Short rounds only tell how many more to ask for.
    if (time > 3 || n > 60) best = Math.min(best, time / n)
    if (time < 8) n *= 2
  }
  gl.useProgram(null)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  gl.bindTexture(gl.TEXTURE_2D, null)
  gl.deleteProgram(work)
  gl.deleteFramebuffer(target)
  gl.deleteTexture(picture)
  return reference / best
}
/** Milliseconds one round takes on an RTX 3080. */
const reference = 0.144
