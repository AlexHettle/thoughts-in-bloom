const { createProfile, out, sample, withPond } = require('./electron.cjs')
const assert = require('node:assert/strict')
const path = require('node:path')
const { openGarden } = require('../desktop/storage.cjs')

const profile = createProfile('bumping')
const titles = ['Leaf', 'Rain', 'Sky']

function seed() {
  const db = openGarden(path.join(profile, 'ponds.sqlite'))
  const pond = { id: 'pond', name: 'My Pond' }
  const ideas = titles.map((title, i) => ({
    id: 'idea-' + i, title, pond: pond.id, updated: Date.now(),
    color: ['#ed819b', '#f5af36', '#65bcf2'][i], x: [.22, .415, .635][i], y: .54,
  }))
  try {
    db.save({
      state: { version: 1, active: pond.id, ponds: [pond], ideas, prefs: { motion: true, theme: 'light', fullBloom: false } },
      boards: ideas.map(idea => [idea.id, []]), deleted: [],
    })
  } finally { db.close() }
}

async function launch(run) {
  return withPond(profile, async page => {
    await page.getByRole('button', { name: titles[2], exact: true }).waitFor()
    assert.equal(await page.locator('.app').getAttribute('data-motion'), 'true')
    await sample(page, 10)
    const result = await run(page)
    assert.equal(await page.locator('.panel').count(), 0, 'Dragging should not open a board')
    return result
  })
}

// Measure button centers together, independent of petal animation and stacking order.
function centers(page) {
  return page.locator('.flowers .flower').evaluateAll((buttons, names) => names.map(name => {
    const flower = buttons.find(el => el.getAttribute('aria-label') === name)
    const { left, top, width, height } = flower.getBoundingClientRect()
    return { x: left + width / 2, y: top + height / 2, width }
  }), titles)
}

function pushed(before, after) {
  for (const [i, p] of after.entries()) {
    assert.ok(p.x - before[i].x > p.width * .2, titles[i] + ' should move right')
    if (!i) continue
    const left = after[i - 1]
    assert.ok(p.x > left.x, 'A fast drag must not jump through a neighbor')
    assert.ok(Math.hypot(p.x - left.x, (p.y - left.y) / .9) > p.width * .77, 'Keep neighboring pads apart')
  }
}

function samePositions(expected, actual, reason) {
  for (const [i, p] of actual.entries()) {
    const distance = Math.hypot(p.x - expected[i].x, p.y - expected[i].y)
    assert.ok(distance < p.width * .05, reason + ' for ' + titles[i] + ', drift ' + distance.toFixed(1) + ' px')
  }
}

// Sample the same moments even when the runner is too slow to hit 60 fps.
async function glide(page, index, direction, phase) {
  const now = await page.evaluate(() => performance.now()/1000)
  await sample(page, now)
  const start = await centers(page)
  await sample(page, now + .19)
  const middle = await centers(page)
  await sample(page, now + .77)
  const end = await centers(page)
  const distance = (a, b) => direction * (b[index].x - a[index].x)
  const early = distance(start, middle)
  const late = distance(middle, end)
  const width = start[index].width
  const report = phase + ' (early ' + early.toFixed(1) + ' px, late ' + late.toFixed(1) + ' px)'
  assert.ok(early > width * .025 && late > width * .01, 'Expected continued motion ' + report)
  assert.ok(late / .58 < .8 * early / .19,
    'Expected the glide to slow down ' + report)
  return [start, middle, end]
}

async function rest(page) {
  // Allow the remainder of the coast, then verify the pads stay put during autosave.
  const now = await page.evaluate(() => performance.now()/1000)
  await sample(page, now + 1.15)
  const stop = await centers(page)
  await page.waitForTimeout(400)
  await sample(page, now + 1.55)
  const settled = await centers(page)
  for (const [i, p] of settled.entries()) {
    assert.ok(Math.hypot(p.x - stop[i].x, p.y - stop[i].y) < 2, titles[i] + ' should come to rest')
  }
  return settled
}

async function drag(page) {
  const before = await centers(page)
  const [first, middle, last] = before
  // Cross the middle flower in one event, leaving the last beyond direct contact.
  const target = middle.x + .28 * first.width
  assert.ok(last.x - target > first.width, 'The third flower must be pushed by the second')
  async function push() {
    await page.mouse.move(first.x, first.y)
    await page.mouse.down()
    await page.mouse.move(target, first.y, { steps: 1 })
    await page.waitForFunction(({ x, name }) => {
      const rect = document.querySelector('.flower[aria-label="' + name + '"]').getBoundingClientRect()
      return rect.left + rect.width / 2 > x + rect.width * .2
    }, { x: last.x, name: titles[2] })
    const held = await centers(page)
    assert.ok(held[0].x > middle.x, 'The dragged flower follows the pointer past the middle')
    pushed(before, held)
  }

  await page.evaluate(() => document.addEventListener('pointerdown', e => { window.dragPointer = e.pointerId }, { once: true }))
  await push()
  const heldFrames = await glide(page, 2, 1, 'while the pointer is held still')
  for (const frame of heldFrames) {
    assert.ok(Math.abs(frame[0].x - target) < first.width * .04, 'The held flower should stay under the pointer')
    pushed(before, frame)
  }
  await page.screenshot({ path: path.join(out, 'bump-drag.png') })
  await page.getByRole('button', { name: titles[0], exact: true }).evaluate(el => {
    const pointerId = window.dragPointer
    el.dispatchEvent(new PointerEvent('pointercancel', { pointerId, pointerType: 'mouse', isPrimary: true, bubbles: true }))
    if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId)
  })
  // The synthetic cancel ends the app's drag. Release the physical mouse on empty water.
  await page.mouse.move(first.x, first.y - first.width)
  await page.mouse.up()
  await page.waitForTimeout(450)
  samePositions(before, await centers(page), 'Cancellation should restore the starting position')
  assert.equal(await page.locator('.panel').count(), 0)

  await push()
  await page.mouse.up()
  for (const frame of await glide(page, 2, 1, 'after releasing the chain')) pushed(before, frame)
  const settled = await rest(page)
  pushed(before, settled)
  await page.screenshot({ path: path.join(out, 'bump-settled.png') })
  return settled
}

async function flick(page, before) {
  const first = before[0]
  const release = first.x - first.width * .55
  await page.mouse.move(first.x, first.y)
  await page.mouse.down()
  await page.mouse.move(release, first.y, { steps: 1 })
  await page.mouse.up()
  await glide(page, 0, -1, 'after a flick into open water')
  const settled = await rest(page)
  assert.ok(settled[0].x < release - first.width * .1, 'A free flower should glide past the release point')
  samePositions([settled[0], ...before.slice(1)], settled, 'Flicking away should leave the other pads alone')
  await page.screenshot({ path: path.join(out, 'bump-flick.png') })
}

async function check() {
  seed()
  const settled = await launch(drag)
  await launch(async page => {
    const reopened = await centers(page)
    samePositions(settled, reopened, 'Relaunch should preserve the coast endpoint')
    await flick(page, reopened)
  })
  console.log('PASS: chain push, coast during hold and release, deceleration, cancellation, persistence and solo flick')
}

check().catch(error => { console.error(error); process.exitCode = 1 })
