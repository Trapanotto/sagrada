export interface PhotoRequest {
  width: number
  height: number
  format: string
  limit: number
}

/** Pixel dimensions and vertical share of the centered viewfinder.
 * Keep exact aspect ratios and bound custom formats to the pixel count of
 * a 16:9 shot at the same quality. A square must not allocate a 4K x 4K target. */
export function photoFrame({ width, height, format, limit }: PhotoRequest, maxTexture: number) {
  limit = Math.min(limit, maxTexture)
  if (!format) {
    const scale = limit / Math.max(width, height)
    return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), share: 1 }
  }
  const [x, y] = format.split(':').map(Number)
  const scale = Math.floor(Math.min(limit / Math.max(x, y), limit * 0.75 / Math.sqrt(x * y)))
  return { width: x * scale, height: y * scale, share: Math.min(1, width * y / (height * x)) }
}

export function croppedFov(fov: number, share: number) {
  return share === 1 ? fov : Math.atan(Math.tan(fov * Math.PI / 360) * share) * 360 / Math.PI
}
