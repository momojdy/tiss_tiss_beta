// Presentation only: the pull policy continues to own both action thresholds.
export const HOME_PULL_CURVE_DEPTH=18;
export const HOME_PULL_COLORS=['#35213E','#49213F','#64264C'] as const;
export function homePullPanelGeometry(reveal:number,full:number,header:number,reduced=false){
 'worklet';
 const shown=reveal>0?Math.min(full,header+reveal):0;
 const progress=Math.max(0,Math.min(1,reveal/Math.max(1,full-header)));
 const opening=Math.max(0,Math.min(1,(progress-.35)/.65));
 const previewScale=reduced?1:.76+.24*opening;
 const previewOpacity=.44+.56*opening;
 const depth=Math.min(shown,HOME_PULL_CURVE_DEPTH*Math.min(1,Math.max(0,(full-shown)/72)));
 return {shown,depth,previewScale,previewOpacity,previewShift:reduced?0:-(full*(1-previewScale))/2+12*(1-opening),indicatorShift:-Math.max(12,shown*.18)};
}
