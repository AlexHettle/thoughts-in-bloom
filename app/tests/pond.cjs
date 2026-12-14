const { createProfile, out, resize, sample, withPond } = require('./electron.cjs')
const sharp = require('sharp')
const path = require('node:path')
const assert = require('node:assert/strict')

async function check() {
  return withPond(createProfile('pond'), async (page, app) => {
    const button = name=>page.getByRole('button',{name,exact:true})
    const click = name=>button(name).click()
    const geometry = selector=>page.locator(selector).first().evaluate(svg=>
      Array.from(svg.querySelectorAll('path')).map(p=>p.getAttribute('d')).join('|'))
    const shot = async name=>page.screenshot({path:path.join(out,name+'.png')})
    // Probe the full moving layer, including the part normally transparent between flowers.
    async function checkDepth() {
      const pond = page.locator('.pond')
      const {width:w,height:h} = await pond.boundingBox()
      const width = Math.max(w,Math.min(w*1.45,h*1.36))
      const plane = page.locator('.water-plane')
      assert.equal(await plane.locator('canvas.water').count(),1)
      assert.equal(await plane.locator('.flower').count(),1)
      const overlay = await page.addStyleTag({content:'.water-plane::after{content:"";position:absolute;inset:0;background:magenta;z-index:99}.pond .light{display:none}'})
      const {data,info} = await sharp(await pond.screenshot({scale:'css'})).removeAlpha().raw().toBuffer({resolveWithObject:true})
      const probe = (x,y) => {
        const px = Math.round((x/1672-.5)*width+w/2), py = Math.round(y/941*h)
        if (px<=0 || px>=w) return undefined
        const i = (py*info.width + px)*info.channels
        return data[i]>238 && data[i+1]<15 && data[i+2]>238
      }
      for(const [x,y] of [[868,482],[480,372],[930,505],[1500,215]]) {
        if(probe(x,y)!==undefined) assert.equal(probe(x,y),true)
      }
      for(const [x,y] of [[200,607],[88,297],[351,832],[305,701],[1489,855],[845,40],[1072,141],[1325,123],[1500,260],[1360,150]]) {
        const visible=probe(x,y)
        if (visible!==undefined) assert.equal(visible,false,'Foreground leaking at '+[x,y]+' for '+[w,h])
      }
      await overlay.evaluate(node=>node.remove())
      console.log('PASS: water, pads and canopy depth at',w,h)
    }
    await page.waitForSelector('.water')
    await resize(app,page,860,620)
    await click('Plant your first idea')
    await page.getByLabel('Idea title').fill('Sketchbook')
    await click('Custom color')
    await page.getByLabel('Hex color').fill('#f18556')
    await shot('color-new')
    await page.mouse.click(16,160)
    assert.equal(await page.locator('dialog[open]').count(),1)
    assert.equal(await page.getByLabel('Idea title').inputValue(),'Sketchbook')
    await click('Custom color')
    assert.equal((await page.getByLabel('Hex color').inputValue()).toLowerCase(),'#f18556')
    await page.keyboard.press('Escape')
    const sketch = await geometry('.bloom-preview svg')
    await click('Plant idea')
    await page.waitForTimeout(430)
    assert.equal(await geometry('.idea-flower'),sketch,'Preview and planted bud match')
    await shot('small-board')
    await checkDepth()
    await page.locator('.edit-title').click()
    await click('Custom color')
    await page.getByLabel('Hex color').fill('9f89d2')
    await page.mouse.click(14,390)
    assert.equal(await page.locator('dialog[open]').count(),1)
    await click('Save changes')
    await resize(app,page,1440,930)
    await checkDepth()
    await click('Delete selected idea')
    await click('Cancel')
    await click('Close board')
    await click('List')
    assert.equal(await geometry('.idea-row svg'),sketch,'Recoloring and viewing the list preserve the bud')
    await click('Pond')
    await click('Plant an idea')
    assert.notEqual(await geometry('.bloom-preview svg'),sketch,'New buds have different petal outlines')
    await click('Cancel')
    await page.waitForTimeout(350)
    await checkDepth()
    console.log('PASS: custom color on both forms and header delete cancellation')
    // Track the image field actually composited onto the pond. A decorative
    // ring on the visible canvas alone should not pass these checks.
    await page.evaluate(()=>{
      const front=document.querySelector('canvas.water')
      const proto=CanvasRenderingContext2D.prototype
      const {putImageData,drawImage}=proto
      const fields=new WeakMap()
      let first,frame
      proto.putImageData=function(image,...args) {
        fields.set(this.canvas,image)
        return putImageData.call(this,image,...args)
      }
      proto.drawImage=function(source,...args) {
        if (this.canvas===front && fields.has(source)) {
          first ??= source
          frame={image:fields.get(source),shared:first===source,time:performance.now()}
        }
        return drawImage.call(this,source,...args)
      }
      window.wakeAt=([x,y,r])=>{
        if (!frame || frame.time!==performance.now()) return 0
        const rect=front.getBoundingClientRect()
        const {data,width,height}=frame.image
        const sx=width/rect.width, sy=height/rect.height
        let count=0
        for (let j=Math.floor((y-rect.top-r)*sy);j<(y-rect.top+r)*sy;j++)
          for (let i=Math.floor((x-rect.left-r)*sx);i<(x-rect.left+r)*sx;i++)
            if (data[4*(j*width+i)+3]>4) count++
        if (count && !frame.shared) throw Error('Water and lily interactions must share one wave field')
        return count
      }
      window.restorePaint=()=>Object.assign(proto,{putImageData,drawImage})
    })
    const wakeAt=(x,y,r=45)=>page.evaluate(region=>window.wakeAt(region),[x,y,r])
    const surface=()=>page.locator('canvas.water').evaluate(el=>el.toDataURL())
    await sample(page,29)
    const a=await surface()
    await page.mouse.move(394,555)
    await page.mouse.down()
    await page.mouse.move(647,620,{steps:11})
    await page.mouse.up()
    await sample(page,29)
    assert.equal(a===await surface(),false,'Water drag draws a wake')
    await sample(page,29.15)
    assert.ok(await wakeAt(520,588)>10,'Water drag displaces the surface midway between press and release')
    await shot('water-drag')
    await sample(page,30.5)
    assert.equal(await wakeAt(470,325),0,'The tap starts on undisturbed water')
    await page.mouse.click(470,325)
    await sample(page,30.65)
    assert.ok(await wakeAt(470,325)>10,'A single click displaces the same water as a drag')
    await shot('water-click')
    await sample(page,32)
    const b=await surface()
    const flower = await page.locator('button.flower').boundingBox()
    await page.mouse.move(flower.x+flower.width/2,flower.y+flower.height/2)
    await page.mouse.down()
    await page.mouse.move(1010,538,{steps:12})
    await sample(page,32)
    assert.equal(b===await surface(),false,'Dragging a flower draws a wake')
    await sample(page,32.15)
    assert.ok(await wakeAt(1010,538,flower.width*.6)>10,'The lily displaces the same surface as the pointer')
    await shot('flower-drag')
    await page.mouse.move(1285,256,{steps:8})
    await shot('flower-under-canopy')
    await page.mouse.up()
    await sample(page,33)
    const released=await page.locator('.flower').boundingBox()
    assert.ok(Math.abs(released.y+released.height/2-256)>10,'Flower settles in open water')
    await sample(page,36)
    assert.equal(await wakeAt(470,325),0,'The click disturbance subsides')
    await page.evaluate(()=>{ window.restorePaint(); delete window.restorePaint; delete window.wakeAt })
    await click('Sketchbook')
    await click('Delete selected idea')
    await page.getByRole('dialog').getByRole('button',{name:'Delete idea'}).click()
    await button('Plant your first idea').waitFor()
    console.log('PASS: water and flower wakes, release near canopy and deleting the active idea')
    assert.equal(await page.locator('header').getByRole('button',{name:/sound|volume|mute|audio/i}).count(),0)
    await click('Pause animation')
    await button('Resume animation').waitFor()
    assert.equal(await page.locator('.app').getAttribute('data-motion'),'false')
    await click('Resume animation')
    await button('Pause animation').waitFor()
    assert.equal(await page.locator('.app').getAttribute('data-motion'),'true')
    console.log('PASS: no sound toggle, animation pauses and resumes')
  })
}
check().catch(error=>{console.error(error);process.exitCode=1})
