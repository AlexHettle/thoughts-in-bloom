const { _electron } = require('playwright-core')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const out = path.resolve('.smoke')

function createProfile(name) {
  fs.mkdirSync(out, { recursive: true })
  return fs.mkdtempSync(path.join(out, name + '-'))
}

async function resize(app, page, width, height) {
  const [w,h] = await app.evaluate(({ BrowserWindow }, size) => {
    const win = BrowserWindow.getAllWindows()[0]
    win.setContentSize(...size)
    return win.getContentSize()
  }, [width,height])
  // A small Windows runner desktop can constrain the native window size.
  if (w !== width || h !== height || page.viewportSize()) {
    await page.setViewportSize({width,height})
  }
  await page.waitForFunction(([w,h]) => innerWidth === w && innerHeight === h, [width,height])
}

// Advance the animation clock independently of the runner's render speed.
// Leave requestAnimationFrame running so React and the canvas can both paint.
async function sample(page, seconds) {
  await page.evaluate(t => {
    performance.now = () => t * 1000
    window.sampleFrames = 0
  }, seconds)
  await page.waitForFunction(() => ++window.sampleFrames >= 4, undefined, {polling:'raf'})
}

async function withPond(profile, run) {
  const exe = process.argv[2]
  const fresh = !fs.existsSync(path.join(profile, 'ponds.sqlite'))
  const app = await _electron.launch({
    executablePath: exe ? path.resolve(exe) : require('electron'),
    args: [...(exe ? [] : ['.']), '--user-data-dir=' + profile, '--force-device-scale-factor=1'],
    timeout: 45000,
  })
  const errors = []
  let page
  try {
    const userData = await app.evaluate(({app}) => app.getPath('userData'))
    assert.equal(path.relative(profile,userData), '', 'Expected an isolated test profile')
    page = await app.firstWindow({timeout:30000})
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', event => { if (event.type() === 'error') errors.push(event.text()) })
    page.setDefaultTimeout(15000)
    await resize(app, page, 1440, 930)
    await page.locator('.app').waitFor()
    await page.evaluate(() => document.fonts.ready.then(() => true))
    // Windows can start a new pond paused. Keep saved preferences on relaunch.
    if (fresh && await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      await page.getByRole('button', {name:'Resume animation', exact:true}).click()
      await page.getByRole('button', {name:'Pause animation', exact:true}).waitFor()
    }
    const result = await run(page, app)
    assert.deepEqual(errors, [], 'Unexpected renderer errors')
    return result
  } catch (error) {
    if (errors.length) console.error(errors)
    const suite = path.basename(process.argv[1], '.cjs')
    if (page && !page.isClosed()) {
      await page.screenshot({path:path.join(out, suite+'-failure.png'),timeout:5000}).catch(console.error)
    }
    throw error
  } finally {
    await app.close()
  }
}

module.exports = { createProfile, out, resize, sample, withPond }
