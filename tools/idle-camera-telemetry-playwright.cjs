const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.__cameraCopy=text}}}));
 const open=async()=>{await page.getByRole('button',{name:'Settings',exact:true}).click();};
 const copy=async()=>{await page.getByRole('button',{name:'Copy camera telemetry',exact:true}).click();return JSON.parse(await page.evaluate(()=>window.__cameraCopy));};
 await page.goto('http://localhost:5178/idle.html?state=002&iso=0',{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForSelector('.il-journey-table');await open();
 await page.getByLabel('Show camera telemetry').check();await page.waitForFunction(()=>document.querySelector('textarea[aria-label="Camera telemetry JSON"]')?.value.includes('cir-cinematic'));
 let data=await copy();assert.equal(data.schema,'exploritaire.camera-capture.v1');assert.equal(data.context.checkpoint,'002');assert.equal(data.cameras.length,2);
 const scene=data.cameras.find(c=>c.name==='cir-cinematic');assert.equal(scene.view,'ground');assert.equal(scene.fovDegrees,50);
 let map=data.cameras.find(c=>c.name==='village-map');assert.equal(map.view,'top-down');assert.equal(map.manual,false);
 await page.keyboard.press('Escape');assert.equal(await page.getByLabel('Settings menu').count(),0);
 const area=await page.locator('.vg-map-viewport').boundingBox();await page.mouse.move(area.x+area.width*.6,area.y+area.height*.6);await page.mouse.wheel(0,-130);await page.waitForTimeout(300);
 await open();data=await copy();map=data.cameras.find(c=>c.name==='village-map');assert.equal(map.manual,true);assert(map.zoom>1);assert(map.pan.x!==0||map.pan.y!==0);
 console.log('PASS cog, live telemetry, copy, map zoom/pan and Escape');
 await page.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:undefined});document.execCommand=command=>{if(command==='copy'){window.__cameraCopy=document.activeElement.value;return true;}return false;};});
 data=await copy();assert.equal(data.context.checkpoint,'002');console.log('PASS HTTP clipboard fallback');
 for(const [width,height]of [[1912,914],[884,797],[797,884],[412,915]]){
  await page.setViewportSize({width,height});await page.waitForTimeout(250);
  const panel=await page.getByLabel('Settings menu').boundingBox();assert(panel.x>=0&&panel.y>=0&&panel.x+panel.width<=width+1&&panel.y+panel.height<=height+1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollHeight>innerHeight),false);
  await page.screenshot({path:`artifacts/camera-settings-${width}-${height}.png`});
 }
 console.log('PASS desktop and Fold settings layout');
 await page.goto('http://localhost:5178/idle.html?state=002&iso=1',{waitUntil:'domcontentloaded',timeout:60000});await page.waitForSelector('.vg-iso');await open();data=await copy();map=data.cameras.find(c=>c.name==='village-map');assert.equal(map.view,'isometric');assert(Number.isFinite(map.center.x)&&map.zoom>0);assert.equal(map.headingDegrees,45);
 assert.deepEqual(errors,[]);console.log('PASS isometric camera telemetry, no browser errors');
}finally{await browser.close()}})().catch(error=>{console.error(error);process.exit(1)});
