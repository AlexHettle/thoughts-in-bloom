const { test } = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { openGarden } = require('../desktop/storage.cjs')
const { buildSync } = require('esbuild')
function moduleOf(file) {
  const {outputFiles} = buildSync({entryPoints:[path.resolve('src',file)], format:'cjs', bundle:true, platform:'node', write:false})
  const result = {exports:{}}
  new Function('module', outputFiles[0].text)(result)
  return result.exports
}
const { getGrowth, isBoardItem } = moduleOf('boardModel.ts')
const { makePondClock } = moduleOf('pondClock.ts')
const { arrange, push, atRest, nudge, advance, release, moving } = moduleOf('flowerPhysics.ts')
const { loopSeconds, paths } = moduleOf('swimming.ts')
const drawKoi = moduleOf('koi.ts').school(1440,854)
const { validGarden, changes, phaseAt, restoreGarden, nextPosition, pageSize } = moduleOf('model.ts')
const text = {type:'text',id:'one',x:5,y:10,w:200,h:70,size:18,color:'#203b37',text:'Morning'}
const idea = {id:'idea-1',title:'Sketch',pond:'one',items:[text],color:'#ff3366',updated:20000,x:.3,y:.4}
const g = {version:1,active:'one',ponds:[{id:'one',name:'My Pond'}],ideas:[idea],prefs:{motion:true,theme:'auto',fullBloom:false}}

test('elapsed time advances without frames and pauses only on request', () => {
  let now = 125
  const clock = makePondClock(true,()=>now)
  now += 4412450
  assert.equal(clock.seconds(),4412.45)
  clock.setRunning(false)
  now += 300000
  assert.equal(clock.seconds(),4412.45)
  clock.setRunning(true)
  now += 250
  assert.equal(clock.seconds(),4412.7)
})

test('older backups restore their boards without bringing back retired preferences', () => {
  for (const sound of [true, false]) {
    const older = {...g, prefs:{...g.prefs, sound}}
    const restored = restoreGarden(g, older)
    assert.deepEqual(restored.prefs, g.prefs)
    assert.deepEqual(restored.ideas.at(-1).items, idea.items)
  }
})

test('koi movement, markings, fins and wakes repeat seamlessly after skipped loops', () => {
  function frame(t) {
    const values = []
    const context = new Proxy({},{get:()=> (...args) => values.push(...args.filter(n => typeof n === 'number'))})
    drawKoi(context,t)
    assert.ok(values.length>1000 && values.every(Number.isFinite))
    return values
  }
  const first = frame(0)
  assert.deepEqual(first,frame(loopSeconds))
  assert.deepEqual(frame(32.75),frame(loopSeconds*40+32.75))
  assert.notDeepEqual(first,frame(1))
  const before = frame(loopSeconds-.00001)
  const after = frame(.00001)
  assert.equal(before.length,after.length)
  for(let i=0;i<after.length;i++) assert.ok(Math.abs(before[i]-after[i])<.04)
})

test('fish swim forward at varied speeds on separate tracks', () => {
  for (const [width,height] of [[1440,854],[860,553],[475,553],[1920,980]]) {
    const swimmers = paths(width,height)
    const ranges = swimmers.map(()=>[Infinity,0])
    for (let tick=0;tick<loopSeconds*10;tick++) {
      const current = swimmers.map(pose=>pose(tick/10))
      for (const [i,fish] of current.entries()) {
        const next = swimmers[i]((tick+1)/10)
        const dx = next.x-fish.x, dy = next.y-fish.y
        const speed = Math.hypot(dx,dy)*10
        ranges[i][0] = Math.min(ranges[i][0],speed)
        ranges[i][1] = Math.max(ranges[i][1],speed)
        const forward = -Math.cos(fish.angle)*dx-Math.sin(fish.angle)*dy
        assert.ok(forward>0,'fish must face the direction of travel')
        for (const other of current.slice(i+1)) {
          assert.ok(Math.hypot(other.x-fish.x,other.y-fish.y) > .1*(fish.length+other.length))
        }
      }
    }
    assert.ok(ranges.every(([min,max])=>max>1.25*min))
    assert.equal(new Set(ranges.map(([,max])=>max)).size,3)
  }
})

