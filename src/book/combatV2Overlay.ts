import * as THREE from 'three';
import {createCombatCameraControls} from '../proto/combatCameraControls';
import {CastleCameraGestures} from './castleCameraGestures';
import {handBoardCameraPose,type createWoodsHandBoard} from './woodsHandBoardOverlay';
import {BATTLE_SPRITE_ASSETS} from '../proto/battleSpriteAssets';
import {createDirectionalSpriteLibrary} from '../proto/directionalSpriteRig';
import {MOCHI_DIRECTIONAL_SPRITE} from '../proto/mochiSprite';
import {createMeadowCameraClearance} from './castleMeadowCamera';
import {RANK_LABELS,type KinId} from './woodsHandBoard';
import {worldGridTileGeometry,worldGridCoordinate,type WorldGridTile} from './worldCombatGridLayout';
import {createCombatV2Presentation} from './combatV2Presentation';
import {PARTY,TURN,HASTE,GRID_SIZE,threadDeal,threadRanks,canReceipt,dealCombatV2,bestReceipt,requestReceipt,tactical,leaveTactical,canAbility,commitAbility,commitMove,route,moveCost,moveDeal,advance,endTurn,timeScale,actionDuration,actionCue,ACTION_SPEED,startCombat,type Ability,type CombatV2,type Cell} from './combatV2Rules';
import './combatV2.css';

