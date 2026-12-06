import {describe,it,expect} from 'vitest';
import {PARTY,TURN,HASTE,dealCombatV2 as createDeal,startCombat,receipt,requestReceipt,bank,tactical,leaveTactical,commitAbility,commitMove,route,moveCost,moveDeal,advance as advanceReal,endTurn,timeScale,actionCue,canReceipt,bestReceipt,type CombatV2,type Cell} from './combatV2Rules';
// Existing sequencing assertions use original timeline seconds; real-time pacing is checked separately.
const advance=(s:CombatV2,seconds:number)=>advanceReal(s,seconds*(s.action?3:1));
const dealCombatV2=(...args:Parameters<typeof createDeal>)=>advance(startCombat(createDeal(...args)),3);
const earned=(n=3)=>{let s=dealCombatV2(17);for(let i=0;i<n;i++){s.grids.hero[0]=s.foundation%13+1;s=receipt(s,'hero',0);}return s;};
const field:Cell[]=Array.from({length:8},(_,id)=>({id,x:id*2,y:0,z:0,neighbors:[id-1,id+1].filter(n=>n>=0&&n<8)}));
describe('timed tactical combat v2',()=>{
 it('keeps five petals supplied and changes only the chosen slot across seeded runs',()=>{
  for(let seed=1;seed<=40;seed++){let s=dealCombatV2(seed);for(let i=0;i<100;i++){
   const moves=PARTY.flatMap(kin=>s.grids[kin].map((_,slot)=>({kin,slot}))).filter(m=>canReceipt(s,m.kin,m.slot));expect(moves.length).toBeGreaterThan(0);
   const m=moves[i%moves.length],before=structuredClone(s),rank=s.grids[m.kin][m.slot];s=receipt({...s,active:null},m.kin,m.slot);expect(s.foundation).toBe(rank);expect(s.grids.hero).toHaveLength(3);expect(s.grids.mochi).toHaveLength(2);
   for(const kin of PARTY)for(let slot=0;slot<s.grids[kin].length;slot++)if(kin!==m.kin||slot!==m.slot)expect(s.grids[kin][slot]).toBe(before.grids[kin][slot]);
   if(i%10===0)s=JSON.parse(JSON.stringify(s));
  }}
 });
 it('rescues only the incoming petal when all other matches dry up',()=>{
  let s=dealCombatV2(17);s.foundation=7;s.grids={hero:[8,3,3],mochi:[3,3]};const next=receipt(s,'hero',0);expect(canReceipt(next,'hero',0)).toBe(true);expect(next.grids.hero.slice(1)).toEqual([3,3]);expect(next.grids.mochi).toEqual([3,3]);expect(next.streakAP).toBe(1);expect(next.pressure.hero).toBe(0);
 });
 it('plays abilities at one-third speed with a longer near-impact hold',()=>{
  const cast=commitAbility(tactical(earned(3)),'attack','enemy');
  const hold=advanceReal(cast,.9);expect(hold.phase).toBe('emphasis');expect(timeScale(hold)).toBe(.005);expect(hold.battle.khadroot.hp).toBe(60);
  const release=advanceReal(cast,1.5);expect(release.phase).toBe('release');expect(release.battle.khadroot.hp).toBe(60);
  expect(advanceReal(cast,1.7).battle.khadroot.hp).toBe(57);
  expect(advanceReal(cast,2.5).action).not.toBeNull();expect(advanceReal(cast,2.56).action).toBeNull();
 });
 it('nearly freezes before contact, then releases time before applying damage exactly once',()=>{
  const committed=commitAbility(tactical(earned(3)),'attack','enemy');
  const hold=advance(committed,.3);expect(hold.phase).toBe('emphasis');expect(timeScale(hold)).toBe(.005);expect(hold.battle.khadroot.hp).toBe(60);expect(actionCue(hold.action!).weight).toBe(1);
  const released=advance(committed,.5);expect(released.phase).toBe('release');expect(timeScale(released)).toBe(1);expect(released.battle.khadroot.hp).toBe(60);
  const cue=actionCue(released.action!);expect(cue.hit-cue.releaseAt).toBeCloseTo(.07);expect(cue.motion).toBeGreaterThan(actionCue(hold.action!).motion);
  const hit=advance(released,.07);expect(hit.battle.khadroot.hp).toBe(57);expect(advance(hit,.5).battle.khadroot.hp).toBe(57);
 });
 it('releases into Haste speed and applies the same pre-impact cue to Haste and Move',()=>{
  for(const kind of ['haste1','move'] as const){let s=tactical(dealCombatV2(17,field,{hero:0,mochi:7}));s.ap.hero=3;s.haste={tier:2,left:8};
   const committed=kind==='move'?commitMove(s,3):commitAbility(s,'haste1','hero');const cue=actionCue(committed.action!);
   const hold=advance(committed,(cue.holdStart+cue.releaseAt)/2);expect(timeScale(hold)).toBe(.005);expect(hold.lastImpact).toBeNull();
   const released=advance(committed,(cue.releaseAt+cue.hit)/2);expect(released.phase).toBe('release');expect(timeScale(released)).toBe(.4);expect(released.lastImpact).toBeNull();
  }
 });
 it('waits for Start Combat without advancing time or allowing tactical/receipt input',()=>{
  const s=createDeal(17);expect(s.launch).toBe('ready');expect(advance(s,40)).toBe(s);expect(tactical(s)).toBe(s);expect(endTurn(s)).toBe(s);expect(canReceipt(s,'hero',0)).toBe(false);expect(s.time).toBe(20);
 });
 it('holds the clock and ranks through exactly three countdown seconds, then enables play',()=>{
  const s=startCombat(createDeal(17));expect(s.launch).toBe('countdown');expect(startCombat(s)).toBe(s);
  const midway=advance(s,1.25);expect(midway.countdown).toBeCloseTo(1.75);expect(midway.time).toBe(20);expect(midway.grids).toEqual(s.grids);expect(midway.foundation).toBe(s.foundation);expect(canReceipt(midway,'hero',0)).toBe(false);
  const go=advance(midway,1.75);expect(go.launch).toBe('active');expect(go.time).toBeCloseTo(20);expect(advance(s,3.5).time).toBeCloseTo(19.5);
 });
 it('carries deliberately banked AP between turns instead of spending it automatically',()=>{
  let s=tactical(earned(5));s.time=.01;const after=advance(s,1);expect(after.ap.hero).toBe(5);expect(after.battle.khadroot.hp).toBe(60);expect(after.battle.turn).toBe(2);
 });
 it('restores a pending impact without duplicating committed damage after reload',()=>{
  const pending=commitAbility(tactical(earned(4)),'attack','enemy');const hit=advance(pending,.6),restored=JSON.parse(JSON.stringify(hit));
  const finished=advance(restored,1);expect(finished.battle.khadroot.hp).toBe(56);expect(finished.lastImpact?.id).toBe(pending.action?.id);expect(finished.ap.hero).toBe(0);
 });
 it('opens with a matching petal for both party members',()=>{for(let seed=1;seed<=26;seed++)for(const kin of PARTY)expect(canReceipt(dealCombatV2(seed),kin,0)).toBe(true);});
 it('stores receipts without damaging, banks once, caps AP/refunds, and leaves input immutable',()=>{
  let s=earned(20),before=structuredClone(s);s.time=10;const n=bank(s);expect(s.battle.khadroot.hp).toBe(60);expect(n.ap.hero).toBe(12);expect(n.time).toBe(11.6);expect(n.streak).toBe(0);expect(bank(n)).toBe(n);expect(s.streak).toBe(before.streak);
 });
 it('automatically banks and attacks on relay, then starts the reserved teammate sequence',()=>{
  const s=earned(3);s.grids.mochi[0]=s.foundation%13+1;const incoming=s.grids.mochi[0],n=requestReceipt(s,'mochi',0);
  expect(n.action?.kind).toBe('attack');expect(n.action?.kin).toBe('hero');expect(n.action?.spent).toBe(3);expect(n.battle.khadroot.hp).toBe(60);
  const after=advance(n,1);expect(after.battle.khadroot.hp).toBe(57);expect(after.active).toBe('mochi');expect(after.foundation).toBe(incoming);expect(after.streak).toBe(1);
 });
 it('always presents the banking owner, even if another member badge was clicked',()=>{
  const s=earned(3),banked=bank(s);expect(banked.phase).toBe('tactical');expect(banked.actor).toBe('hero');
  const selected=tactical(s,'mochi');expect(selected.actor).toBe('hero');expect(selected.ap.hero).toBe(3);expect(tactical(selected,'mochi').actor).toBe('mochi');
 });
 it('allows deliberate tactical banking and Haste instead of automatic relay',()=>{
  const s=tactical(earned(3)),after=advance(commitAbility(s,'haste1','hero'),1);expect(after.battle.khadroot.hp).toBe(60);expect(after.haste?.tier).toBe(1);
 });
 it('leaves explicit tactical mode while retaining banked AP and future cards',()=>{
  const s=tactical(earned(3)),after=leaveTactical(s);expect(after.ap.hero).toBe(3);expect(after.grids).toEqual(s.grids);expect(after.phase).toBe('play');
 });
 it('rejects illegal handoffs and conceals receipt interactions in tactical mode',()=>{
  let s=earned(3);s.grids.mochi[0]=(s.foundation+5)%13+1;expect(requestReceipt(s,'mochi',0)).toBe(s);s=tactical(s);expect(s.ap.hero).toBe(3);expect(canReceipt(s,'hero',0)).toBe(false);expect(receipt(s,'hero',0)).toBe(s);expect(timeScale(s)).toBe(.1);
  const after=advance(s,5);expect(s.time-after.time).toBeCloseTo(.5,5);expect(leaveTactical(after).phase).toBe('play');
 });
 it('uses personal AP, Haste cost curves, real-time durations and strongest-only slowdown',()=>{
  HASTE.forEach((spec,index)=>{let s=tactical(earned(spec.cost));s.time=10;const cast=commitAbility(s,('haste'+(index+1)) as 'haste1','mochi');expect(cast.ap.hero).toBe(0);expect(cast.ap.mochi).toBe(0);expect(cast.phase).toBe('prepare');expect(timeScale(cast)).toBe(1);
   const hit=advance(cast,.56);expect(hit.haste?.tier).toBe(index+1);expect(hit.time).toBeGreaterThan(9+spec.refund);const finished=advance(hit,.3);expect(timeScale(finished)).toBe(spec.speed);const tacticalAgain=tactical(finished);expect(timeScale(tacticalAgain)).toBe(.1);expect(advance(tacticalAgain,spec.seconds+.1).haste).toBeNull();
  });
  const poor=tactical(earned(2));expect(commitAbility(poor,'haste1','hero')).toBe(poor);const mochi={...tactical(tactical(earned(3)),'mochi'),ap:{hero:3,mochi:12}};expect(commitAbility(mochi,'haste1','hero')).toBe(mochi);
 });
 it('applies increasing stagger, breaks at the threshold, and skips the next enemy strike',()=>{
  const small=advance(commitAbility(tactical(earned(3)),'attack','enemy'),.6),large=advance(commitAbility(tactical(earned(8)),'attack','enemy'),.9);
  expect(small.battle.khadroot.stagger).toBe(4);expect(large.battle.khadroot.staggered).toBe(true);expect(large.battle.khadroot.stagger).toBe(15);
  const after=endTurn(large);expect(after.battle.kin.hero.hp).toBe(20);expect(after.battle.khadroot.staggered).toBe(false);expect(after.battle.events[0].type).toBe('recover');
 });
 it('cashes out on timeout before the enemy acts, preserving unspent personal AP',()=>{
  let s=earned(3);s.time=.01;s.ap.mochi=5;const action=advance(s,.02);expect(action.action?.kind).toBe('attack');expect(action.endRequested).toBe(true);
  const after=advance(action,1.6);expect(after.battle.khadroot.hp).toBe(57);expect(after.battle.kin.hero.hp).toBe(16);expect(after.ap.mochi).toBe(5);expect(after.battle.turn).toBe(2);expect(after.time).toBeLessThanOrEqual(20);
 });
 it('previews the exact arrival deal without changing cards, AP, or time',()=>{
  const s=tactical(dealCombatV2(17,field,{hero:0,mochi:7})),before=structuredClone(s),preview=moveDeal(s,'hero',3);
  expect(preview).toHaveLength(3);expect(s).toEqual(before);const arrived=advance(commitMove(s,3),1.2);expect(arrived.grids.hero).toEqual(preview);
 });
 it('moves one member along a valid route, charges time and refreshes only their deal',()=>{
  let s=tactical(dealCombatV2(17,field,{hero:0,mochi:7}));const path=route(s,'hero',3)!;expect(path).toEqual([0,1,2,3]);expect(moveCost(s,path)).toBeCloseTo(3.6);
  const n=commitMove(s,3);expect(n.ap.hero).toBe(0);expect(n.time).toBeCloseTo(16.4);expect(n.positions.hero).toBe(0);const after=advance(n,1.2);expect(after.positions).toEqual({hero:3,mochi:7});expect(after.grids.mochi).toEqual(s.grids.mochi);expect(after.visits.hero).toBe(1);
  expect(commitMove(s,7)).toBe(s);const blocked={...s,field:field.map(c=>({...c,neighbors:c.id===1?[]:c.neighbors}))};expect(route(blocked,'hero',3)).toBeNull();
 });
 it('halves movement charges under Haste III and finishes committed movement even at zero time',()=>{
  let s=tactical(dealCombatV2(17,field,{hero:0,mochi:7}));s.haste={tier:3,left:8};expect(moveCost(s,route(s,'hero',3)!)).toBeCloseTo(1.8);s.time=.5;const move=commitMove(s,3);expect(move.time).toBe(0);const after=advance(move,1.7);expect(after.positions.hero).toBe(3);expect(after.battle.kin.hero.hp).toBe(16);
 });
 it('finishes lethal impact once and prefers same-member receipts for Ctrl',()=>{
  let s=earned(3);s.grids.hero[0]=s.foundation%13+1;const move=bestReceipt(s)!;expect(move.kin).toBe('hero');s=tactical(s);s.battle.khadroot.hp=2;const hit=advance(commitAbility(s,'attack','enemy'),2);expect(hit.battle.result).toBe('won');expect(hit.action).toBeNull();expect(advance(hit,5)).toBe(hit);
 });
});
