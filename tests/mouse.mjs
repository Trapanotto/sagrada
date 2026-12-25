// On Windows even an invisible browser can hold the real mouse pointer when a
// page asks for pointer lock. Tests must never do that to the person at the
// computer. This stand-in behaves the same way for the page and touches nothing else.
export const freeMouse = (page) =>
  page.evaluateOnNewDocument(() => {
    let holder = null
    const hold = (element) => {
      if (holder === element) return
      holder = element
      queueMicrotask(() => document.dispatchEvent(new Event('pointerlockchange', { bubbles: true })))
    }
    Element.prototype.requestPointerLock = async function () {
      hold(this)
    }
    Document.prototype.exitPointerLock = () => hold(null)
    Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => holder })
    // The browser keeps the Escape that ends a lock to itself.
    addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || !holder) return
        event.stopImmediatePropagation()
        event.preventDefault()
        hold(null)
      },
      true,
    )
  })
