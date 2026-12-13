import type { XYZ } from '../fabric'

// A linear texture containing the six hemispherical irradiances at every grid point.
// The file stores sqrt irradiance to preserve the low end of the light in the nave.
export interface Field {
  size: XYZ
  step: XYZ
  start: XYZ
  pixels: Uint8Array
  peak: number
}
export async function readField(response: Response): Promise<Field> {
  if (!response.ok || !response.body) throw Error('Lichtdaten fehlen')
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const end = 4 + new DataView(buffer).getUint32(0, true)
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, end - 4)))
  const pixels = new Uint8Array(buffer, end)
  const [w, h, d] = meta.size
  if (pixels.length !== w * h * d * 18) throw Error('Lichtdaten beschädigt')
  return { ...meta, pixels }
}
export function uploadField(gl: WebGL2RenderingContext, field: Field) {
  const [w, h, d] = field.size
  const tex = gl.createTexture()!,
    t = gl.TEXTURE_3D
  gl.activeTexture(gl.TEXTURE0 + 9)
  gl.bindTexture(t, tex)
  gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(t, axis, gl.CLAMP_TO_EDGE)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texImage3D(t, 0, gl.RGB8, w, h, 6 * d, 0, gl.RGB, gl.UNSIGNED_BYTE, field.pixels)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
}
