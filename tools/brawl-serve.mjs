// Optional local preview of the packaged game only. Ctrl+C stops the server.
import { createServer } from 'node:http'
import { readFileSync, statSync } from 'node:fs'

const file = new URL('../output/UP主大乱斗.html',import.meta.url)
let built = statSync(file).mtimeMs
let game = readFileSync(file)
const routes = new Set(['/','/up-brawl','/up-brawl/','/up-brawl/index.html'])
const port = Number(process.argv[2] || 4194)
const server = createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method) || !routes.has(req.url.split('?')[0])){
    res.writeHead(404).end()
    return
  }
  // Keep the same preview URL usable after the next local build.
  try {
    const stamp = statSync(file).mtimeMs
    if(stamp!==built) {
      const update = readFileSync(file)
      if(update.subarray(-64).toString().includes('</html>')){
        game=update
        built=stamp
      }
    }
  } catch { /* Use the last complete build during an in-progress replacement. */ }
  res.writeHead(200,{
    'content-type':'text/html; charset=utf-8',
    'content-length':game.length,
    'cache-control':'no-store',
    'x-content-type-options':'nosniff',
  })
  res.end(req.method==='HEAD'?undefined:game)
})
server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/up-brawl/index.html?v=18'))
