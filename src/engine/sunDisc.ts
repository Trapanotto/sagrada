// Successive rotations of the solar disc. Each frame traces symmetric
// pairs, so even the first exposure has no directional offset.
export function sunDisc(sample: number) {
  const angle = sample * 2.399963229728653
  return { x: Math.cos(angle), y: Math.sin(angle) }
}
