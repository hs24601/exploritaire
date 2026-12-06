import {HAND_BOARD_RULES,dealHandBoard,legalOn,type HandBoardState,type KinId} from './woodsHandBoard';
export const PARTY=['hero','mochi'] as const;
export const GRID_SIZE=3;
export const TURN={seconds:20,apCap:12,refundPerReceipt:.4,maxBankRefund:4,tacticalSpeed:.1,moveSeconds:1.2};
export const HASTE=[{cost:3,speed:.5,seconds:6,refund:0,move:1},{cost:5,speed:.4,seconds:8,refund:0,move:1},{cost:8,speed:.3,seconds:8,refund:2,move:.5},{cost:12,speed:.25,seconds:10,refund:3,move:.5}] as const;
export type Cell={id:number;x:number;y:number;z:number;neighbors:number[]};
export type Phase='play'|'tactical'|'prepare'|'emphasis'|'release'|'recover'|'enemy';
export type Ability='attack'|'move'|'haste1'|'haste2'|'haste3'|'haste4';
export type Follow={kin:KinId;slot:number;rank:number};
export type Action={id:number;kind:Ability;kin:KinId;target:KinId|'enemy';spent:number;bonus?:number;age:number;hit:boolean;path:number[];follow?:Follow};
export type CombatV2={version:2;bloom?:boolean;launch:'ready'|'countdown'|'active';countdown:number;battle:HandBoardState;foundation:number;grids:Record<KinId,number[]>;fork:number[];pressure:Record<KinId,number>;streakAP:number;receipts:Record<KinId,number>;serial:number;ap:Record<KinId,number>;active:KinId|null;streak:number;time:number;phase:Phase;actor:KinId;pendingFollow:Follow|null;haste:{tier:number;left:number}|null;positions:Record<KinId,number>;visits:Record<KinId,number>;field:Cell[];action:Action|null;actionSerial:number;endRequested:boolean;lastImpact:{id:number;kind:Ability;kin:KinId;target:KinId|'enemy';damage:number;stagger:number;broken:boolean}|null};
const rules={...HAND_BOARD_RULES,supply:'board' as const,columns:0,handSize:0};
// Bloom uses five stable petal slots, three Hero and two Mochi.
export const threadOwner=(s:CombatV2)=>s.active??s.actor;
export function threadRanks(s:CombatV2,kin:KinId,slot:number){return slot>=0&&slot<s.grids[kin].length?[s.grids[kin][slot]]:[];}
export function slotOpen(s:CombatV2,kin:KinId,slot:number){return threadRanks(s,kin,slot).length===1;}
const wrapRank=(rank:number)=>(rank+12)%13+1;
function opening(seed:number,foundation:number){let x=seed|0;const cards=Array.from({length:GRID_SIZE},()=>{x=Math.imul(x,1664525)+1013904223|0;return (x>>>0)%13+1;});cards[0]=wrapRank(foundation+(seed%2?-1:1));return cards;}
function growThread(n:CombatV2,kin:KinId,slot:number){
 const x=(Math.imul(n.battle.seed+n.serial*719+n.positions[kin]*31,1664525)+1013904223)>>>0;
 n.grids[kin][slot]=x%5<2?wrapRank(n.foundation+(x%2?1:-1)):(x>>>8)%13+1;
 // Rescue only the incoming card; never rewrite an existing visible petal.
 if(!PARTY.some(member=>n.battle.kin[member].hp>0&&n.grids[member].some(rank=>legalOn(rank,n.foundation))))n.grids[kin][slot]=wrapRank(n.foundation+(x%2?1:-1));
}
export function threadDeal(seed:number,foundation:number){return {hero:opening(seed,foundation),mochi:opening(seed+38,foundation).slice(0,2)};}

