const { createProfile, out, resize, withPond } = require('./electron.cjs')
const path = require('node:path')

async function launch() {
  return withPond(createProfile('preview'), async (page, app) => {
    const name = (name) => page.getByRole('button',{name,exact:true})
    const snap = async n => {
      await page.waitForTimeout(400)
      await page.screenshot({path:path.join(out,n+'.png')})
    }
    await snap('start')
    await name('Plant your first idea').click()
    await page.getByPlaceholder('What’s on your mind?').fill('An afternoon in Kyoto')
    await name('Wisteria').click()
    await snap('plant')
    await name('Plant idea').click()
    await snap('board')
    await page.locator('.wb-start').click()
    await page.getByLabel('Board text').fill('An early spring afternoon in Kyoto. Walk along the old canal before stopping for tea.')
    await page.keyboard.press('Escape')
    await name('Draw').click()
    await snap('writing')
    await name('Close board').click()
    await name('Settings').click()
    await snap('settings')
    await name('Dark').click()
    await name('Close dialog').click()
    await snap('night')
    await resize(app,page,860,620)
    await snap('small')
  })
}
launch().catch(error => { console.error(error); process.exitCode=1 })
