// Render the app's lotus on a miniature landscape for the Windows installer.
const { mkdirSync, readFileSync, writeFileSync } = require('node:fs')
const { buildSync } = require('esbuild')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const sharp = require('sharp')

const out = 'release/artwork'
mkdirSync(out, { recursive: true })
buildSync({ entryPoints: ['src/Lotus.tsx'], platform: 'node', format: 'cjs', jsx: 'automatic',
  outfile: out + '/lotus.cjs' })
const Lotus = require('../release/artwork/lotus.cjs').default
const lotus = renderToStaticMarkup(createElement(Lotus, { color: '#f38ba1', stage: 4, hero: true }))
const seal = readFileSync('public/seal.svg','utf8')

// NSIS uses bottom-up, 24-bit Windows bitmaps with four-byte row alignment.
async function bitmap(name, width, height, drawing) {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'">'+drawing+'</svg>'
  const pixels = await sharp(Buffer.from(svg), {density:288}).resize(width,height)
    .flatten({background:'#fff'}).raw().toBuffer()
  const stride = Math.ceil(width*3/4)*4
  const bmp = Buffer.alloc(54+height*stride)
  bmp.write('BM')
  bmp.writeUInt32LE(bmp.length,2)
  bmp.writeUInt32LE(54,10)
  bmp.writeUInt32LE(40,14)
  bmp.writeUInt32LE(width,18)
  bmp.writeUInt32LE(height,22)
  bmp.writeUInt16LE(1,26)
  bmp.writeUInt16LE(24,28)
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const i = (y*width+x)*3
    const j = 54+(height-y-1)*stride+x*3
    bmp[j]=pixels[i+2]
    bmp[j+1]=pixels[i+1]
    bmp[j+2]=pixels[i]
  }
  writeFileSync(out+'/'+name+'.bmp',bmp)
}

const glints = Array.from({length:42},(_,i)=>{
  const x = 102 + Math.sin(i*2.41)*(8+i*.7)
  const length = 3 + 13*(1+Math.cos(i*1.8))
  return `<path d="M${x-length/2} ${109+2.4*i}h${length}" opacity="${.86-i*.019}"/>`
}).join('')

const sidebar = `
<defs>
  <linearGradient id="sky" x2="0" y2="1">
    <stop stop-color="#7da9a6"/><stop offset=".75" stop-color="#f9dfb7"/>
  </linearGradient>
  <linearGradient id="pond" x2="0" y2="1">
    <stop stop-color="#659692"/><stop offset=".32" stop-color="#175959"/><stop offset="1" stop-color="#04292f"/>
  </linearGradient>
</defs>
<rect width="164" height="115" fill="url(#sky)"/>
<circle cx="103" cy="69" r="25" fill="#e35e41"/>
<path d="M0 62Q31 78 54 62L82 87L109 89L150 62L164 58V110H0" fill="#789b92"/>
<path d="M0 64L34 82L56 85L87 96L119 89L164 72V112H0" fill="#326969"/>
<path d="M0 83Q46 89 69 103L124 99L164 83V108H0" fill="#16494c"/>
<path d="M-5 49H63M32 52H91M113 68H160M145 64H173" fill="none" stroke="#ffe7be" stroke-width="2" opacity=".8"/>
<rect y="106" width="164" height="208" fill="url(#pond)"/>
<g fill="none" stroke="#ffe1ae">${glints}</g>
<g fill="none" stroke="#a1d0b6" opacity=".5" stroke-width=".8">
  <path d="M0 112L60 114M-6 122L41 120M132 118L164 118M70 136H0M118 148H164M-4 160H36"/>
  <path d="M-10 227C20 205 58 230 124 214S203 216 165 215M18 241C69 266 118 219 181 248M45 250Q83 258 121 244"/>
</g>
${lotus.replace('<svg ', '<svg x="6" y="122" width="152" height="118" ')}
${seal.replace('<svg ', '<svg x="130" y="274" width="23" height="23" ')}`

Promise.all([
  bitmap('sidebar',164,314,sidebar),
  bitmap('header',150,57,seal.replace('<svg ', '<svg x="97" y="9" width="39" height="39" ')),
]).catch(error=>{console.error(error);process.exitCode=1})
