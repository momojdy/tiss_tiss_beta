// Compare actual pixels of the selected cleaned JPEG. dHash handles resizing; mean RGB helps distinguish color.
export function fingerprintPixels(data:Uint8Array,width:number,height:number){
 if(width<1||height<1||data.length!==width*height*4)throw Error('Invalid pixels');
 const grid=Array.from({length:8},()=>Array(9).fill(0) as number[]);
 const counts=Array.from({length:8},()=>Array(9).fill(0) as number[]);
 let red=0,green=0,blue=0;
 // Limit work to an evenly spaced grid of pixels, independent of image resolution.
 const step=Math.max(1,Math.floor(Math.min(width,height)/144));
 let total=0;
 for(let y=0;y<height;y+=step)for(let x=0;x<width;x+=step){
  const i=(y*width+x)*4,gx=Math.min(8,Math.floor(x*9/width)),gy=Math.min(7,Math.floor(y*8/height));
  const r=data[i],g=data[i+1],b=data[i+2];
  grid[gy][gx]+=r*0.299+g*0.587+b*0.114;counts[gy][gx]++;
  red+=r;green+=g;blue+=b;total++;
 }
 let fingerprint='';
 for(let y=0;y<8;y++)for(let x=0;x<8;x++)fingerprint+=grid[y][x]/(counts[y][x]||1)>grid[y][x+1]/(counts[y][x+1]||1)?'1':'0';
 return {fingerprint,red:Math.round(red/total),green:Math.round(green/total),blue:Math.round(blue/total)};
}
