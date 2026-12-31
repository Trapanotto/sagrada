import { decode, type Part } from './mesh'

self.onmessage = ({ data: { part, data } }: MessageEvent<{ part: Part; data: ArrayBuffer }>) => {
  const mesh = decode(part, new Uint8Array(data))
  self.postMessage({ part, mesh }, { transfer: [mesh.vertices.buffer, mesh.indices.buffer] })
}
