// Compile a single-channel coverage map for the animated water plane.
// The original print is the background. Its colors never change in this step.
const sharp = require('sharp')

async function build() {
  const {data,info:{width,height}} = await sharp('public/pond.png')
    .removeAlpha().raw().toBuffer({resolveWithObject:true})
  const pixels = width*height
  const water = Buffer.alloc(pixels,255)
  for (let p=0; p<pixels; p++) {
    const x=p%width, y=Math.floor(p/width)
    // Only the canopy and shoreline can occlude the water. Keep the shadows
    // in the middle of the pond on the background plane.
    if (!(x<731 && y>229 || x>1324 && y>710 || x>684 && y<364)) continue
    const r=data[p*3], g=data[p*3+1], b=data[p*3+2]
    if (b-r<24 || g-b>12) water[p]=0
  }

  // Remove disconnected specks and close small holes left by the wood grain.
  const visited = Buffer.alloc(pixels)
  const queue = new Int32Array(pixels)
  for (let p=0;p<pixels;p++) {
    if (visited[p]) continue
    const value = water[p]
    let n=1
    queue[0]=p
    visited[p]=1
    for (let i=0;i<n;i++) {
      const at=queue[i]
      for (const next of [at-1,at+1,at-width,at+width]) {
        if (visited[next] || water[next]!==value || Math.abs(next%width-at%width)>1) continue
        visited[next]=1
        queue[n++]=next
      }
    }
    if (n<(value ? 95 : 980)) for (let i=0;i<n;i++) water[queue[i]]=255-value
  }
  const alpha = await sharp(water,{raw:{width,height,channels:1}})
    .blur(.75).greyscale().raw().toBuffer()
  const rgba = Buffer.alloc(pixels*4,255)
  for (let p=0;p<pixels;p++) rgba[4*p+3]=alpha[p]
  await sharp(rgba,{raw:{width,height,channels:4}}).png({compressionLevel:9}).toFile('src/open-water.png')
}
build()
