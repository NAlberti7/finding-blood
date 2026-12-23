import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const read = file => readFileSync(file,'utf8')
const source = ['./public/finding-dax.wasm', ...['portrait.png','InterTight.font','dax.pcm','blood.pcm','friends.pcm'].map(x=>'./game/assets/'+x)]
const packed = JSON.stringify({
  worker: read('browser/player.js'),
  assets: source.map(path => readFileSync(path).toString('base64'))
}).replaceAll('<','\\u003c')
const html = read('index.html')
  .replace('type="application/json">', () => 'type="application/json">'+packed)
  .replace('<script src="./browser/window.js" defer></script>', () => '<script>\n'+read('browser/window.js')+'\n</script>')
mkdirSync('dist',{recursive:true})
for (const path of ['dist/index.html','Finding Dax.html']) writeFileSync(path,html)
