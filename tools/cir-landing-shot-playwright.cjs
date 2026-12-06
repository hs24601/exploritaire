const assert=require('node:assert/strict');const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:1432,height:734}});const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
 const read=()=>page.evaluate(async()=>{const {captureCameraTelemetry}=await import('/src/village/ui/cameraTelemetry.ts');return captureCameraTelemetry(document.querySelector('.il-opening-screen'),{});});
 await page.goto('http://localhost:5178/idle.html?state=001&iso=0',{waitUntil:'domcontentloaded',timeout:60000});
 await page.evaluate(async()=>{const {captureCameraTelemetry}=await import('/src/village/ui/cameraTelemetry.ts');window.__landingSamples=[];const timer=setInterval(()=>{const s=captureCameraTelemetry(document.querySelector('.il-opening-screen'),{});const scene=s.cameras.find(c=>c.name==='cir-cinematic'),map=s.cameras.find(c=>c.name==='village-map');if(scene?.cinematic.active&&scene.cinematic.elapsedSeconds>=11.5)window.__landingSamples.push({time:scene.cinematic.elapsedSeconds,progress:scene.landingShot.progress,zoom:map?.zoom});if(scene?.landingShot.progress===1&&!scene.cinematic.active)clearInterval(timer)},25);});
 await page.getByRole('button',{name:'Play Cir',exact:true}).press('Enter');
 await page.waitForFunction(()=>document.querySelector('.il-journey-world')?.dataset.castStage==='meteor',null,{timeout:25000});
 await page.waitForFunction(()=>window.__idle.state.awakening.tile===28&&document.querySelector('[data-camera-view=ground]'),null,{timeout:25000});
 let data=await read();let map=data.cameras.find(c=>c.name==='village-map'),scene=data.cameras.find(c=>c.name==='cir-cinematic');
 assert(Math.abs(map.zoom-1.491825)<.000002);assert(Math.abs(map.worldFocus.x+1.080618)<.000002);assert(Math.abs(map.worldFocus.y+.733499)<.000002);
 assert(Math.abs(map.pan.x+236.075855)<.002);assert(Math.abs(map.pan.y+116.070629)<.002);assert.deepEqual(scene.quaternion,[0,0,0,1]);
 const samples=await page.evaluate(()=>window.__landingSamples);assert(samples.some(s=>s.time<12&&s.zoom===1));assert(samples.filter(s=>s.progress>0&&s.progress<1).length>=3);assert(samples.filter(s=>s.time<12).every(s=>s.progress===0));
 await page.screenshot({path:'artifacts/cir-authored-landing-1432-734.png'});console.log('PASS captured pan/zoom, world focus, perspective and final 1500ms interpolation',samples.filter(s=>s.progress>0).map(s=>({time:s.time,progress:s.progress,zoom:s.zoom})).filter((_,i)=>i%5===0));
 await page.waitForTimeout(400);data=await read();assert(Math.abs(data.cameras.find(c=>c.name==='village-map').zoom-1.491825)<.000002);
 await page.mouse.move(1100,400);await page.mouse.wheel(0,-80);await page.waitForTimeout(200);data=await read();assert(data.cameras.find(c=>c.name==='village-map').zoom>1.491825);console.log('PASS framing holds and manual zoom resumes');
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height]of [[1912,914],[884,797],[797,884],[412,915]]){await page.setViewportSize({width,height});await page.goto('http://localhost:5178/idle.html?state=001&iso=0',{waitUntil:'domcontentloaded',timeout:60000});await page.getByRole('button',{name:'Play Cir',exact:true}).press('Enter');await page.waitForFunction(()=>window.__idle.state.awakening.tile===28&&document.querySelector('[data-camera-view=ground]'));data=await read();map=data.cameras.find(c=>c.name==='village-map');assert(Math.abs(map.worldFocus.x+1.080618)<.000002);assert(Math.abs(map.worldFocus.y+.733499)<.000002);assert(Math.abs(map.zoom-1.491825)<.000002);console.log('PASS responsive authored focus',width,height);}
 assert.deepEqual(errors,[]);
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
