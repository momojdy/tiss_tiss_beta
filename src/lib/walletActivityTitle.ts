// Keep the ledger title intact when it already identifies the service.
export function walletActivityTitle(feature:string|undefined,title:string){
  if(feature?.trim().toLowerCase()!=='konsoliss'||/konsoliss/i.test(title))return title;
  return title.trim()?'Konsoliss · '+title:'Konsoliss';
}
