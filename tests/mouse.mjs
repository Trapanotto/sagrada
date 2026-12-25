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

/** Choosing a place takes the mouse at once. Check that, then give it back for the buttons that follow. */
export const loose = async (page) => {
  await page.waitForFunction(() => document.pointerLockElement?.localName === 'canvas', { timeout: 8000 })
  await page.evaluate(() => document.exitPointerLock())
  await page.waitForSelector('main:not(.looking)')
}

/** Press "Starten" once everything is loaded and give the mouse back, so that a test can use the buttons. */
export const begin = async (page, timeout = 120000) => {
  await page.waitForSelector('aside.ready #start', { visible: true, timeout })
  await page.click('#start')
  await page.waitForSelector('aside[hidden]')
  // At the organ the mouse stays free for the keys.
  if (!page.url().endsWith('#orgel')) await loose(page)
}
