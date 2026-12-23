import {chromium} from "playwright"
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]})
try{
const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})
await p.route("https://telegram.org/**",r=>r.fulfill({status:200,body:""}))
p.setDefaultTimeout(5000)
for(const index of [0,9,12]){
await p.goto('http://127.0.0.1:5187/#/play/'+index)
await p.waitForTimeout(1000)
const [k,w]=await p.evaluate(async i=>{
const {levels}=await import("/src/config.ts"),{group,start}=await import("/src/engine.ts")
const l=levels[i],g=start(l)
const groups=l.target.map((v,j)=>group(l,g,j)).sort((a,b)=>b.length-a.length)
return [groups[0][0],l.w]
},index)
const r=await p.locator("canvas").locator("..").boundingBox(),s=Math.min(r.width-Math.round(r.width*.095),r.height-16)/w
await p.touchscreen.tap(r.x+r.width/2+(k%w+.5-w/2)*s,r.y+r.height/2+(Math.floor(k/w)+.5-w/2)*s)
await p.waitForTimeout(350)
await p.getByLabel("Буфер 1",{exact:true}).tap()
await p.waitForTimeout(330)
await p.screenshot({path:'flight'+index+'.local.png',scale:'css'})
await p.waitForTimeout(3100)
await p.screenshot({path:'crystals'+index+'.local.png',scale:'css'})
await p.getByLabel("Настройки").click()
await p.getByText("Продолжить").click()
const c=await p.context().newCDPSession(p)
const touch=(type,x)=>c.send("Input.dispatchTouchEvent",{type,touchPoints:x?[{x:195-x,y:380,id:1},{x:195+x,y:380,id:2}]:[]})
await touch("touchStart",60)
for(let d=65;d<=100;d+=5)await touch("touchMove",d)
await touch("touchEnd",0)
await p.waitForTimeout(200)
console.log(await p.locator("body").innerText())
await p.screenshot({path:'zoom'+index+'.local.png',scale:'css'})
}
}finally{await browser.close()}
