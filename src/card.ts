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

/** The name of the card in use, or nothing if the browser keeps it to itself. */
export function cardName() {
  if (typeof document === 'undefined') return ''
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance' })
  if (!gl) return ''
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  return name
}