type Options=Parameters<typeof createWoodsHandBoard>[0]&{scene:THREE.Scene;field:{cells:Cell[];tiles:WorldGridTile[];height:(x:number,z:number)=>number};setHeroPosition:(point:THREE.Vector3)=>void};
const node=(tag:string,cls:string,text='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
const button=(label:string,text:string,cls='cv2-card')=>{const b=document.createElement('button');b.type='button';b.className=cls;b.textContent=text;b.setAttribute('aria-label',label);b.title=label;return b;};
const STORE='exploritaire.combat-v2.timed.v2';
const attackReach=(motion:number)=>motion<=.91?motion*.75:.6825+Math.min(1,(motion-.91)/.09)*.2175;
export function createCombatV2(o:Options){
 const query=new URLSearchParams(location.search),preview=query.has('seed')||query.has('fresh');
 const cells=new Map(o.field.cells.map(cell=>[cell.id,cell]));
 const nearest=(p:THREE.Vector3,exclude=-1)=>o.field.cells.filter(c=>c.id!==exclude&&c.neighbors.length).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]?.id??-1;
 const heroStart=nearest(o.hero.position),mochiStart=nearest(o.hero.position.clone().add(new THREE.Vector3(2,0,0)),heroStart);
 const fresh=(seed:number)=>dealCombatV2(seed,o.field.cells,{hero:heroStart,mochi:mochiStart});
 let state=fresh(Number(query.get('seed'))||Math.floor(Math.random()*90000)+1000);
 if(!preview)try{const saved=JSON.parse(localStorage.getItem(STORE)||'null');if(saved?.version===2&&saved.battle?.kin&&Array.isArray(saved.grids?.hero)&&saved.grids.hero.length>=2&&saved.grids.hero.length<=9&&saved.grids.mochi?.length>=2&&saved.grids.mochi.length<=9&&saved.ap&&Number.isFinite(saved.time)&&cells.has(saved.positions?.hero)&&cells.has(saved.positions?.mochi))state={...saved,field:o.field.cells};}catch{/* A malformed playtest save starts a fresh fight. */}
 if(!state.bloom)state={...state,bloom:true,grids:threadDeal(state.battle.seed,state.foundation),fork:[],pressure:state.pressure??{hero:0,mochi:0},streakAP:state.streakAP??state.streak,pendingFollow:null,action:state.action?{...state.action,follow:undefined}:null};
 if(!state.launch)state={...state,launch:'ready',countdown:3};
 if(state.battle.result){state={...state,phase:'play',action:null,endRequested:false};}
 let visible=false,disposed=false,clock=0,lastReal=performance.now(),lastSave=0,selected:Ability|null=null,movePreview:number|null=null,impactSeen=state.lastImpact?.id??0;
 const abort=new AbortController(),root=node('section','combat-v2'),hud=node('div','cv2-hud'),dock=node('div','cv2-dock'),fieldRank=node('div','cv2-card cv2-foundation cv2-field-foundation'),picker=node('div','cv2-picker'),destinations=node('div','cv2-destinations'),worldTargets=node('div','cv2-world-targets'),startLayer=node('div','cv2-start-layer');
 root.setAttribute('aria-label','Timed tactical party combat');root.hidden=true;fieldRank.dataset.foundation='field';fieldRank.setAttribute('role','img');root.append(worldTargets,hud,fieldRank,dock,picker,destinations,startLayer);document.body.append(root);
 const home={hero:o.hero.position.clone(),mochi:o.hero.position.clone().add(new THREE.Vector3(2,0,0))};
 const mochi=new THREE.Group();mochi.name='Mochi combat v2';
 let library:ReturnType<typeof createDirectionalSpriteLibrary>|undefined,rig:ReturnType<NonNullable<typeof library>['create']>|undefined,loaded=0;
 const ready=()=>{if(++loaded!==2||disposed)return;library=createDirectionalSpriteLibrary({mochiLow,mochiHigh},MOCHI_DIRECTIONAL_SPRITE);rig=library.create(1.25);mochi.add(rig.root);};
 const loader=new THREE.TextureLoader(),base=import.meta.env.BASE_URL+'assets/';
 const mochiLow=loader.load(base+BATTLE_SPRITE_ASSETS.mochiLow,ready),mochiHigh=loader.load(base+BATTLE_SPRITE_ASSETS.mochiHigh,ready);for(const t of [mochiLow,mochiHigh])t.colorSpace=THREE.SRGBColorSpace;
 const effects=createCombatV2Presentation(o.scene),clearance=o.occluders?createMeadowCameraClearance(o.occluders):undefined;
 const floor=new THREE.Group();floor.name='Tactical Woods terrain card grid';floor.visible=false;o.scene.add(floor);
 const floorMaterials:THREE.MeshBasicMaterial[]=[];
 for(const tile of o.field.tiles){const material=new THREE.MeshBasicMaterial({color:0x557ca9,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});floorMaterials.push(material);const mesh=new THREE.Mesh(worldGridTileGeometry(tile,tile.polygon,o.field.height),material);mesh.userData.cell=tile.index;floor.add(mesh);}
 let manualCamera=false,lastFieldView=false,manualFov=o.camera.fov;
 let cinematicFrom:{id:number;position:THREE.Vector3;target:THREE.Vector3;fov:number}|null=null;
 const cameraAim=new THREE.Vector3(),manualControls=createCombatCameraControls(o.camera,'party',{minDistance:1.8,maxDistance:140});
 function takeManual(){if(manualCamera)return;manualFov=o.camera.fov;o.camera.up.set(0,1,0);manualControls.frame({id:'combat-v2-manual',name:'Combat camera',position:o.camera.position.toArray() as [number,number,number],target:cameraAim.toArray() as [number,number,number],durationMs:0},0);manualControls.update(0,1,true);manualControls.select('freecam',0);manualCamera=true;}
 const cameraInput=()=>visible&&!o.paused()&&!state.action;
 const gestures=new CastleCameraGestures({free:()=>false,orbit:(dx,dy)=>{takeManual();manualControls.orbit(dx*.005,dy*.005);},pan:(dx,dy)=>{takeManual();const scale=manualControls.snapshot().distance*.0015;manualControls.pan(-dx*scale,-dy*scale,0);},zoom:amount=>{takeManual();manualControls.dolly(amount);},tap:()=>{}});
 if(o.canvas){const canvas=o.canvas,signal=abort.signal;
  canvas.addEventListener('pointerdown',e=>{if(!cameraInput())return;e.preventDefault();e.stopImmediatePropagation();canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);gestures.down(e.pointerId,{x:e.clientX,y:e.clientY},e.pointerType==='touch',e.button===1||e.button===2||e.shiftKey,true);},{capture:true,signal});
  canvas.addEventListener('pointermove',e=>{if(!cameraInput())return;e.stopImmediatePropagation();gestures.move(e.pointerId,{x:e.clientX,y:e.clientY});},{capture:true,signal});
  for(const event of ['pointerup','pointercancel','lostpointercapture'] as const)canvas.addEventListener(event,e=>{if(!visible)return;e.stopImmediatePropagation();gestures.up(e.pointerId,{x:e.clientX,y:e.clientY},event!=='pointerup');if(event==='pointerup'&&canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);},{capture:true,signal});
  canvas.addEventListener('wheel',e=>{if(!cameraInput())return;e.preventDefault();e.stopImmediatePropagation();takeManual();manualControls.dolly(THREE.MathUtils.clamp(e.deltaY*.001,-.3,.3));},{capture:true,passive:false,signal});
  canvas.addEventListener('contextmenu',e=>{if(cameraInput()){e.preventDefault();e.stopImmediatePropagation();}},{capture:true,signal});
 }
 let ctrl=false,timer:ReturnType<typeof setTimeout>|undefined;const controlsHeld=new Set<string>();
 function stop(){ctrl=false;controlsHeld.clear();clearTimeout(timer);cancelDrag();}
 const available=()=>visible&&state.launch==='active'&&!o.paused()&&!state.battle.result;
 const playable=()=>available()&&state.phase==='play';
 function save(){if(!preview)try{localStorage.setItem(STORE,JSON.stringify({...state,field:undefined}));}catch{/* Private/limited storage leaves this visit playable. */}}
 function syncHomes(){for(const kin of PARTY){const cell=cells.get(state.positions[kin]);if(cell)home[kin].set(cell.x,cell.y+.04,cell.z);}o.setHeroPosition(home.hero);}
 syncHomes();
 function set(next:CombatV2){if(next===state)return false;const previous=state;if(next.phase==='tactical'&&state.phase!=='tactical'){stop();selected=null;movePreview=null;document.querySelectorAll('.cv2-flight').forEach(e=>e.remove());}state=next;syncHomes();reactions(previous);draw();save();return true;}
 function begin(){if(!visible||o.paused())return;stop();selected=null;set(startCombat(state));}
 function enter(kin:KinId=state.active??state.actor){if(!available())return;stop();selected=null;document.querySelectorAll('.cv2-flight').forEach(e=>e.remove());set(tactical(state,kin));}
 function choose(kind:Ability){if(!available()||!canAbility(state,kind))return;selected=selected===kind?null:kind;movePreview=null;stop();draw();}
 function target(target:KinId|'enemy'){if(!available()||!selected||selected==='move')return;const next=commitAbility(state,selected,target);if(next!==state){selected=null;stop();set(next);}}
 function play(kin:KinId,slot:number){
  if(!playable())return false;
  const rank=threadRanks(state,kin,slot)[0],from=root.querySelector<HTMLElement>('[data-source='+kin+'][data-slot="'+slot+'"]'),a=from?.getBoundingClientRect();
  const next=requestReceipt(state,kin,slot);if(next===state){from?.animate([{translate:'-2px 0'},{translate:'2px 0'},{translate:'0 0'}],{duration:o.reduced?0:140});return false;}
  const direct=next.serial>state.serial;set(next);const b=fieldRank.getBoundingClientRect();
  if(direct&&a&&!o.reduced){const flight=button('',RANK_LABELS[rank]);flight.classList.add('cv2-flight');Object.assign(flight.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'});document.body.append(flight);flight.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+(b.left-a.left)+'px,'+(b.top-a.top)+'px)',opacity:0}],{duration:220,easing:'ease-out'}).onfinish=()=>flight.remove();}
  return true;
 }
 let dragging:{id:number;card:HTMLElement;ghost:HTMLElement|null;x:number;y:number;drop:(element:HTMLElement)=>void}|null=null,suppress=false;
 function cancelDrag(){root.querySelectorAll('.cv2-drop-over').forEach(n=>n.classList.remove('cv2-drop-over'));if(!dragging)return;dragging.card.style.visibility='';dragging.ghost?.remove();dragging=null;}
 function bindDrag(card:HTMLElement,drop:(element:HTMLElement)=>void,onDragStart?:()=>void){
  card.addEventListener('pointerdown',e=>{if(e.button||!available()||state.action)return;dragging={id:e.pointerId,card,ghost:null,x:e.clientX,y:e.clientY,drop};card.setPointerCapture(e.pointerId);});
  card.addEventListener('pointermove',e=>{const d=dragging;if(!d||d.id!==e.pointerId)return;if(!d.ghost&&Math.hypot(e.clientX-d.x,e.clientY-d.y)>7){onDragStart?.();const r=card.getBoundingClientRect();d.ghost=card.cloneNode(true) as HTMLElement;d.ghost.classList.add('cv2-flight');Object.assign(d.ghost.style,{width:r.width+'px',height:r.height+'px'});document.body.append(d.ghost);card.style.visibility='hidden';}if(d.ghost){Object.assign(d.ghost.style,{left:e.clientX-d.ghost.offsetWidth/2+'px',top:e.clientY-d.ghost.offsetHeight/2+'px'});const over=document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest<HTMLElement>('[data-target]')).find(Boolean);root.querySelectorAll('.cv2-drop-over').forEach(n=>n.classList.remove('cv2-drop-over'));if(over&&state.phase==='tactical'&&(selected==='attack'?over.dataset.target==='enemy':selected?.startsWith('haste')&&over.dataset.target!=='enemy'))over.classList.add('cv2-drop-over');}});
  card.addEventListener('pointerup',e=>{const d=dragging;if(!d||d.id!==e.pointerId)return;const moved=!!d.ghost,hit=document.elementsFromPoint(e.clientX,e.clientY).map(n=>n.closest<HTMLElement>('[data-foundation],[data-target],[data-cell]')).find(Boolean);cancelDrag();if(moved){suppress=true;setTimeout(()=>suppress=false,0);if(hit&&available())d.drop(hit);}});
  for(const event of ['pointercancel','lostpointercapture'])card.addEventListener(event,cancelDrag);
 }
 root.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();suppress=false;}},true);
 root.addEventListener('pointerdown',()=>{ctrl=false;controlsHeld.clear();clearTimeout(timer);});
 const abilityName=(kind:Ability)=>kind==='attack'?(state.actor==='mochi'?'Scratch':'Bite'):kind==='move'?'Move':'Haste '+['I','II','III','IV'][Number(kind.slice(-1))-1];
 const pendingDamage=()=>state.action?.kind==='attack'&&!state.action.hit?state.action.spent:state.active?Math.min(12,state.ap[state.active]+state.streakAP):0;
 function draw(){
  cancelDrag();const focus=document.activeElement as HTMLElement|null,focusSource=focus?.dataset.source,focusSlot=focus?.dataset.slot;
  hud.replaceChildren();dock.replaceChildren();picker.replaceChildren();destinations.replaceChildren();worldTargets.replaceChildren();root.querySelector('.cv2-result')?.remove();
  const preparing=state.launch!=='active'&&!state.battle.result,tacticalMode=!preparing&&state.phase==='tactical',hidden=tacticalMode&&selected!=='move',locked=preparing||!!state.action||state.phase==='enemy';root.dataset.launch=state.launch;drawStart();root.dataset.phase=state.phase;root.dataset.tactical=String(tacticalMode);root.dataset.moveReveal=String(tacticalMode&&selected==='move');root.dataset.result=state.battle.result??'';
  fieldRank.textContent=hidden?'✧':RANK_LABELS[state.foundation];fieldRank.setAttribute('aria-label',hidden?'Battlefield foundation, concealed':'Battlefield foundation, '+RANK_LABELS[state.foundation]);
  const k=state.battle.khadroot,hp=button('Target Khadroot','Khadroot · '+k.hp+'/'+k.maxHp,'cv2-enemy');hp.dataset.target='enemy';hp.disabled=!selected||selected!=='attack';hp.onclick=()=>target('enemy');
  const bar=node('div','cv2-health');const meter=document.createElement('meter');meter.max=k.maxHp;meter.value=k.hp;meter.setAttribute('aria-label','Khadroot health');bar.append(meter);const pending=node('i','cv2-pending');pending.style.left=Math.max(0,(k.hp-pendingDamage())/k.maxHp*100)+'%';pending.style.width=Math.min(k.hp,pendingDamage())/k.maxHp*100+'%';bar.append(pending);hp.append(bar);
  const stagger=document.createElement('meter');stagger.className='cv2-stagger';stagger.max=k.staggerMax;stagger.value=k.stagger;stagger.setAttribute('aria-label',k.staggered?'Khadroot staggered':'Khadroot stagger');hp.append(stagger);hp.classList.toggle('cv2-broken',k.staggered);hud.append(hp);
  const clockBox=node('div','cv2-clock');const clockText=node('output','cv2-clock-text');clockText.setAttribute('aria-label','Party turn seconds remaining');const clockMeter=document.createElement('meter');clockMeter.max=TURN.seconds;clockMeter.setAttribute('aria-label','Party turn time');clockBox.append(clockText,clockMeter);hud.append(clockBox);const hasteLabel=node('output','cv2-haste');hasteLabel.setAttribute('aria-label','Active Haste duration');hud.append(hasteLabel);
  const tacticalButton=button(tacticalMode?'Resume receipts':'Tactical mode','◈','cv2-control');tacticalButton.disabled=preparing||!!state.action||state.phase==='enemy'||!!state.battle.result;tacticalButton.onclick=()=>{if(tacticalMode){selected=null;set(leaveTactical(state));}else enter();};hud.append(tacticalButton);
  const end=button('End turn','↻','cv2-control');end.disabled=preparing||!!state.action||state.phase==='enemy'||!!state.battle.result;end.onclick=()=>{if(available()){stop();selected=null;set(endTurn(state));}};hud.append(end);
  const restart=button('New fight','⟳','cv2-control');restart.onclick=()=>{if(o.paused())return;stop();selected=null;manualCamera=false;state=fresh(state.battle.seed+1);impactSeen=0;o.khadroot.reset();o.khadroot.root.visible=true;syncHomes();draw();save();};hud.append(restart);
  const reframe=button('Reset combat camera. Drag to orbit; right/Shift drag to pan; wheel or pinch to zoom','⌖','cv2-control');reframe.onclick=()=>{manualCamera=false;};hud.append(reframe);
  if(state.battle.result){const retry=button(state.battle.result==='lost'?'Battle lost. Start a new fight':'Battle won. Start a new fight','⟳','cv2-result');retry.onclick=()=>restart.click();root.append(retry);}
  if(state.action){const skip=button('Skip attack animation','»','cv2-control');skip.onclick=()=>{if(available()&&state.action)set(advance(state,(actionDuration(state.action)-state.action.age)/ACTION_SPEED+.001));};hud.append(skip);}
  const bloom=node('div','cv2-bloom');bloom.setAttribute('role','group');bloom.setAttribute('aria-label','Bloom: five party petals around the field foundation');dock.append(bloom);
  const petals=[{kin:'hero' as const,slot:0,x:0,y:-86},{kin:'mochi' as const,slot:0,x:94,y:-18},{kin:'hero' as const,slot:1,x:58,y:84},{kin:'mochi' as const,slot:1,x:-58,y:84},{kin:'hero' as const,slot:2,x:-94,y:-18}];
  for(const petal of petals){const {kin,slot,x,y}=petal,member=state.battle.kin[kin],rank=state.grids[kin][slot],match=canReceipt(state,kin,slot),card=button(hidden?member.name+' petal, concealed':member.name+', '+RANK_LABELS[rank]+(state.active&&state.active!==kin?'. Relay and attack':'. Play to field foundation'),hidden?'✧':RANK_LABELS[rank],'cv2-card cv2-petal');card.dataset.source=kin;card.dataset.slot=String(slot);card.dataset.match=String(match);card.style.setProperty('--petal-x',x+'px');card.style.setProperty('--petal-y',y+'px');card.append(node('small','cv2-petal-owner',member.name));card.disabled=preparing||tacticalMode||locked||member.hp<=0||!!state.battle.result||!match;card.onclick=()=>play(kin,slot);bindDrag(card,hit=>{if(hit.dataset.foundation==='field')play(kin,slot);});bloom.append(card);}
  const party=node('div','cv2-bloom-party');dock.append(party);
  for(const kin of PARTY){const member=state.battle.kin[kin],panel=node('section','cv2-member'),header=node('header','cv2-member-head',member.name+' · '+member.hp+'/'+member.maxHp);panel.dataset.kin=kin;panel.classList.toggle('cv2-active',state.active===kin);panel.classList.toggle('cv2-hand-owner',tacticalMode&&state.actor===kin);const ap=button('Bank '+member.name+' streak and choose abilities',state.ap[kin]+(state.active===kin?' + '+state.streakAP:'')+' AP'+(state.pressure[kin]?' · '+state.pressure[kin]+' STG':''),'cv2-ap');ap.dataset.bank=kin;ap.dataset.target=kin;ap.disabled=preparing||member.hp<=0||!!state.action||state.phase==='enemy'||!!state.battle.result;ap.onclick=()=>{if(selected&&selected!=='attack'&&selected!=='move')target(kin);else enter(kin);};header.append(ap);panel.append(header);party.append(panel);}

  picker.hidden=!tacticalMode;picker.dataset.owner=state.actor;picker.setAttribute('aria-label',state.battle.kin[state.actor].name+' ability hand');picker.setAttribute('role','group');
  if(tacticalMode){const abilities:Ability[]=state.actor==='hero'?['attack','move','haste1','haste2','haste3','haste4']:['attack','move'];for(const kind of abilities){const cost=kind==='attack'?state.ap[state.actor]:kind==='move'?0:HASTE[Number(kind.slice(-1))-1].cost,spec=kind.startsWith('haste')?HASTE[Number(kind.slice(-1))-1]:null,detail=spec?', clock '+Math.round(spec.speed*100)+'% for '+spec.seconds+' seconds; refund '+spec.refund+' seconds'+(spec.move<1?'; half movement cost':''):'',card=button(abilityName(kind)+', '+cost+' AP'+detail,abilityName(kind),'cv2-ability');card.dataset.ability=kind;card.disabled=!canAbility(state,kind);card.classList.toggle('cv2-chosen',selected===kind);card.append(node('small','',cost+' AP'));card.onclick=()=>choose(kind);bindDrag(card,hit=>{if(!canAbility(state,kind))return;selected=kind;if(kind==='move'){draw();return;}if(hit.dataset.target)target(hit.dataset.target as KinId|'enemy');},()=>armDrag(kind));picker.append(card);}}
  if(tacticalMode&&selected==='move'){for(const cell of state.field){const path=route(state,state.actor,cell.id);if(!path)continue;const cost=moveCost(state,path),deal=moveDeal(state,state.actor,cell.id),card=button('Move '+state.battle.kin[state.actor].name+' to '+worldGridCoordinate(cell.id)+', '+cost.toFixed(1)+' seconds'+(cost>=state.time?', ends turn':'')+'. Arrival deal: '+deal.map(rank=>RANK_LABELS[rank]).join(' '),RANK_LABELS[deal[0]],'cv2-floor-target');card.dataset.deal=JSON.stringify(deal);card.dataset.cell=String(cell.id);card.dataset.exhausts=String(cost>=state.time);card.classList.toggle('cv2-chosen',movePreview===cell.id);card.onclick=()=>{movePreview=cell.id;draw();root.querySelector<HTMLElement>('.cv2-move-confirm')?.focus();};destinations.append(card);}}
  drawAbilityTargets();
  floor.visible=tacticalMode&&selected==='move';destinations.hidden=!floor.visible;if(floor.visible&&movePreview!==null){const path=route(state,state.actor,movePreview);if(path){const preview=node('div','cv2-move-preview');preview.setAttribute('aria-label','Arrival card grid preview');preview.setAttribute('role','group');moveDeal(state,state.actor,movePreview).forEach((rank,slot)=>{const card=node('span','cv2-preview-rank',RANK_LABELS[rank]);card.dataset.upcoming=String(slot);preview.append(card);});picker.append(preview);const cost=moveCost(state,path),confirm=button('Confirm Move, '+cost.toFixed(1)+' seconds'+(cost>=state.time?', ends turn':''),'Move · '+cost.toFixed(1)+'s','cv2-move-confirm');confirm.onclick=()=>{if(available()){const next=commitMove(state,movePreview!);if(next!==state){selected=null;movePreview=null;set(next);}}};picker.append(confirm);}}for(const mesh of floor.children){const material=(mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;material.color.set(mesh.userData.cell===movePreview?0x80e8cb:PARTY.some(kin=>state.positions[kin]===mesh.userData.cell)?0xe5bb72:0x557ca9);}
  if(focusSource&&focusSlot&&!hidden)root.querySelector<HTMLElement>('[data-source='+focusSource+'][data-slot="'+focusSlot+'"]')?.focus({preventScroll:true});
  updateClock();positionFoundation();
 }
 // Arm target hit areas without rebuilding the hand or losing the dragged card's pointer capture.
 function drawAbilityTargets(){worldTargets.replaceChildren();
  if(state.phase==='tactical'&&selected&&selected!=='move'){const targets:(KinId|'enemy')[]=selected==='attack'?['enemy']:[...PARTY];for(const id of targets){if(id!=='enemy'&&state.battle.kin[id].hp<=0)continue;const targetButton=button('Target '+(id==='enemy'?'Khadroot':state.battle.kin[id].name),'','cv2-world-target');targetButton.dataset.target=id;targetButton.onclick=()=>target(id);worldTargets.append(targetButton);}}
  const hp=root.querySelector<HTMLButtonElement>('.cv2-enemy');if(hp)hp.disabled=state.phase!=='tactical'||selected!=='attack';
  positionWorldTargets();
 }
 function armDrag(kind:Ability){if(kind==='move'||!canAbility(state,kind))return;selected=kind;picker.querySelectorAll<HTMLElement>('[data-ability]').forEach(card=>card.classList.toggle('cv2-chosen',card.dataset.ability===kind));drawAbilityTargets();}
 function positionWorldTargets(){
  o.camera.updateMatrixWorld();
  for(const targetButton of worldTargets.querySelectorAll<HTMLElement>('[data-target]')){const id=targetButton.dataset.target as KinId|'enemy',base=id==='enemy'?o.khadroot.root.position:id==='hero'?o.hero.position:mochi.position,feet=base.clone().project(o.camera),head=base.clone().add(new THREE.Vector3(0,id==='enemy'?2.7:1.4,0)).project(o.camera),height=Math.max(56,Math.abs(head.y-feet.y)*innerHeight/2+24),width=Math.max(64,height*.85);Object.assign(targetButton.style,{left:(feet.x+head.x+2)*innerWidth/4-width/2+'px',top:((1-Math.max(feet.y,head.y))*innerHeight/2-12)+'px',width:width+'px',height:height+'px'});}
 }
 function positionFoundation(){
  if(!visible)return;
  const bloom=dock.querySelector<HTMLElement>('.cv2-bloom');if(!bloom)return;const rect=bloom.getBoundingClientRect();fieldRank.style.left=(rect.left+rect.width/2)+'px';fieldRank.style.top=(rect.top+rect.height/2)+'px';fieldRank.dataset.anchor='bloom';if(innerHeight>500)picker.style.bottom=(innerHeight-rect.top+10)+'px';

 }
 function drawStart(){
  startLayer.replaceChildren();startLayer.hidden=state.launch==='active'||!!state.battle.result;
  if(state.launch==='ready'&&!state.battle.result){const start=button('Start Combat','Start Combat','cv2-start-button');start.onclick=begin;startLayer.append(start);}
  else if(state.launch==='countdown'){const count=node('div','cv2-countdown');count.setAttribute('role','timer');count.setAttribute('aria-live','assertive');count.append(node('span','cv2-count-digit',String(Math.ceil(state.countdown))));startLayer.append(count);}
 }
 function updateStart(){if(state.launch!=='countdown')return;const count=startLayer.querySelector<HTMLElement>('.cv2-countdown');if(!count)return;const value=String(Math.max(1,Math.ceil(state.countdown)));if(count.textContent!==value)count.replaceChildren(node('span','cv2-count-digit',value));count.style.setProperty('--cv-count-progress',String((3-state.countdown)/3));}
 function updateClock(){const text=root.querySelector<HTMLOutputElement>('.cv2-clock-text'),meter=root.querySelector<HTMLMeterElement>('.cv2-clock meter');if(text)text.value=state.phase==='enemy'?'↻':state.time.toFixed(1);if(meter)meter.value=state.phase==='enemy'?0:state.time;root.dataset.haste=state.haste?String(state.haste.tier):'';const haste=root.querySelector<HTMLElement>('.cv2-haste');if(haste){haste.hidden=!state.haste;haste.textContent=state.haste?'Haste '+['I','II','III','IV'][state.haste.tier-1]+' · '+state.haste.left.toFixed(1)+'s':'';}root.style.setProperty('--cv-clock',String(state.time/20));}
 const solve=()=>{if(!ctrl||!playable())return;const move=bestReceipt(state);if(move)play(move.kin,move.slot);else ctrl=false;};
 // Capture combat shortcuts before the book canvas's loading guard consumes them.
 window.addEventListener('keydown',e=>{
  if(!visible||o.paused()||(e.target as HTMLElement).closest('input,textarea,select,[contenteditable="true"]'))return;
  if(e.code==='Space'||e.code==='KeyB'){
   e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;
   if(state.launch!=='active'&&!state.battle.result){if(e.code==='Space'&&state.launch==='ready')begin();return;}
   if(state.battle.result){root.querySelector<HTMLButtonElement>('.cv2-result')?.click();return;}
   if(state.action||state.phase==='enemy')return;
   if(state.phase==='tactical'){selected=null;set(leaveTactical(state));}else enter();return;
  }
  if(e.key==='Escape'&&(state.action||selected||state.phase==='tactical')){
   e.preventDefault();e.stopImmediatePropagation();stop();if(state.action)set(advance(state,(actionDuration(state.action)-state.action.age)/ACTION_SPEED+.001));else if(selected){selected=null;draw();}else set(leaveTactical(state));return;
  }
  if(e.key==='Control'&&!e.repeat){controlsHeld.add(e.code);if(!playable()||ctrl)return;e.preventDefault();e.stopImmediatePropagation();ctrl=true;solve();const tick=()=>{if(!ctrl)return;solve();timer=setTimeout(tick,180);};timer=setTimeout(tick,300);}
 },{capture:true,signal:abort.signal});
 window.addEventListener('keyup',e=>{if(e.key==='Control'){controlsHeld.delete(e.code);if(!controlsHeld.size)stop();}},{signal:abort.signal});window.addEventListener('blur',stop,{signal:abort.signal});window.addEventListener('beforeunload',save,{signal:abort.signal});
 let moveKey='';
 function moveActors(){
  o.hero.position.copy(home.hero);mochi.position.copy(home.mochi);
  const a=state.action;if(a){const actor=a.kin==='hero'?o.hero:mochi,cue=actionCue(a),hit=cue.hit;
   if(a.kind==='move'){const p=cue.motion*(a.path.length-1),index=Math.min(a.path.length-2,Math.floor(p)),from=cells.get(a.path[index]),to=cells.get(a.path[index+1]);if(!o.reduced&&from&&to)actor.position.set(from.x,from.y+.04,from.z).lerp(new THREE.Vector3(to.x,to.y+.04,to.z),Math.min(1,p-index));if(!o.reduced)actor.position.y+=Math.sin(Math.min(1,a.age/hit)*Math.PI)*.35;}
   else if(a.kind==='attack'&&!o.reduced){const to=o.khadroot.root.position.clone(),reach=to.sub(home[a.kin]);reach.y=0;const recover=Math.max(0,Math.min(1,(a.age-hit)/.3)),amount=a.age<hit?attackReach(cue.motion):.9*(1-recover*recover*(3-2*recover));actor.position.addScaledVector(reach,amount);actor.position.y+=Math.sin(amount*Math.PI)*.18;}
   // The exploration controller billboards Hero at her home position; during an ability,
   // face the camera from the animated position instead of turning the sprite edge-on.
   if(a.kin==='hero'&&!o.reduced){const dx=o.camera.position.x-actor.position.x,dz=o.camera.position.z-actor.position.z,elevation=Math.atan2(o.camera.position.y-actor.position.y-.55,Math.hypot(dx,dz));actor.rotation.set(-Math.max(0,elevation),Math.atan2(dx,dz),0,'YXZ');}
  }
  const key=state.positions.hero+':'+state.positions.mochi;if(key!==moveKey){moveKey=key;o.setHeroPosition(home.hero);}
  const forward=o.khadroot.root.position.clone().sub(mochi.position);rig?.setOpacity(state.battle.kin.mochi.hp>0?1:.35);rig?.update(o.camera,Math.atan2(forward.x,forward.z),clock,o.reduced);
 }
 function reactions(previous:CombatV2){
  positionFoundation();
  if(previous.action?.follow&&state.serial>previous.serial&&!o.reduced){const follow=previous.action.follow,from=root.querySelector<HTMLElement>('[data-source='+follow.kin+'][data-slot="'+follow.slot+'"]'),a=from?.getBoundingClientRect(),b=fieldRank.getBoundingClientRect();if(a){const flight=button('',RANK_LABELS[follow.rank]);flight.classList.add('cv2-flight');Object.assign(flight.style,{left:a.left+'px',top:a.top+'px',width:a.width+'px',height:a.height+'px'});document.body.append(flight);flight.animate([{transform:'translate(0,0)',opacity:1},{transform:'translate('+(b.left-a.left)+'px,'+(b.top-a.top)+'px)',opacity:0}],{duration:220,easing:'ease-out'}).onfinish=()=>flight.remove();}}
  if(state.lastImpact&&state.lastImpact.id!==impactSeen){impactSeen=state.lastImpact.id;const hit=state.lastImpact,target=hit.target==='enemy'?o.khadroot.root.position:home[hit.target];effects.burst(target.clone().add(new THREE.Vector3(0,.8,0)),hit.damage||hit.stagger||4,hit.kind.startsWith('haste'));if(hit.damage){o.khadroot.hurt(clock);if(state.battle.result==='won')o.khadroot.defeat(clock);}syncHomes();}
  if(state.phase==='enemy'&&previous.phase!=='enemy'){const strike=state.battle.events.find(event=>event.type==='strike');if(strike?.type==='strike')o.khadroot.attack(clock,home[strike.kin].clone().sub(o.khadroot.root.position));}
 }
 draw();
 return {
  get active(){return visible;},get timeScale(){return visible?timeScale(state):1;},
  render(renderer:THREE.WebGLRenderer){if(!visible)return;const a=state.action,amount=o.reduced?0:state.phase==='tactical'?.62:state.phase==='emphasis'?.82:0;const protectedActors=a?[a.kin==='hero'?o.hero:mochi,a.target==='enemy'?o.khadroot.root:a.target==='hero'?o.hero:mochi]:[o.hero,mochi,o.khadroot.root];effects.render(renderer,o.camera,amount,protectedActors);},
  camera(){if(!visible)return false;if(state.action&&cinematicFrom?.id!==state.action.id)cinematicFrom={id:state.action.id,position:o.camera.position.clone(),target:cameraAim.clone(),fov:o.camera.fov};if(!state.action)cinematicFrom=null;const moving=floor.visible;if(moving!==lastFieldView){manualCamera=false;lastFieldView=moving;}
   if(manualCamera&&!state.action){o.camera.up.set(0,1,0);manualControls.orbit(0,0);manualControls.update(0,1,true);cameraAim.fromArray(manualControls.snapshot().target);o.camera.fov=manualFov;o.camera.updateProjectionMatrix();}
   else if(moving){const bounds=new THREE.Box3();for(const cell of state.field)bounds.expandByPoint(new THREE.Vector3(cell.x,cell.y,cell.z));const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()),height=Math.max(size.z,size.x/o.camera.aspect)*1.25+8;o.camera.up.set(0,0,-1);o.camera.position.copy(center).add(new THREE.Vector3(0,height,.01));o.camera.fov=50;o.camera.lookAt(center);cameraAim.copy(center);o.camera.updateProjectionMatrix();}
   else{const floorLimit=innerHeight<=500?-.35:Math.max(-.12,1-2*(dock.getBoundingClientRect().top-40)/innerHeight),pose=handBoardCameraPose(home.hero,o.khadroot.root.position,2.7,o.camera.aspect,floorLimit);clearance?.(home.hero.clone().lerp(home.mochi,.5).add(new THREE.Vector3(0,1.2,0)),pose.position,.2,o.khadroot.root.position.clone().add(new THREE.Vector3(0,1.4,0)));
    o.camera.up.set(0,1,0);o.camera.position.copy(pose.position);o.camera.fov=pose.fov;
    for(let i=0;i<45;i++){o.camera.lookAt(pose.target);o.camera.updateProjectionMatrix();o.camera.updateMatrixWorld();const points=[home.hero,home.mochi,o.khadroot.root.position.clone().add(new THREE.Vector3(0,2.7,0))].map(p=>p.clone().project(o.camera)),low=Math.min(points[0].y,points[1].y),high=Math.max(...points.map(p=>p.y)),wide=Math.max(...points.map(p=>Math.abs(p.x)));if(low>=floorLimit&&high<=.8&&wide<=.85)break;if(high>.8||wide>.85)o.camera.fov=Math.min(100,o.camera.fov+2);if(low<floorLimit)pose.target.y-=.08;}
    if(state.action&&!o.reduced&&cinematicFrom){
     const a=state.action,cue=actionCue(a),destination=a.kind==='move'?cells.get(a.path[a.path.length-1]):undefined;
     const target=destination?new THREE.Vector3(destination.x,destination.y,destination.z):a.target==='enemy'?o.khadroot.root.position.clone():home[a.target].clone();
     const forward=target.clone().sub(home[a.kin]);forward.y=0;if(forward.lengthSq()<.01)forward.copy(o.khadroot.root.position).sub(home[a.kin]).setY(0);if(forward.lengthSq()<.01)forward.set(0,0,-1);forward.normalize();
     const side=new THREE.Vector3(-forward.z,0,forward.x).multiplyScalar(a.kin==='mochi'?-1:1),focus=target.clone().lerp(home[a.kin].clone().lerp(target,attackReach(cue.motion)),a.kind==='attack'?.3:0).add(new THREE.Vector3(0,a.target==='enemy'?1.25:.8,0)),distance=Math.max(1,.85/o.camera.aspect);
     const desired=(sign:number)=>focus.clone().addScaledVector(side,3.6*distance*sign).addScaledVector(forward,-4.5*distance).add(new THREE.Vector3(0,1.0*distance,0));
     const close=desired(1),nominal=close.distanceTo(focus);clearance?.(focus,close,.18,focus);
     if(close.distanceTo(focus)<nominal*.8){const alternate=desired(-1);clearance?.(focus,alternate,.18,focus);if(alternate.distanceTo(focus)>close.distanceTo(focus))close.copy(alternate);}
     if(close.distanceTo(focus)>=2.4){const returning=a.age>=cue.hit,basePosition=returning&&!manualCamera?o.camera.position:cinematicFrom.position,baseTarget=returning&&!manualCamera?pose.target:cinematicFrom.target,baseFov=returning&&!manualCamera?o.camera.fov:cinematicFrom.fov;
      o.camera.position.copy(basePosition).lerp(close,cue.weight);pose.target.copy(baseTarget).lerp(focus,cue.weight);o.camera.fov=THREE.MathUtils.lerp(baseFov,36,cue.weight);
     }else{o.camera.position.copy(cinematicFrom.position);pose.target.copy(cinematicFrom.target);o.camera.fov=cinematicFrom.fov;}
    }
    o.camera.lookAt(pose.target);cameraAim.copy(pose.target);o.camera.updateProjectionMatrix();
   }
   o.camera.updateMatrixWorld();positionWorldTargets();
   for(const card of destinations.querySelectorAll<HTMLElement>('[data-cell]')){const cell=cells.get(Number(card.dataset.cell));if(!cell)continue;const p=new THREE.Vector3(cell.x,cell.y+.05,cell.z).project(o.camera);card.style.left=(p.x+1)*innerWidth/2+'px';card.style.top=(1-p.y)*innerHeight/2+'px';card.hidden=p.z>1||Math.abs(p.x)>.96||Math.abs(p.y)>.82;}
   positionFoundation();return true;
  },
  update(time:number){const now=performance.now();let dt=Math.max(0,(now-lastReal)/1000);lastReal=now;clock=time;const show=o.enabled();if(show!==visible){if(show)dt=0;visible=show;root.hidden=!show;document.body.classList.toggle('woods-hand-board-on',show);if(!show){stop();gestures.clear();floor.visible=false;}else draw();}if(!visible||o.paused()){stop();return;}if(o.hero.parent&&mochi.parent!==o.hero.parent)o.hero.parent.add(mochi);mochi.visible=visible;
   // Keep cinematic beats visible even when a render/shader frame hitches; explicit Skip still resolves immediately.
   const previous=state,step=state.action?Math.min(dt,.1):dt;state=advance(state,step);reactions(previous);if(previous.launch==='countdown'&&state.launch==='active'){const go=node('div','cv2-go','Go');go.setAttribute('role','status');root.append(go);setTimeout(()=>go.remove(),o.reduced?350:500);}
   if(previous.haste?.tier!==state.haste?.tier||previous.launch!==state.launch||previous.phase!==state.phase||previous.action?.id!==state.action?.id||previous.action?.hit!==state.action?.hit||previous.battle.turn!==state.battle.turn||previous.battle.result!==state.battle.result||previous.active!==state.active||previous.serial!==state.serial)draw();else updateClock();updateStart();
   moveActors();effects.update(step*timeScale(state),o.reduced);if(now-lastSave>1000){save();lastSave=now;}
  },
  get state(){return state;},get diagnostics(){return {variant:'combatv2',...state,selectedAbility:selected,fieldVisible:floor.visible,cinematic:state.action?{...actionCue(state.action),scale:timeScale(state)}:null,camera:{manual:manualCamera,fov:o.camera.fov,position:o.camera.position.toArray(),target:cameraAim.toArray(),distance:o.camera.position.distanceTo(cameraAim)}};},
  dispose(){disposed=true;stop();save();abort.abort();root.remove();mochi.removeFromParent();rig?.dispose();library?.dispose();mochiLow.dispose();mochiHigh.dispose();floor.removeFromParent();for(const m of floor.children){if(m instanceof THREE.Mesh)m.geometry.dispose();}floorMaterials.forEach(m=>m.dispose());effects.dispose();document.querySelectorAll('.cv2-flight').forEach(e=>e.remove());document.body.classList.remove('woods-hand-board-on');},
 };
}
