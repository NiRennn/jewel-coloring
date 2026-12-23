import {chromium} from "playwright"
const b=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
try{
const p=await b.newPage({viewport:{width:375,height:760},isMobile:true,hasTouch:true,deviceScaleFactor:2})
await p.route("https://telegram.org/**",r=>r.fulfill({status:200,body:""}))
const url="http://127.0.0.1:5187/"
for(let index of [0,9,12]){
await p.goto(url+"#/play/"+index)
await p.waitForTimeout(850)
await p.screenshot({path:"layout"+index+".local.png",scale:"css"})
}
await p.evaluate(async()=>{
const {levels}=await import("/src/config.ts"),{fresh}=await import("/src/storage.ts")
const l=levels[0],cells=l.target.slice()
for(const color of [2,2,2,2,2,2,2,2,2,2,1,1]){
cells[cells.indexOf(color)]=0
cells.push(color)
}
localStorage.setItem("pixel:studio",JSON.stringify({...fresh(),games:{0:{cells,moves:2}}}))
})
await p.reload()
await p.goto(url+"#/play/0")
await p.waitForTimeout(900)
await p.screenshot({path:'berry.local.png',scale:'css'})
}finally{await b.close()}
