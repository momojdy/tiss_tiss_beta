/** Geometry for the illustrated address picker. Coordinates are canvas units, never GPS. */
export type PreviewMapPoint = {x:number; y:number};
export type PreviewMapCamera = {center:PreviewMapPoint; zoom:number};
export type PreviewMapViewport = {width:number; height:number};
export const MAP_WIDTH = 320;
export const MAP_HEIGHT = 480;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 5;
const clamp = (n:number, lo:number, hi:number) => Math.max(lo,Math.min(hi,n));
export const isPreviewMapPoint = (p:PreviewMapPoint | undefined | null):p is PreviewMapPoint =>
  !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x>=0 && p.x<=MAP_WIDTH && p.y>=0 && p.y<=MAP_HEIGHT;
export function mapViewportHeight(viewport:PreviewMapViewport) {
  return Math.max(1,viewport.height)*MAP_WIDTH/Math.max(1,viewport.width);
}
export function mapHeightLimits(available:number,width:number) {
  const max=Math.max(48,Math.min(420,available*0.64,available-116,Math.max(48,width*1.35)));
  return {min:Math.min(178,max),max};
}
export function mapHeightForProgress(progress:number,available:number,width:number) {
  const limits=mapHeightLimits(available,width);
  return limits.min+clamp(progress,0,1)*(limits.max-limits.min);
}
export function mapProgressForHeight(height:number,available:number,width:number) {
  const {min,max}=mapHeightLimits(available,width);
  return max>min?clamp((height-min)/(max-min),0,1):0;
}
export function constrainMapCamera(camera:PreviewMapCamera,viewport:PreviewMapViewport):PreviewMapCamera {
  const zoom=clamp(camera.zoom,MIN_ZOOM,MAX_ZOOM);
  const xHalf=Math.min(MAP_WIDTH/2,MAP_WIDTH/(2*zoom));
  const yHalf=Math.min(MAP_HEIGHT/2,mapViewportHeight(viewport)/(2*zoom));
  return {zoom,center:{x:clamp(camera.center.x,xHalf,MAP_WIDTH-xHalf),y:clamp(camera.center.y,yHalf,MAP_HEIGHT-yHalf)}};
}
export function mapPointAtScreen(camera:PreviewMapCamera,viewport:PreviewMapViewport,point:PreviewMapPoint):PreviewMapPoint {
  const scale=Math.max(1,viewport.width)/MAP_WIDTH*camera.zoom;
  return {x:clamp(camera.center.x+(point.x-viewport.width/2)/scale,0,MAP_WIDTH),y:clamp(camera.center.y+(point.y-viewport.height/2)/scale,0,MAP_HEIGHT)};
}
export function mapScreenForPoint(camera:PreviewMapCamera,viewport:PreviewMapViewport,point:PreviewMapPoint):PreviewMapPoint {
  const scale=Math.max(1,viewport.width)/MAP_WIDTH*camera.zoom;
  return {x:viewport.width/2+(point.x-camera.center.x)*scale,y:viewport.height/2+(point.y-camera.center.y)*scale};
}
export function panMapCamera(camera:PreviewMapCamera,viewport:PreviewMapViewport,dx:number,dy:number) {
  const scale=Math.max(1,viewport.width)/MAP_WIDTH*camera.zoom;
  return constrainMapCamera({...camera,center:{x:camera.center.x-dx/scale,y:camera.center.y-dy/scale}},viewport);
}
export function zoomMapAt(camera:PreviewMapCamera,viewport:PreviewMapViewport,nextZoom:number,anchor:PreviewMapPoint,at:PreviewMapPoint=anchor) {
  const world=mapPointAtScreen(camera,viewport,anchor);
  const zoom=clamp(nextZoom,MIN_ZOOM,MAX_ZOOM);
  const scale=Math.max(1,viewport.width)/MAP_WIDTH*zoom;
  return constrainMapCamera({zoom,center:{x:world.x-(at.x-viewport.width/2)/scale,y:world.y-(at.y-viewport.height/2)/scale}},viewport);
}
