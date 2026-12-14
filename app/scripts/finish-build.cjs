// Verify what will ship before replacing a working portable copy.
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const { listPackage } = require('@electron/asar')
const { build } = require('../package.json')

const base = 'release/win-unpacked/'
const root = path.resolve(__dirname, '../..')
const executables = [build.portable.artifactName, build.nsis.artifactName]
const expected = new Set([
  'package.json', 'desktop', 'desktop/main.cjs', 'desktop/preload.cjs', 'desktop/storage.cjs',
  'desktop/icon.ico', 'dist', 'dist/assets', 'dist/index.html', 'dist/pond.png', 'dist/seal.svg',
])
for (const file of fs.readdirSync('dist/assets')) {
  assert.match(file,/^[\w.-]+\.(?:woff2|js|css|png)$/, 'Review unexpected renderer asset: '+file)
  expected.add('dist/assets/'+file)
}
const actual = listPackage(base+'resources/app.asar').map(file => file.split(/[\\/]/).filter(Boolean).join('/'))
assert.deepEqual(new Set(actual), expected, 'Unexpected or missing files in packaged app')
for (const name of ['LICENSE.electron.txt','LICENSES.chromium.html']) {
  assert.ok(fs.statSync(base+name).size > 0, 'Missing license text: '+name)
}
for (const name of ['LICENSE','THIRD_PARTY_NOTICES.txt']) {
  const original = fs.readFileSync(path.join(root,name))
  assert.ok(original.length && original.equals(fs.readFileSync(base+name)), 'Incorrect packaged text: '+name)
}

async function checksum(file) {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream('release/'+file)) hash.update(chunk)
  return hash.digest('hex')+'  '+file
}
async function finish() {
  const hashes = await Promise.all(executables.map(checksum))
  // Stage each file before replacing a working copy. Keep the build inputs
  // available for a retry when Windows locks either executable.
  try {
    for (const file of executables) {
      const staged = 'release/'+file+'.tmp'
      fs.copyFileSync('release/'+file,staged)
      fs.renameSync(staged,path.join(root,file))
    }
  } catch (error) {
    if (['EPERM','EBUSY','EACCES'].includes(error.code)) {
      console.error('Close Thoughts in Bloom and its installer, then run "npm run postdist" from app/ to retry.')
    }
    throw error
  }
  fs.writeFileSync('release/Download Checksums.txt',hashes.join('\n')+'\n')
  console.log('Verified app contents and licenses. Built ../'+executables.join(' and ../')+'.')
}
finish().catch(error=>{ console.error(error); process.exitCode=1 })
