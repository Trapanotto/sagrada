import type { Busts } from './busts'
import { attendant } from './attendants'
import { corpus, figure } from './corpus'
import { ornament, skin, windows } from './crustCarving'
import { casting, thicket } from './doors'
import { nativity } from './nativity'
import { setPieceFallback, type Piece } from './pieces'
import { sidePortal } from './portals'
import type { Being } from './summits'
import { lattice } from './towers'
import { westPart } from './westCarving'

/** Everything the workshop can carve. The key is the name that piece() asks for. */
const trades: Record<string, (what: string, busts: () => Busts) => Piece> = {
  door: (side) => casting(Number(side)),
  gate: (name) => thicket(name.startsWith('hope'), name.endsWith('-1') ? -1 : 1),
  attendant: (i, busts) => attendant(Number(i), busts()),
  flight: (_, busts) => sidePortal(true, busts()),
  visitation: (_, busts) => sidePortal(false, busts()),
  nativity,
  being: (kind) => figure(kind as Being),
  crust: (part) => ({ skin, ornament, windows })[part as 'skin']!(),
  corpus,
  lattice,
  passion: westPart,
}

export function carveTrade(name: string, busts: () => Busts): Piece {
  const [trade, what] = name.split('/')
  return trades[trade](what, busts)
}

export function useCarvers(busts: Busts): void {
  setPieceFallback((name) => carveTrade(name, () => busts))
}
