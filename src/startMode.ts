// Choose before importing the WebGL engine. An explicit quality setting or a
// deep link belongs to the full visit, even when the browser hides GPU data.
const query = new URLSearchParams(location.search)
export const compactModel = query.get('modell') === '1'
export const constrained =
  matchMedia('(pointer: coarse)').matches ||
  (navigator.hardwareConcurrency || Infinity) <= 8 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? Infinity) <= 4
export const quickStart =
  !compactModel &&
  !location.hash &&
  (query.get('schnell') === '1' || (constrained && !query.has('schnell') && !query.has('qualitaet')))
