const sharp = require('sharp')
const fs = require('node:fs')
async function build() {
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  const pngs = []
  let offset = header.length
  for (const size of sizes) {
    const data = await sharp('public/seal.svg', {density: 400}).resize(size).png().toBuffer()
    const row = 6 + pngs.length * 16
    header[row] = header[row + 1] = size % 256
    header.writeUInt16LE(1, row + 4)
    header.writeUInt16LE(32, row + 6)
    header.writeUInt32LE(data.length, row + 8)
    header.writeUInt32LE(offset, row + 12)
    offset += data.length
    pngs.push(data)
  }
  fs.writeFileSync('desktop/icon.ico', Buffer.concat([header, ...pngs]))
}
build()
