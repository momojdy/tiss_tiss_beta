/** Reorder stable media IDs without altering the photo content or variant links. */
export function moveGeneralPhoto(ids:readonly string[],from:number,to:number):string[]{
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<0||to<0||from>=ids.length||to>=ids.length||from===to)return [...ids];
 const next=[...ids];
 const [id]=next.splice(from,1);
 next.splice(to,0,id);
 return next;
}
