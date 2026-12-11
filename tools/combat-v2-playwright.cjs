const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'msedge',headless:true});const out=path.resolve('artifacts/combat-v2');fs.mkdirSync(out,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},hasTouch:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/Shader Error|VALIDATE_STATUS|compile/i.test(m.text()))errors.push(m.text());});
  const base=process.argv[2]||'http://127.0.0.1:5178';await page.goto(base+'/idle.html?combatv2&seed=17&quality=low',{waitUntil:'domcontentloaded'});await page.locator('.combat-v2').waitFor({state:'visible',timeout:120000});
  const state=()=>page.evaluate(()=>window.__castle1111.handBoard);const card=(kin,slot)=>page.locator('[data-source='+kin+'][data-slot="'+slot+'"]');const legal=(s,kin)=>s.grids[kin].findIndex(r=>Math.abs(r-s.foundation)===1||Math.abs(r-s.foundation)===12);
  const settled=()=>page.waitForFunction(()=>!window.__castle1111.handBoard.action,{},{timeout:15000});
  const launch=async()=>{const start=page.getByRole('button',{name:'Start Combat',exact:true});if(await start.count())await start.click();await page.waitForFunction(()=>window.__castle1111.handBoard.launch==='active');};await launch();
  let s=await state();assert.equal(s.phase,'play');assert.ok(s.field.length>20);assert.ok(s.field.some(c=>c.neighbors.length>0));assert.equal(await page.locator('.cv2-grid .cv2-card').count(),12);
  assert.equal(await page.locator('[data-foundation=field]').count(),1);
  for(let i=0;i<3;i++){s=await state();const slot=legal(s,'hero');assert.ok(slot>=0);await card('hero',slot).click();}
  s=await state();assert.equal(s.streak,3);assert.equal(s.battle.khadroot.hp,60);
  await page.locator('[data-bank=hero]').click();s=await state();assert.equal(s.phase,'tactical');assert.equal(s.ap.hero,3);
  const hidden=await page.locator('[data-source]').evaluateAll(cards=>cards.every(c=>c.textContent==='✧'&&c.getAttribute('aria-label').includes('concealed')));assert.ok(hidden);
  await page.screenshot({path:path.join(out,'tactical.png')});
  await page.locator('[data-ability=haste1]').click();await page.locator('[data-bank=hero]').click();await settled();s=await state();assert.equal(s.ap.hero,0);assert.equal(s.haste.tier,1);
  await page.locator('[data-bank=hero]').click();await page.locator('[data-ability=move]').click();await page.locator('.cv2-floor-target:visible').first().waitFor({state:'visible'});
  s=await state();assert.ok(s.fieldVisible);assert.ok(await page.locator('[data-source]').evaluateAll(cards=>cards.every(c=>c.textContent!=='✧'&&c.disabled)));assert.notEqual(await page.locator('[data-foundation]').textContent(),'✧');assert.ok(await page.locator('.cv2-floor-target').evaluateAll(cards=>cards.every(c=>c.textContent!=='✧'&&c.dataset.deal)));await page.screenshot({path:path.join(out,'move-field.png')});
  const beforePosition=s.positions.hero,otherGrid=s.grids.mochi;const destination=await page.locator('.cv2-floor-target:visible').evaluateAll(cards=>{const sorted=cards.map(c=>({id:Number(c.dataset.cell),label:c.getAttribute('aria-label')})).sort((a,b)=>parseFloat(a.label.split(', ')[1])-parseFloat(b.label.split(', ')[1]));return sorted[0].id;});
  const expectedDeal=JSON.parse(await page.locator('[data-cell="'+destination+'"]').getAttribute('data-deal'));await page.locator('[data-cell="'+destination+'"]').click();assert.equal(await page.locator('.cv2-preview-rank').count(),6);await page.locator('.cv2-move-confirm').click();await settled();s=await state();assert.notEqual(s.positions.hero,beforePosition);assert.equal(s.positions.hero,destination);assert.deepEqual(s.grids.hero,expectedDeal);assert.deepEqual(s.grids.mochi,otherGrid);
  // Bank a fresh attack and target the enemy. Damage and stagger occur only at impact.
  for(let i=0;i<3;i++){s=await state();if(s.phase!=='play')await page.waitForFunction(()=>window.__castle1111.handBoard.phase==='play');s=await state();const slot=legal(s,'hero');assert.ok(slot>=0);await card('hero',slot).click();}
  await page.locator('[data-bank=hero]').click();s=await state();const hp=s.battle.khadroot.hp;await page.locator('[data-ability=attack]').click();await page.locator('.cv2-world-target[data-target=enemy]').click();await settled();s=await state();assert.equal(s.battle.khadroot.hp,hp-3);assert.ok(s.battle.khadroot.stagger>0);assert.equal(await page.locator('.cv2-stagger').count(),1);
  // A party handoff reserves its first receipt and resolves the outgoing hit once, including Skip.
  await page.getByRole('button',{name:'New fight',exact:true}).click();await launch();
  for(let i=0;i<3;i++){s=await state();await card('hero',legal(s,'hero')).click();}
  s=await state();assert.equal(s.streak,3);const incoming=legal(s,'mochi');assert.ok(incoming>=0);
  await card('mochi',incoming).click();s=await state();assert.equal(s.phase,'tactical');assert.equal(s.actor,'hero');assert.equal(s.battle.khadroot.hp,60);assert.equal(s.action,null);assert.equal(await page.locator('.cv2-picker').getAttribute('data-owner'),'hero');assert.equal(await page.locator('[data-ability=haste1]').isEnabled(),true);
  await page.locator('[data-ability=attack]').click();
  // Commit and skip in one task so click retries cannot select a later turn's button.
  await page.evaluate(()=>{document.querySelector('.cv2-enemy').click();document.querySelector('button[aria-label="Skip attack animation"]').click();});await settled();s=await state();assert.equal(s.battle.khadroot.hp,57);assert.equal(s.active,'mochi');assert.equal(s.streak,1);assert.equal(s.receipts.mochi,1);
  await page.locator('[data-bank=mochi]').click();s=await state();assert.equal(s.phase,'tactical');assert.equal(s.actor,'mochi');assert.equal(await page.locator('.cv2-picker').getAttribute('data-owner'),'mochi');assert.equal(await page.locator('[data-ability^=haste]').count(),0);
  await page.screenshot({path:path.join(out,'desktop.png')});
  for(const viewport of [{width:412,height:915},{width:884,height:1000},{width:915,height:412}]){await page.setViewportSize(viewport);await page.waitForTimeout(250);const dock=await page.locator('.cv2-dock').boundingBox();assert.ok(dock&&dock.x>=0&&dock.x+dock.width<=viewport.width+1&&dock.y+dock.height<=viewport.height+1);const picker=await page.locator('.cv2-picker').boundingBox();assert.ok(picker&&picker.x>=0&&picker.y>=0&&picker.x+picker.width<=viewport.width+1);await page.screenshot({path:path.join(out,viewport.width+'x'+viewport.height+'.png')});}
  assert.deepEqual(errors,[]);console.log('Timed combat v2: banked AP, concealed tactical mode, Haste, real terrain Move, impact damage/stagger, and four viewport layouts passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