export function dealCombatV2(seed:number,field:Cell[]=[],positions:Record<KinId,number>={hero:0,mochi:1}):CombatV2{const foundation=(seed>>>0)%13+1;return {version:2,bloom:true,launch:'ready',countdown:3,battle:dealHandBoard(seed,rules),foundation,grids:threadDeal(seed,foundation),fork:opening(seed+71,foundation),pressure:{hero:0,mochi:0},streakAP:0,receipts:{hero:0,mochi:0},serial:0,ap:{hero:0,mochi:0},active:null,streak:0,time:TURN.seconds,phase:'play',actor:'hero',pendingFollow:null,haste:null,positions:{...positions},visits:{hero:0,mochi:0},field,action:null,actionSerial:0,endRequested:false,lastImpact:null};}
export function startCombat(s:CombatV2):CombatV2{return s.launch==='ready'&&!s.battle.result?{...s,launch:'countdown',countdown:3}:s;}
function clone(s:CombatV2):CombatV2{return {...s,battle:structuredClone(s.battle),grids:{hero:[...s.grids.hero],mochi:[...s.grids.mochi]},fork:[...s.fork],pressure:{...s.pressure},receipts:{...s.receipts},ap:{...s.ap},positions:{...s.positions},visits:{...s.visits},haste:s.haste&&{...s.haste},action:s.action&&{...s.action,path:[...s.action.path]}};}
export function canReceipt(s:CombatV2,kin:KinId,slot:number){return s.launch==='active'&&!s.battle.result&&s.time>0&&s.phase==='play'&&s.battle.kin[kin].hp>0&&Number.isInteger(slot)&&slot>=0&&slot<GRID_SIZE&&slotOpen(s,kin,slot)&&legalOn(threadRanks(s,kin,slot)[0],s.foundation);}
export function receipt(s:CombatV2,kin:KinId,slot:number):CombatV2{
 if(!canReceipt(s,kin,slot)||(s.active&&s.active!==kin))return s;
 const n=clone(s);n.foundation=threadRanks(n,kin,slot)[0];n.receipts[kin]++;n.streak++;n.active=kin;n.actor=kin;n.serial++;
 n.streakAP++;growThread(n,kin,slot);return n;
}
export function bank(s:CombatV2):CombatV2{
 if(s.launch!=='active'||s.battle.result||!s.active||!s.streak)return s;
 const n=clone(s),kin=n.active!;n.ap[kin]=Math.min(TURN.apCap,n.ap[kin]+n.streakAP);n.time=Math.min(TURN.seconds,n.time+Math.min(TURN.maxBankRefund,Math.min(n.streak,4)*TURN.refundPerReceipt));n.actor=kin;n.phase='tactical';n.active=null;n.streak=0;n.streakAP=0;return n;
}
export function tactical(s:CombatV2,kin:KinId=s.actor):CombatV2{if(s.launch!=='active'||s.battle.result||s.action||!['play','tactical'].includes(s.phase)||s.battle.kin[kin].hp<=0)return s;const banked=bank(s);return {...banked,phase:'tactical',actor:banked!==s?banked.actor:kin};}
export function leaveTactical(s:CombatV2):CombatV2{return s.phase==='tactical'?{...s,phase:'play',pendingFollow:null}:s;}
export function timeScale(s:CombatV2){if(s.launch!=='active')return 1;const speed=s.phase==='tactical'?TURN.tacticalSpeed:s.action&&actionCue(s.action).phase==='emphasis'?.005:1;return Math.min(speed,s.haste?HASTE[s.haste.tier-1].speed:1);}
function action(n:CombatV2,kind:Ability,kin:KinId,target:KinId|'enemy',spent:number,path:number[]=[],follow?:Follow){n.ap[kin]-=spent;n.action={id:++n.actionSerial,kind,kin,target,spent,bonus:kind==='attack'?n.pressure[kin]:0,age:0,hit:false,path,follow:follow??n.pendingFollow??undefined};if(kind==='attack')n.pressure[kin]=0;n.pendingFollow=null;n.phase='prepare';return n;}
export function canAbility(s:CombatV2,kind:Ability,kin:KinId=s.actor){if(s.launch!=='active'||s.battle.result||s.phase!=='tactical'||s.action||s.battle.kin[kin].hp<=0)return false;if(kind==='move')return true;if(kind==='attack')return s.ap[kin]>0||s.pressure[kin]>0;const tier=Number(kind.slice(-1));return kin==='hero'&&tier>=1&&tier<=4&&s.ap.hero>=HASTE[tier-1].cost;}
export function commitAbility(s:CombatV2,kind:Exclude<Ability,'move'>,target:KinId|'enemy'):CombatV2{
 if(!canAbility(s,kind))return s;
 if(kind==='attack'&&target!=='enemy'||kind!=='attack'&&(target==='enemy'||s.battle.kin[target].hp<=0))return s;
 const n=clone(s),cost=kind==='attack'?n.ap[n.actor]:HASTE[Number(kind.slice(-1))-1].cost;return action(n,kind,n.actor,target,cost);
}
/** Relay banks and attacks automatically; explicit tactical banking still offers ability selection. */
export function requestReceipt(s:CombatV2,kin:KinId,slot:number):CombatV2{
 if(!canReceipt(s,kin,slot))return s;
 if(!s.active||s.active===kin)return receipt(s,kin,slot);
 const n=clone(bank(s));n.pendingFollow={kin,slot,rank:threadRanks(s,kin,slot)[0]};return commitAbility(n,'attack','enemy');
}
export function route(s:CombatV2,kin:KinId,destination:number):number[]|null{
 const start=s.positions[kin],occupied=s.positions[kin==='hero'?'mochi':'hero'];if(destination===start||destination===occupied)return null;
 const cells=new Map(s.field.map(c=>[c.id,c]));if(!cells.has(start)||!cells.has(destination))return null;
 const queue=[start],previous=new Map<number,number|null>([[start,null]]);
 for(let i=0;i<queue.length;i++){const id=queue[i];if(id===destination){const path:number[]=[];let cursor:number|null=id;while(cursor!==null){path.unshift(cursor);cursor=previous.get(cursor)!;}return path;}
  for(const next of cells.get(id)!.neighbors)if(next!==occupied&&cells.has(next)&&!previous.has(next)){previous.set(next,id);queue.push(next);}}
 return null;
}
export function moveCost(s:CombatV2,path:number[]){return Math.max(0,path.length-1)*TURN.moveSeconds*(s.haste?HASTE[s.haste.tier-1].move:1);}
/** Preview and arrival share the same seeded deal; scouting must show what will actually be dealt. */
export function moveDeal(s:CombatV2,kin:KinId,destination:number){return opening(s.battle.seed+destination*137+(s.visits[kin]+1)*31,s.foundation).slice(0,kin==='hero'?3:2);}
export function commitMove(s:CombatV2,destination:number):CombatV2{
 if(!canAbility(s,'move'))return s;const path=route(s,s.actor,destination);if(!path)return s;
 const n=clone(s);n.time=Math.max(0,n.time-moveCost(n,path));if(!n.time)n.endRequested=true;return action(n,'move',n.actor,n.actor,0,path);
}
function enemy(n:CombatV2){n.phase='enemy';n.time=TURN.seconds;n.action=null;n.pendingFollow=null;n.active=null;n.streak=0;n.endRequested=false;
 const k=n.battle.khadroot;n.battle.events=[];
 if(k.staggered){k.staggered=false;k.stagger=0;n.battle.events.push({type:'recover'});}
 else{const kin=PARTY.find(id=>id===n.battle.nextTarget&&n.battle.kin[id].hp>0)??PARTY.find(id=>n.battle.kin[id].hp>0);if(kin){n.battle.kin[kin].hp=Math.max(0,n.battle.kin[kin].hp-k.strike);n.battle.events.push({type:'strike',kin,damage:k.strike});n.battle.nextTarget=kin==='hero'?'mochi':'hero';}}
 if(PARTY.every(kin=>n.battle.kin[kin].hp===0))n.battle.result='lost';
 return n;
}
export function endTurn(s:CombatV2):CombatV2{
 if(s.launch!=='active'||s.battle.result||s.phase==='enemy')return s;
 if(s.action)return {...s,endRequested:true};
 const kin=s.active&&s.streak>0?s.active:null,n=clone(bank(s));n.endRequested=true;
 return kin?action(n,'attack',kin,'enemy',n.ap[kin]):enemy(n);
}
function impact(n:CombatV2){const a=n.action!;if(a.hit)return;a.hit=true;let damage=0,stagger=0,broken=false;
 if(a.kind==='attack'){damage=a.spent;stagger=Math.round(a.spent*(1+.15*Math.max(0,a.spent-1)))+(a.bonus??0);const k=n.battle.khadroot;k.hp=Math.max(0,k.hp-damage);if(!k.staggered){k.stagger=Math.min(k.staggerMax,k.stagger+stagger);if(k.stagger>=k.staggerMax){k.staggered=true;k.cast=null;broken=true;}}if(!k.hp)n.battle.result='won';}
 else if(a.kind==='move'){const destination=a.path[a.path.length-1];n.grids[a.kin]=moveDeal(n,a.kin,destination);if(a.kin===threadOwner(n))n.fork=opening(n.battle.seed+destination*71,n.foundation);n.positions[a.kin]=destination;n.visits[a.kin]++;if(a.follow?.kin===a.kin)delete a.follow;}
 else{const tier=Number(a.kind.slice(-1)),spec=HASTE[tier-1];n.haste={tier,left:spec.seconds};n.time=Math.min(TURN.seconds,n.time+spec.refund);}
 n.lastImpact={id:a.id,kind:a.kind,kin:a.kin,target:a.target,damage,stagger,broken};
}
export const ACTION_SPEED=1/3;
export const actionDuration=(a:Action)=>a.kind==='move'?Math.min(2,.55+(a.path.length-1)*.1):.85;
const smoothCue=(value:number)=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
/** Hold just short of contact, restore ordinary/Haste time 210 real ms before the hit (the timeline runs at one-third speed), then recover. */
export function actionCue(a:Action){
 const duration=actionDuration(a),hit=duration-.3,holdStart=Math.max(.08,hit-.38),releaseAt=hit-.07,cameraStart=Math.max(0,holdStart-.18);
 const phase:Phase=a.age<holdStart?'prepare':a.age<releaseAt?'emphasis':a.age<hit?'release':'recover';
 const weight=a.age<hit?smoothCue((a.age-cameraStart)/Math.max(.01,holdStart-cameraStart)):1-smoothCue((a.age-hit)/.3);
 const motion=a.age<holdStart?.9*smoothCue(a.age/holdStart):a.age<releaseAt?.9+.01*(a.age-holdStart)/Math.max(.01,releaseAt-holdStart):a.age<hit?.91+.09*Math.pow((a.age-releaseAt)/.07,2):1;
 return {duration,hit,holdStart,releaseAt,phase,weight,motion};
}
/** Real active seconds. Rules own impact and completion, so skip/reload/frame size cannot duplicate damage. */
export function advance(s:CombatV2,seconds:number):CombatV2{
 if(s.launch==='ready'||s.battle.result&&!s.action||seconds<=0||!Number.isFinite(seconds))return s;const n=clone(s);
 let elapsed=Math.min(seconds,120);
 if(n.launch==='countdown'){const spent=Math.min(n.countdown,elapsed);n.countdown=Math.max(0,n.countdown-spent);elapsed-=spent;if(n.countdown>1e-8)return n;n.countdown=0;n.launch='active';}
 for(let remaining=elapsed;remaining>1e-8&&(!n.battle.result||!!n.action);){const dt=Math.min(.025,remaining);remaining-=dt;
  if(n.haste){n.haste.left=Math.max(0,n.haste.left-dt);if(!n.haste.left)n.haste=null;}
  if(n.phase==='enemy'){n.time+=dt;if(n.time>=TURN.seconds+.7){n.battle.turn++;n.time=TURN.seconds;n.phase='play';n.grids=threadDeal(n.battle.seed+n.battle.turn*31,n.foundation);n.fork=opening(n.battle.seed+n.battle.turn*71,n.foundation);}continue;}
  n.time=Math.max(0,n.time-dt*timeScale(n));
  if(n.action){const a=n.action;a.age+=dt*ACTION_SPEED;const cue=actionCue(a),duration=cue.duration,hit=cue.hit;
   n.phase=cue.phase;
   if(a.age>=hit&&!a.hit)impact(n);
   if(!n.time)n.endRequested=true;
   if(a.age>=duration){const follow=a.follow;n.action=null;if(n.battle.result){n.phase='play';}else if(n.endRequested){enemy(n);n.time=TURN.seconds;}else{n.phase='play';if(follow&&threadRanks(n,follow.kin,follow.slot)[0]===follow.rank&&canReceipt(n,follow.kin,follow.slot)){const r=receipt(n,follow.kin,follow.slot);Object.assign(n,r);}}}
  }else if(!n.time){Object.assign(n,endTurn(n));}
 }
 return n;
}
/** Prefer longer same-member runs; only consider a handoff when that member has no legal receipt. */
export function bestReceipt(s:CombatV2){
 const available=(kin:KinId)=>Array.from({length:GRID_SIZE},(_,slot)=>({kin,slot})).filter(m=>canReceipt(s,m.kin,m.slot));
 const order=s.active&&available(s.active).length?[s.active]:[...PARTY];let best:{kin:KinId;slot:number}|null=null,bestLength=-1,budget=180;
 function length(current:CombatV2,kin:KinId,depth:number):number{if(depth>=4||--budget<=0)return depth;let value=depth;for(const m of availableFor(current,kin)){value=Math.max(value,length(receipt(current,kin,m),kin,depth+1));if(value>=4)break;}return value;}
 function availableFor(current:CombatV2,kin:KinId){return Array.from({length:GRID_SIZE},(_,i)=>i).filter(i=>canReceipt(current,kin,i));}
 for(const kin of order)for(const move of available(kin)){const probe=s.active&&s.active!==kin?{...s,active:null,streak:0}:s;const score=length(receipt(probe,kin,move.slot),kin,1);if(score>bestLength){best=move;bestLength=score;}}
 return best;
}
