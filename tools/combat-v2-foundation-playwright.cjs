const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.argv[2]||'http://127.0.0.1:5178')+'/idle.html?combatv2&seed=17&quality=low',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Start Combat',exact:true}).waitFor({state:'visible',timeout:120000});
 const state=()=>page.evaluate(()=>window.__castle1111.handBoard);
 const check=async()=>{await page.waitForTimeout(80);const boxes=await page.evaluate(()=>{const grids=[...document.querySelectorAll('.cv2-dock .cv2-grid')].filter(g=>g.getBoundingClientRect().width);const rect=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};return {grids:grids.map(rect),panels:grids.map(g=>rect(g.closest('.cv2-member')??g)),f:rect(document.querySelector('[data-foundation=field]')),picker:rect(document.querySelector('.cv2-picker'))};});
  const center=(Math.min(...boxes.grids.map(g=>g.left))+Math.max(...boxes.grids.map(g=>g.right)))/2;assert.ok(Math.abs(boxes.f.left+boxes.f.width/2-center)<1,'Foundation must center over actual grid bounds');assert.ok(Math.abs(Math.min(...boxes.panels.map(p=>p.top))-boxes.f.bottom-8)<1,'Foundation belongs just above headers');const v=page.viewportSize();assert.ok(boxes.f.left>=0&&boxes.f.right<=v.width&&boxes.f.top>=0&&boxes.f.bottom<=v.height);
  if(boxes.picker.width&&boxes.picker.height)assert.ok(boxes.picker.bottom<=boxes.f.top||boxes.picker.right<=boxes.f.left||boxes.picker.left>=boxes.f.right,'Ability hand must leave foundation clear');
 };
 await check();
 // A future third grid, a different size, and an offset dock must all recenter correctly.
 await page.evaluate(()=>{const dock=document.querySelector('.cv2-dock'),extra=dock.firstElementChild.cloneNode(true);extra.dataset.extraGrid='true';extra.style.setProperty('--cv-w','52px');dock.append(extra);dock.style.left='58%';});await check();
 await page.evaluate(()=>{document.querySelector('[data-extra-grid]').remove();document.querySelector('.cv2-dock').style.left='';});
 for(const viewport of [{width:1280,height:800},{width:412,height:915},{width:884,height:1000},{width:915,height:412}]){await page.setViewportSize(viewport);await check();}
 await page.setViewportSize({width:1280,height:800});await page.getByRole('button',{name:'Start Combat',exact:true}).click();await page.waitForFunction(()=>window.__castle1111.handBoard.launch==='active');
 for(let i=0;i<3;i++){const s=await state(),slot=s.grids.hero.findIndex(r=>Math.abs(r-s.foundation)===1||Math.abs(r-s.foundation)===12);await page.locator('[data-source=hero][data-slot="'+slot+'"]').click();}await check();
 let s=await state(),slot=s.grids.mochi.findIndex(r=>Math.abs(r-s.foundation)===1||Math.abs(r-s.foundation)===12);await page.locator('[data-source=mochi][data-slot="'+slot+'"]').click();assert.equal((await state()).actor,'hero');await check();
 await page.locator('[data-ability=attack]').click();await page.evaluate(()=>{document.querySelector('.cv2-enemy').click();document.querySelector('[aria-label="Skip attack animation"]').click();});await page.waitForFunction(()=>!window.__castle1111.handBoard.action);await check();await page.screenshot({path:'artifacts/combat-v2/foundation-centered.png'});
 await page.getByRole('button',{name:'End turn',exact:true}).click();await page.waitForFunction(()=>window.__castle1111.handBoard.phase==='enemy');await check();assert.deepEqual(errors,[]);
 console.log('Foundation centers above all grid bounds, recenters for added/resized/repositioned grids, stays clear of the tactical hand, and fits four viewports.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
