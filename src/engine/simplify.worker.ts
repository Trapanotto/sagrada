import { simplify, type Mesh } from './simplify'

const port = self as unknown as {
  onmessage: (e: MessageEvent<{ id: number; mesh: Mesh }>) => void
  postMessage(message: unknown, transfer: Transferable[]): void
}
port.onmessage = ({ data: { id, mesh } }) => {
  const steps = simplify(mesh)
  port.postMessage(
    { id, steps },
    steps.map((s) => s.index.buffer as ArrayBuffer),
  )
}
