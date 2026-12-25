import {readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('src/workbench.html','utf8')
const shell=readFileSync('src/client.js','utf8')
if(/data:image\/\w+;base64,/i.test(html))throw Error('发布版不应内嵌照片')
writeFileSync('lib/client.js',shell.replace('__WORKBENCH_HTML__',()=>JSON.stringify(html.replace("example.src='site.jpg'", "example.src='data:image/jpeg;base64,"+readFileSync('src/site.jpg').toString('base64')+"'"))))