test('all five automatic phases and both manual modes follow the intended local clock', () => {
  const counts = {}
  for (let hour=0;hour<24;hour++) {
    assert.equal(phaseAt('light',hour),'day')
    assert.equal(phaseAt('dark',hour),'night')
    const phase = phaseAt('auto',hour)
    counts[phase] = (counts[phase] ?? 0)+1
  }
  assert.deepEqual(counts,{dawn:3,night:9,day:6,noon:3,dusk:3})
})
test('bloom grows with text, images and sketches and never exceeds stage four', () => {
  const pen = {...text,type:'pen',points:[{x:0,y:0},{x:100,y:100}]}
  const img = {...text,type:'image',src:'data:image/png;base64,abcd'}
  assert.equal(getGrowth([]),0)
  assert.equal(getGrowth([text]),1)
  assert.equal(getGrowth([pen]),1)
  assert.equal(getGrowth([img]),1)
  assert.equal(getGrowth([text,img,pen]),2)
  assert.equal(getGrowth([img,img,img]),3)
  assert.equal(getGrowth([{...text,text:'A'.repeat(12000)}]),4)
  assert.equal(getGrowth(Array(300).fill(pen)),4)
  assert.equal(isBoardItem({...img,src:'file:///unwanted.png'}),false)
})
test('restore keeps every current idea and reassigns incoming IDs and names', () => {
  assert.ok(validGarden(g))
  const merged = restoreGarden(g,g)
  assert.equal(merged.ideas.length,2)
  assert.equal(merged.ideas[0],idea)
  assert.notEqual(merged.ideas[0].id,merged.ideas[1].id)
  assert.equal(merged.ideas[1].pond,merged.active)
  assert.equal(merged.ponds[1].name,'My Pond (2)')
  assert.ok(validGarden(merged))
  assert.throws(() => restoreGarden(g,{...g,ideas:[{...idea,updated:1e18}]}))
  assert.throws(() => restoreGarden(g,{...g,ideas:[idea,idea]}))
})
test('invalid backups cannot add partial ponds or overwrite existing boards', () => {
  const original = structuredClone(g)
  for (const invalid of [
    {...g,version:2}, {...g,active:'missing'}, {...g,ponds:[...g.ponds,...g.ponds]},
    {...g,ideas:[idea,idea]}, {...g,ideas:[{...idea,id:'state'}]},
    {...g,ideas:[{...idea,pond:'missing'}]}, {...g,ideas:[{...idea,x:Infinity}]},
    {...g,ideas:[{...idea,items:[text,text]}]},
  ]) {
    assert.equal(validGarden(invalid),false)
    assert.throws(()=>restoreGarden(g,invalid),/Invalid pond backup/)
    assert.deepEqual(g,original)
  }
})

test('restored images must use embedded raster data', () => {
  const image = {id:'image',x:0,y:0,w:20,h:20,type:'image'}
  for (const src of ['https://example.com/photo.png','file:///photo.png',
    'data:image/svg+xml;base64,AAAA','data:image/webp;base64,']) {
    assert.equal(isBoardItem({...image,src}),false)
  }
  for (const type of ['png','jpeg','webp']) {
    assert.equal(isBoardItem({...image,src:'data:image/'+type+';base64,AA=='}),true)
  }
})

