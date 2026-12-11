const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto((process.argv[2]||'http://127.0.0.1:5178')+'/idle.html?combatv2&seed=17&quality=low',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Start Combat',exact:true}).waitFor({state:'visible',timeout:120000});
 const state=()=>page.evaluate(()=>window.__castle1111.handBoard),start=async()=>{await page.getByRole('button',{name:'Start Combat',exact:true}).click();await page.waitForFunction(()=>window.__castle1111.handBoard.launch==='active');};
 const bank=async kin=>{for(let i=0;i<3;i++){const s=await state(),slot=s.grids[kin].findIndex(r=>Math.abs(r-s.foundation)===1||Math.abs(r-s.foundation)===12);assert.ok(slot>=0);await page.locator('[data-source='+kin+'][data-slot="'+slot+'"]').click();}await page.locator('[data-bank='+kin+']').click();assert.equal((await state()).selectedAbility,null);};
 const attack=page.locator('.cv2-picker [data-ability=attack]');
 const beginDrag=async()=>{const source=await attack.boundingBox();await page.mouse.move(source.x+source.width/2,source.y+source.height/2);await page.mouse.down();await page.mouse.move(source.x+source.width/2+10,source.y+source.height/2-12,{steps:3});await page.locator('.cv2-world-target[data-target=enemy]').waitFor({state:'visible'});};
 const dropOnEnemy=async kin=>{await beginDrag();const target=await page.locator('.cv2-world-target[data-target=enemy]').boundingBox();await page.mouse.move(target.x+target.width/2,target.y+target.height/2,{steps:12});assert.equal(await page.locator('.cv2-world-target.cv2-drop-over').count(),1);await page.mouse.up();await page.waitForFunction(()=>!window.__castle1111.handBoard.action);const s=await state();assert.equal(s.ap[kin],0);assert.equal(s.battle.khadroot.hp,57);assert.equal(s.lastImpact.kin,kin);assert.equal(s.lastImpact.damage,3);};
 await start();await bank('hero');assert.ok((await attack.textContent()).startsWith('Bite'));
 // A direct drag arms targets, but a rejected drop must restore the card and keep AP.
 await beginDrag();await page.mouse.move(12,300,{steps:10});await page.mouse.up();let s=await state();assert.equal(s.ap.hero,3);assert.equal(s.battle.khadroot.hp,60);assert.equal(s.action,null);assert.equal(await page.locator('.cv2-flight').count(),0);await page.keyboard.press('Escape');assert.equal((await state()).selectedAbility,null);
 await dropOnEnemy('hero');
 await page.getByRole('button',{name:'New fight',exact:true}).click();await start();await bank('mochi');assert.ok((await attack.textContent()).startsWith('Scratch'));assert.equal(await page.locator('[data-ability^=haste]').count(),0);await dropOnEnemy('mochi');
 assert.deepEqual(errors,[]);console.log('Bite and Scratch: direct drag without prior click arms the enemy target, lands once, spends the correct member AP, and rejects off-target drops safely.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
