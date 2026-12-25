import assert from 'node:assert/strict'
import {detect,apply} from './lib/index.js'
let output={summary:'示例',boxes:[[1,1,5,6,'帽','green']]}
const payload={image:'data:image/jpeg;base64,/9j/2Q==',task:'安全帽'}
const deps={agentDefaultModel:{currentSelection:()=>({provider:'test',model:'vision'})},attachments:{saveImage:async x=>x},llm:{prepareCall:async route=>({async *stream(o){
assert.equal(route.model,'vision')
assert.equal(o.messages[0].content[1].attachment.mediaType,'image/jpeg')
assert.match(o.system,/防护帽壳/)
yield {type:'text-delta',text:JSON.stringify(output)}
}})}}
const ctx={get:k=>deps[k]}
assert.deepEqual((await detect(ctx,payload)).boxes,output.boxes)
output.boxes[0][3]=1001
await assert.rejects(detect(ctx,payload),/坐标/)
await assert.rejects(detect(ctx,{}),/图片/)
await assert.rejects(detect({get:()=>null},payload),/登录/)
let handler
apply({...ctx,effect:f=>f(),webServer:{register:r=>{assert.equal(r.auth,'required');handler=r.handler}}})
await handler({},{writeHead:n=>assert.equal(n,403),end(){}})
let plugin
globalThis.window={__ModuleLoader__:{load:m=>plugin=m.factory(()=>({createElement:(tag,props)=>props}))}}
await import('./lib/client.js')
const slots={}
plugin.apply({slots:{inject:(n,f)=>f(),register:(meta,comp)=>slots[meta.name]=comp}})
const html=slots.main().srcDoc
assert.ok(slots['sidebar.panellist'])
assert.ok(html.includes('image-recognition/detect')&&!html.includes('modeSelect'))
new Function(html.split('<script>')[1].split('</script>')[0])
console.log('PASS native host, model, image, bounds, auth, slots, page')

const photos=[...html.matchAll(/data:image\/jpeg;base64,([A-Za-z0-9+/=]+)/g)]
assert.equal(photos.length,1)
assert.deepEqual(Buffer.from(photos[0][1],'base64'),(await import('node:fs')).readFileSync(new URL('./src/site.jpg',import.meta.url)))
assert.ok(html.includes('配电箱巡检 · 现场示例'))
console.log('PASS one photo only')
