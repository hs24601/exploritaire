/** Shared cinematic clock: no damage or effect starts during the sky reveal. */
export const METEOR_CAST_TIMING = { pan: 1.2, reveal: .75, impact: .55, settle: .4 } as const;
export function meteorCastDuration(flightDuration: number, reduced = false) {
 const {pan,reveal,impact,settle}=METEOR_CAST_TIMING;
 return reduced?impact:pan+reveal+flightDuration+impact+settle;
}
export function meteorCastFrame(age:number,flightDuration:number,reduced=false){
 const {pan,reveal,impact,settle}=METEOR_CAST_TIMING;
 const launch=pan+reveal,t=reduced?1:Math.max(0,Math.min(1,(age-launch)/flightDuration)),impactAge=reduced?age:Math.max(0,age-launch-flightDuration);
 const stage=reduced?(age<impact?'impact':'done'):age<pan?'pan-up':age<launch?'constellation':t<1?'meteor':impactAge<impact?'impact':impactAge<impact+settle?'settle':'done';
 return {stage,pan:reduced?1:Math.min(1,age/pan),flight:t,impactAge,stars:reduced?0:stage==='pan-up'?Math.max(0,(age/pan-.35)/.65):stage==='constellation'?1:stage==='meteor'?Math.max(0,1-t*5):0};
}
