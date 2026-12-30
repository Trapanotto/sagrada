/** Numbers keys in order of appearance. A Map is several times slower with this many entries. */
export function numbering(expected: number) {
  let size = 1 << Math.max(6, Math.ceil(Math.log2(expected * 2)))
  let keys = new Float64Array(size),
    ids = new Uint32Array(size),
    count = 0
  const spot = (key: number) => {
    const high = Math.floor(key / 4294967296)
    let h = Math.imul((key >>> 0) ^ Math.imul(high, 0x9e3779b1), 0x85ebca6b)
    h = (h ^ (h >>> 15)) & (size - 1)
    while (ids[h] !== 0 && keys[h] !== key) h = (h + 1) & (size - 1)
    return h
  }
  function grow() {
    const [k, v] = [keys, ids]
    size *= 2
    keys = new Float64Array(size)
    ids = new Uint32Array(size)
    k.forEach((key, i) => {
      if (!v[i]) return
      const h = spot(key)
      keys[h] = key
      ids[h] = v[i]
    })
  }
  return {
    clear() {
      if (!count) return
      // One-based IDs mark occupied slots. Stale keys can stay untouched.
      ids.fill(0)
      count = 0
    },
    of(key: number) {
      let h = spot(key)
      if (!ids[h]) {
        if (count * 2 >= size) {
          grow()
          h = spot(key)
        }
        keys[h] = key
        ids[h] = ++count
      }
      return ids[h] - 1
    },
    get count() {
      return count
    },
  }
}
