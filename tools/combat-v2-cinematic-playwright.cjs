const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{const browser=await chromium.launch({channel:'msedge',headless:true});try{
 const base=process.argv[2]||'http://127.0.0.1:5178';
 for(const reduced of [false,true]){
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:reduced?'reduce':'no-preference'}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/idle.html?combatv2&seed=17&quality=low',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Start Combat',exact:true}).waitFor({state:'visible',timeout:120000});await page.getByRole('button',{name:'Start Combat',exact:true}).click();await page.waitForFunction(()=>window.__castle1111.handBoard.launch==='active');
  for(let i=0;i<3;i++){const s=await page.evaluate(()=>window.__castle1111.handBoard),slot=s.grids.hero.findIndex(r=>Math.abs(r-s.foundation)===1||Math.abs(r-s.foundation)===12);await page.locator('[data-source=hero][data-slot="'+slot+'"]').click();}
  await page.locator('[data-bank=hero]').click();await page.locator('[data-ability=attack]').click();
  await page.evaluate(()=>{window.__cv2CueFrames=[];window.__cv2CueDone=false;let started=false;const tick=()=>{const s=window.__castle1111.handBoard;if(s.action){started=true;window.__cv2CueFrames.push({phase:s.phase,age:s.action.age,hp:s.battle.khadroot.hp,scale:s.cinematic.scale,fov:s.camera.fov,position:s.camera.position});}else if(started){window.__cv2CueDone=true;return;}requestAnimationFrame(tick);};requestAnimationFrame(tick);});
  const before=await page.evaluate(()=>window.__castle1111.handBoard.camera);await page.locator('.cv2-world-target[data-target=enemy]').click();
  if(!reduced){await page.waitForFunction(()=>window.__castle1111.handBoard.phase==='emphasis',{},{timeout:5000});fs.mkdirSync('artifacts/combat-v2',{recursive:true});await page.screenshot({path:path.resolve('artifacts/combat-v2/pre-impact.png')});}
  await page.waitForFunction(()=>window.__cv2CueDone,{},{timeout:15000});
  const samples=await page.evaluate(()=>window.__cv2CueFrames),after=await page.evaluate(()=>window.__castle1111.handBoard);assert.equal(after.battle.khadroot.hp,57);assert.ok(samples.some(s=>s.phase==='emphasis'&&s.scale===.005&&s.hp===60),'Capture a near-frozen frame before damage');
  const releases=samples.filter(s=>s.phase==='release');assert.ok(releases.every(s=>s.hp===60&&s.scale===1),'Time must release before HP changes');
  if(reduced)assert.ok(samples.every(s=>Math.abs(s.fov-before.fov)<.01),'Reduced motion keeps the camera steady');else{assert.ok(Math.min(...samples.map(s=>s.fov))<=38,'Camera pushes into a close lens');assert.ok(samples.some(s=>Math.hypot(...s.position.map((v,i)=>v-before.position[i]))>1),'Camera moves to a dramatic angle');}
  assert.deepEqual(errors,[]);console.log((reduced?'Reduced motion':'Cinematic')+': pre-impact hold, release ordering, camera behavior and single damage application passed.');await page.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
