import { depot } from './depot'
import { lifetime, loading } from './landing'

// Begin the large assets alongside the scene, never on a compact-only visit.
lifetime.signal.throwIfAborted()
export const files = depot(loading)
lifetime.signal.addEventListener('abort', () => files.close(), { once: true })
files.prime()
