const {chromium}=require('playwright');const assert=require('node:assert/strict');
const STORE='exploritaire.combat-v2.timed.v2';
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const staged=sessionStorage.getItem('v2-controls-fixture');if(staged){localStorage.setItem('exploritaire.combat-v2.timed.v2',staged);sessionStorage.removeItem('v2-controls-fixture');}});
 const base=process.argv[2]||'http://127.0.0.1:5178';const state=()=>page.evaluate(()=>window.__castle1111.handBoard);
 const ready=async()=>{await page.locator('.combat-v2').waitFor({state:'visible',timeout:120000});const start=page.getByRole('button',{name:'Start Combat',exact:true});if(await start.count())await start.click();await page.waitForFunction(()=>window.__castle1111.handBoard.launch==='active');await page.waitForTimeout(120);};
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 await page.goto(base+'/idle.html?combatv2&seed=17',{waitUntil:'domcontentloaded'});await ready();
 let before=await state();await page.mouse.move(180,280);await page.mouse.down();await page.mouse.move(250,310,{steps:8});await page.mouse.up();await page.waitForTimeout(100);
 let s=await state();assert.equal(s.camera.manual,true);assert.ok(distance(s.camera.position,before.camera.position)>.1,'Orbit must survive automatic framing');
 before=s;await page.mouse.move(180,280);await page.mouse.down({button:'right'});await page.mouse.move(220,300,{steps:6});await page.mouse.up({button:'right'});await page.waitForTimeout(100);s=await state();assert.ok(distance(s.camera.target,before.camera.target)>.1,'Right drag pans');
 before=s;await page.mouse.wheel(0,-200);await page.waitForTimeout(100);s=await state();assert.ok(s.camera.distance<before.camera.distance,'Wheel zooms');
 await page.getByRole('button',{name:/Reset combat camera/}).click();await page.waitForTimeout(100);assert.equal((await state()).camera.manual,false);
 // The canvas loading guard must not swallow the combat shortcut.
 await page.locator('canvas').first().focus();await page.keyboard.press('Space');assert.equal((await state()).phase,'tactical');assert.equal(await page.locator('[data-foundation=field]').textContent(),'✧');await page.locator('.cv2-picker').waitFor({state:'visible'});
 await page.keyboard.press('Space');assert.equal((await state()).phase,'play');assert.notEqual(await page.locator('[data-foundation=field]').textContent(),'✧');assert.ok(await page.locator('[data-source]').evaluateAll(cards=>cards.every(c=>c.textContent!=='✧')));
 // Restore a tactical save, then leave it from the canvas with Space.
 let saved=await state();saved.phase='tactical';saved.ap.hero=3;delete saved.field;
 await page.evaluate(({key,saved})=>sessionStorage.setItem('v2-controls-fixture',JSON.stringify(saved)),{key:STORE,saved});await page.goto(base+'/idle.html?combatv2',{waitUntil:'domcontentloaded'});await ready();assert.equal((await state()).phase,'tactical');await page.locator('canvas').first().focus();await page.keyboard.press('Space');assert.equal((await state()).phase,'play');
 // A finished save must not reload as an indefinitely concealed enemy turn.
 saved=await state();saved.phase='enemy';saved.battle.result='lost';saved.battle.kin.hero.hp=0;saved.battle.kin.mochi.hp=0;saved.action=null;delete saved.field;
 await page.evaluate(({key,saved})=>sessionStorage.setItem('v2-controls-fixture',JSON.stringify(saved)),{key:STORE,saved});await page.goto(base+'/idle.html?combatv2',{waitUntil:'domcontentloaded'});await ready();assert.equal((await state()).phase,'play');assert.notEqual(await page.locator('[data-foundation=field]').textContent(),'✧');await page.locator('.cv2-result').waitFor({state:'visible'});await page.locator('canvas').first().focus();await page.keyboard.press('Space');assert.equal((await state()).battle.result,null);await ready();
 // Preparation locks cards but shows ranks, then restores a manual camera after impact.
 for(let i=0;i<3;i++){s=await state();const slot=s.grids.hero.findIndex(r=>Math.abs(r-s.foundation)===1||Math.abs(r-s.foundation)===12);assert.ok(slot>=0);await page.locator('[data-source=hero][data-slot="'+slot+'"]').click();}
 await page.mouse.move(180,280);await page.mouse.down();await page.mouse.move(190,285,{steps:4});await page.mouse.up();await page.waitForTimeout(80);const manual=(await state()).camera.position;
 await page.locator('[data-bank=hero]').click();await page.locator('[data-ability=attack]').click();await page.locator('.cv2-world-target[data-target=enemy]').click();
 assert.notEqual(await page.locator('[data-foundation=field]').textContent(),'✧');assert.equal(await page.locator('[data-source=hero]').first().isDisabled(),true);
 await page.waitForFunction(()=>!window.__castle1111.handBoard.action);await page.waitForTimeout(120);s=await state();assert.equal(s.camera.manual,true);assert.ok(distance(s.camera.position,manual)<.02,'Cinematic must return to manual view');assert.equal(s.battle.khadroot.hp,57);
 assert.deepEqual(errors,[]);console.log('V2 controls: orbit/pan/zoom/reset, canvas-focused Space, tactical/defeat save recovery, readable preparation, and manual-camera return passed.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