test('new flowers get unique positions up to a full view', () => {
  const placed = []
  for(let n=0;n<pageSize;n++) placed.push(nextPosition(placed))
  assert.equal(new Set(placed.map(p=>JSON.stringify(p))).size,pageSize)
  assert.deepEqual(nextPosition(placed),placed[0])
})
const bed = {width:1000, height:600, size:140, clear:()=>true}
test('a fast push transfers contact through a row and stops at the far bank', () => {
  const row = Array.from({length:6},(_,i)=>({x:.06 + i*.15,y:.43}))
  const moved = push(row,bed,0,{x:1,y:.43})
  assert.ok(moved[5].x>.97)
  for (let i=0;i<row.length;i++) {
    assert.ok(moved[i].x>row[i].x && moved[i].x<=1)
    assert.equal(moved[i].y,.43)
    if (i) assert.ok(moved[i].x-moved[i-1].x>.132)
  }
  assert.equal(row[0].x,.06,'Cancellation keeps the original positions')
})
test('glancing contact deflects a neighbor and a free glide stays clear of the bank', () => {
  const shore = {...bed, clear:p=>p.y<.68}
  const start = [{x:.1,y:.4},{x:.35,y:.48},{x:.79,y:.5}]
  const moved = push(start,shore,0,{x:.35,y:.4})
  assert.ok(moved[1].x>.35 && moved[1].y>.48)
  assert.deepEqual(moved[2],start[2])
  const glide = advance(nudge(atRest(start),shore,0,{x:.35,y:.4},.15),shore,0,.2).points
  assert.ok(glide[1].x>moved[1].x && glide[1].y<.68)
  assert.deepEqual(glide[0],moved[0])
  const bank = arrange(push(glide,shore,0,{x:.45,y:.84}),shore,0)
  assert.ok(bank.every(shore.clear))
})
test('momentum survives loss of contact and decays during a hold, turn and release', () => {
  const initial = atRest([{x:.1,y:.42},{x:.33,y:.42}])
  const pushed = nudge(initial,bed,0,{x:.28,y:.42},.045)
  const hold = advance(pushed,bed,0,.1)
  const retreat = nudge(hold,bed,0,{x:.18,y:.38},.1)
  const free = release(retreat,bed,0,{x:0,y:0})
  const later = advance(free,bed,-1,.1)
  assert.equal(hold.points[0].x,pushed.points[0].x)
  const early = hold.points[1].x-pushed.points[1].x
  const late = later.points[1].x-hold.points[1].x
  assert.ok(early>.01 && late>0 && late<early)
  assert.ok(!moving(advance(later,bed,-1,2)))
  assert.equal(initial.points[1].x,.33)
})
test('a gliding pad can push another and ends in the same place across frame rates', () => {
  const flick = release(atRest([{x:.3,y:.42},{x:.46,y:.42}]),bed,0,{x:1,y:0})
  const result = advance(flick,bed,-1,2)
  assert.ok(result.points[1].x>.47)
  assert.ok(result.points[1].x-result.points[0].x>.133)
  assert.equal(moving(result),false)
  for(const fps of [30,60,144]){
    let flow = flick
    for(let i=0;i<fps*2;i++) flow=advance(flow,bed,-1,1/fps)
    flow.points.forEach((p,i)=>assert.ok(Math.abs(p.x-result.points[i].x)*bed.width<1))
  }
})
test('a full page of formerly stacked flowers separates in a narrow pond', () => {
  const small = {width:383,height:380,size:68,clear:p=>p.x>.1 || p.y<.7}
  const points = arrange(Array.from({length:12},()=>({x:.5,y:.5})),small)
  for (const [i,p] of points.entries()) {
    assert.ok(small.clear(p))
    for (const q of points.slice(0,i)) assert.ok(Math.hypot((p.x-q.x)*383,(p.y-q.y)*380)>67)
  }
})
test('metadata updates skip unchanged board content, transaction rolls back on failure', () => {
  const db = openGarden(':memory:')
  try {
    assert.equal(db.load(),null)
    db.save(changes(null,g))
    assert.deepEqual(db.load(),g)
    const renamed = {...g,ideas:[{...idea,title:'Renamed'}]}
    const delta = changes(g,renamed)
    assert.equal(delta.boards.length,0)
    db.save(delta)
    assert.deepEqual(db.load(),renamed)
    assert.throws(()=>db.save({...delta,deleted:[idea.id],boards:[[idea.id,undefined]]}))
    assert.deepEqual(db.load(),renamed)
    const blank = {...g,ideas:[]}
    db.save(changes(renamed,blank))
    assert.deepEqual(db.load(),blank)
  } finally { db.close() }
})
