export const HOME_PULL_THRESHOLDS = { claim: 10, refresh: 64, hub: 156, top: 2, maxReveal: 126 } as const;
export type HomePullStage = 'idle'|'pulling'|'refreshArmed'|'hubArmed';
export type HomePullAction = 'none'|'refresh'|'hub';

export function homePullIntent(dx:number,dy:number,touches:number,offset:number,enabled:boolean):'wait'|'claim'|'reject'{
 'worklet';
 if(!enabled||touches!==1||!Number.isFinite(offset)||offset>HOME_PULL_THRESHOLDS.top||!Number.isFinite(dx)||!Number.isFinite(dy))return 'reject';
 if(dy<-6||Math.abs(dx)>HOME_PULL_THRESHOLDS.claim&&Math.abs(dx)>=Math.abs(dy)/1.2)return 'reject';
 return dy>=HOME_PULL_THRESHOLDS.claim&&dy>Math.abs(dx)*1.2?'claim':'wait';
}
export function homePullStage(distance:number):HomePullStage{
 'worklet';
 if(!Number.isFinite(distance)||distance<=0)return 'idle';
 if(distance>=HOME_PULL_THRESHOLDS.hub)return 'hubArmed';
 if(distance>=HOME_PULL_THRESHOLDS.refresh)return 'refreshArmed';
 return 'pulling';
}
export function homePullAction(distance:number,valid:boolean):HomePullAction{
 'worklet';
 if(!valid)return 'none';
 const stage=homePullStage(distance);
 return stage==='hubArmed'?'hub':stage==='refreshArmed'?'refresh':'none';
}
export function homePullReveal(distance:number){
 'worklet';
 return Number.isFinite(distance)?Math.min(HOME_PULL_THRESHOLDS.maxReveal,Math.max(0,distance)*.55):0;
}
