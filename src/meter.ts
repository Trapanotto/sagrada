/**
 * Progress of the start as one number from 0 to 100. Files count by their
 * bytes, work on the building by its usual share of the time.
 */
export function meter(show: (percent: number) => void) {
  const share = { files: 55, work: 45 }
  const wanted = new Map<string, number>(),
    here = new Map<string, number>()
  let total = 0,
    received = 0,
    work = 0,
    shown = -1
  function update() {
    const value = (total ? share.files * Math.min(1, received / total) : 0) + share.work * work
    // Never run backwards, and leave the last percent to the first picture.
    const next = Math.min(99, Math.floor(value))
    if (next > shown) show((shown = next))
  }
  return {
    expect(name: string, bytes: number) {
      total += bytes - (wanted.get(name) ?? 0)
      wanted.set(name, bytes)
    },
    loaded(name: string, bytes: number) {
      // Worker reports are cumulative, not sizes of individual chunks.
      const current = Math.min(bytes, wanted.get(name) ?? bytes)
      received += current - (here.get(name) ?? 0)
      here.set(name, current)
      update()
    },
    /** Share of the building work done so far, 0 to 1. */
    built(fraction: number) {
      work = Math.max(work, Math.min(1, fraction))
      update()
    },
    finish: () => show((shown = 100)),
  }
}
export type Meter = ReturnType<typeof meter>
