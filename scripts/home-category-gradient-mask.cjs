'use strict';
// Offline pixel analysis for the existing category PNGs. No second PNG, network
// calls or decoding on the consumer UI thread. An unknown asset is not recolored.
// The source PNG is already flattened over white, with an opaque background circle.
const STOPS=[[255,255,254],[155,155,155],[219,135,219]],OPACITY=.23;
const REVISION='7843e8b8218ed33e3f9e6d166896735df9162131';
const ASSET_BASE='https://raw.githubusercontent.com/momojdy/tiss_icons_assets/'+REVISION+'/';
const NAMES=['Goodies.PNG','Woulib.PNG','Services.PNG','Globiz.PNG','Konsoliss.PNG','stays.PNG','Flyz.PNG','Habita.PNG','Rideza%20.PNG','Frenzies.PNG','Arts_lits.PNG','Streamz.PNG','Gatherz.PNG','Glowz.PNG','Prezo%20.PNG','Topup.PNG','Deals.PNG','Bidz.PNG','Lutz.PNG','More.PNG'];
function decodeRGBA(bytes,inflate){
 const read=i=>bytes[i]*16777216+bytes[i+1]*65536+bytes[i+2]*256+bytes[i+3];
 const w=read(16),h=read(20);
 if(bytes[0]!==137||bytes[1]!==80||bytes[24]!==8||bytes[25]!==6||bytes[28]!==0||w!==500||h!==500)throw Error('Unsupported category PNG: expected 500x500 RGBA8 noninterlaced');
 const parts=[];let size=0;
 for(let i=8;i+12<=bytes.length;){const n=read(i),kind=String.fromCharCode(...bytes.slice(i+4,i+8));if(i+n+12>bytes.length)throw Error('Invalid PNG chunk');if(kind==='IDAT'){parts.push(bytes.slice(i+8,i+8+n));size+=n;}i+=n+12;}
 const compressed=new Uint8Array(size);let off=0;for(const part of parts){compressed.set(part,off);off+=part.length;}
 const stride=w*4,raw=inflate(compressed),data=new Uint8Array(w*h*4);
 if(raw.length!==h*(stride+1))throw Error('Invalid PNG scanline size');
 const paeth=(a,b,c)=>{const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;};
 for(let y=0;y<h;y++){const filter=raw[y*(stride+1)];if(filter>4)throw Error('Invalid PNG filter');for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=4?data[i-4]:0,b=y?data[i-stride]:0,c=y&&x>=4?data[i-stride-4]:0;data[i]=raw[y*(stride+1)+x+1]+(filter===1?a:filter===2?b:filter===3?(a+b)>>1:filter===4?paeth(a,b,c):0);}}
 return data;
}
const gradient=(x,back=[255,255,255])=>{
 // Export geometry calibrated against the shared original 500px PNGs:
 // the circle spans approximately x=69..489, with its midpoint at x=279.
 const t=Math.max(0,Math.min(1,(x-69)/420))*2,k=Math.min(1,Math.floor(t)),f=t-k;
 return STOPS[k].map((a,i)=>Math.round(back[i]*(1-OPACITY)+(a*(1-f)+STOPS[k+1][i]*f)*OPACITY));
};
// Four exported artworks have different baked-in background colors. These
// profiles are measured from the exposed circle pixels at the pinned revision,
// not from their illustration colors. The output gradient remains the requested
// three-stop 23% overlay, composited against Main's dark background.
const PROFILE={
 'Topup.PNG':[[69,255,255,254],[270,224,224,224],[300,223,223,223],[360,228,221,228],[420,232,220,232],[489,236,216,236]],
 'Deals.PNG':[[69,255,255,255],[270,254,242,252],[390,251,233,250],[489,250,227,246]],
 'Bidz.PNG':[[69,255,255,255],[270,252,242,251],[390,247,233,248],[489,249,225,249]],
};
function sampleProfile(points,t){
 let i=1;while(i<points.length-1&&t>points[i][0])i++;
 const a=points[i-1],b=points[i],f=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));
 return a.slice(1).map((v,j)=>Math.round(v+(b[j+1]-v)*f));
}
function sourceGradient(name,x,y){
 if(name==='Lutz.PNG')return sampleProfile([[20,252,224,247],[170,248,222,248],[350,246,222,248],[460,240,220,250]],y);
 return PROFILE[name]?sampleProfile(PROFILE[name],x):gradient(x);
}
function maskFor(data,name){
 if(data.length!==500*500*4)throw Error('Wrong category pixel count');
 const w=500,h=500,n=w*h,match=new Uint8Array(n),alternate=!!PROFILE[name]||name==='Lutz.PNG';
 const cx=name==='Lutz.PNG'?240:279,cy=name==='Lutz.PNG'?235:228,radius=name==='Lutz.PNG'?222:216;
 const columns=Array.from({length:w},(_,x)=>sourceGradient(name,x,0)),rows=name==='Lutz.PNG'?Array.from({length:h},(_,y)=>sourceGradient(name,0,y)):null;
 const expectedAt=(x,y)=>rows?rows[y]:columns[x];
 const distance=(x,y)=>(x-cx)**2+(y-cy)**2;
 if(name==='More.PNG')return {path:'',edge:'',pixels:0,refined:0,edgeCount:0,candidate:0,components:0};
 let candidate=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const d2=distance(x,y);if(d2>radius**2||(!rows&&(x<60||x>497)))continue;
  const i=y*w+x,j=i*4,expected=expectedAt(x,y);
  if(data[j+3]>=244&&Math.max(...expected.map((v,c)=>Math.abs(v-data[j+c])))<=(alternate?8:4)){match[i]=1;candidate++;}
 }
 // Keep coherent gradient regions only. A small isolated patch of white art
 // must never be treated as the circle. Require exposed arc contact or a
 // substantial two-dimensional matching region.
 const selected=new Uint8Array(n),queue=new Int32Array(n);let count=0,components=0;
 for(let i=0;i<n;i++){
  if(match[i]!==1)continue;let head=0,tail=1;queue[0]=i;match[i]=2;let minX=w,maxX=0,minY=h,maxY=0,arc=0;
  while(head<tail){const p=queue[head++],x=p%w,y=(p/w)|0;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
   if(distance(x,y)>=(radius-36)**2)arc++;
   for(const q of [x>0?p-1:-1,x<w-1?p+1:-1,y>0?p-w:-1,y<h-1?p+w:-1])if(q>=0&&match[q]===1){match[q]=2;queue[tail++]=q;}
  }
  if(tail<100||maxX-minX<5||maxY-minY<8||!(arc>=12||tail>=(alternate?1800:1000)))continue;
  components++;count+=tail;for(let j=0;j<tail;j++)selected[queue[j]]=1;
 }
 // A non-circle icon (More, for example) has no eligible large exposed area.
 if(count<2500)return {path:'',edge:'',pixels:0,refined:0,edgeCount:0,candidate,components:0};
 // Preserve the original 500px sampling grid and refine only the immediate
 // antialiased perimeter of the high-confidence gradient mask. Never apply
 // a global tolerance or flood into the illustration's similarly pale colors.
 const edge=new Uint8Array(n);
 let refined=0,edgeCount=0;
 for(let pass=0;pass<2;pass++){
  const add=[];
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   const i=y*w+x,j=i*4;if(selected[i]||data[j+3]<20||distance(x,y)>(radius+2)**2)continue;
   if(!(selected[i-1]||selected[i+1]||selected[i-w]||selected[i+w]))continue;
   if(Math.max(...expectedAt(x,y).map((v,c)=>Math.abs(v-data[j+c])))<=(alternate?10:12))add.push(i);
  }
  for(const i of add){selected[i]=1;refined++;}
 }
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,j=i*4;if(selected[i]||data[j+3]<60||distance(x,y)>(radius+2)**2)continue;
  if(!(selected[i-1]||selected[i+1]||selected[i-w]||selected[i+w]))continue;
  const delta=Math.max(...expectedAt(x,y).map((v,c)=>Math.abs(v-data[j+c])));
  if(delta<=(alternate?23:35)){edge[i]=1;edgeCount++;}
 }
 function toPath(grid){
  const commands=[];let previous=new Map();
  function finish(r){commands.push('M'+r.x+' '+r.y+'h'+r.w+'v'+r.h+'h-'+r.w+'z');}
  for(let y=0;y<h;y++){
   const next=new Map();for(let x=0;x<w;){if(!grid[y*w+x]){x++;continue;}const start=x;while(x<w&&grid[y*w+x])x++;const width=x-start,key=start+':'+width,r=previous.get(key)||{x:start,y,w:width,h:0};r.h++;next.set(key,r);}
   for(const [key,r] of previous)if(!next.has(key))finish(r);previous=next;
  }
  for(const r of previous.values())finish(r);
  return commands.join('');
 }
 return {path:toPath(selected),edge:toPath(edge),pixels:count,refined,edgeCount,candidate,components};
}
module.exports={REVISION,ASSET_BASE,NAMES,decodeRGBA,maskFor,gradient};
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),{inflateSync}=require('node:zlib');
 (async()=>{const icons={};for(const name of NAMES){const response=await fetch(ASSET_BASE+name);if(!response.ok)throw Error(name+' '+response.status);
  const result=maskFor(decodeRGBA(new Uint8Array(await response.arrayBuffer()),inflateSync),name);
  icons[name]={path:result.path,edge:result.edge};console.log(name,result.pixels,result.refined,result.edgeCount,result.components);
 }const file=path.join(__dirname,'../src/lib/homeCategoryGradientMasks.json');fs.writeFileSync(file,JSON.stringify({revision:REVISION,viewBox:500,icons},null,2)+'\n');})().catch(error=>{console.error(error);process.exitCode=1;});
}
