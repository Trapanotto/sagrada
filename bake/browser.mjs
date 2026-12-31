// Finds a Chromium for the bake and the tests. BROWSER_PATH overrides the search.
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

const cache = join(homedir(), 'Library/Caches/ms-playwright')
const shells = existsSync(cache)
  ? readdirSync(cache).filter((d) => d.startsWith('chromium_headless_shell')).sort().reverse()
      .map((d) => join(cache, d, 'chrome-headless-shell-mac-arm64/chrome-headless-shell'))
  : []
export const browserPath = [
  process.env.BROWSER_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  ...shells,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find((p) => p && existsSync(p))
if (!browserPath) throw Error('Set BROWSER_PATH to a Chrome, Chromium or Edge executable.')
