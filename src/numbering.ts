/** Numbers keys in order of appearance. A Map is several times slower with this many entries. */
export function numbering(expected: number) {
  let size = 1 << Math.max(6, Math.ceil(Math.log2(expected * 2 + 1)))
  let keys = new Float64Array(size).fill(-1),
    ids = new Uint32Array(size),
    count = 0
  const spot = (key: number) => {
    const high = Math.floor(key / 4294967296)
    let h = Math.imul((key >>> 0) ^ Math.imul(high, 0x9e3779b1), 0x85ebca6b)
    h = (h ^ (h >>> 15)) & (size - 1)
    while (keys[h] !== -1 && keys[h] !== key) h = (h + 1) & (size - 1)
    return h
  }
  function grow() {
    const [k, v] = [keys, ids]
    size *= 2
    keys = new Float64Array(size).fill(-1)
    ids = new Uint32Array(size)
    k.forEach((key, i) => {
      if (key === -1) return
      const h = spot(key)
      keys[h] = key
      ids[h] = v[i]
    })
  }
  return {
    clear() {
      keys.fill(-1)
      count = 0
    },
    of(key: number) {
      let h = spot(key)
      if (keys[h] === -1) {
        if (count * 2 >= size) {
          grow()
          h = spot(key)
        }
        keys[h] = key
        ids[h] = count++
      }
      return ids[h]
    },
    get count() {
      return count
    },
  }
}
