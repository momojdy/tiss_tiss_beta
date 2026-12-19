// Existing Wantiss native scheme. Only canonical UUID references, never prices,
// signed image URLs, account identifiers, or credentials are included.
export type GeneralLink={kind:'product'|'shop';id:string};
const UUID=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export const isGeneralId=(value:unknown):value is string=>typeof value==='string'&&UUID.test(value);
export function generalShareLink(kind:GeneralLink['kind'],id:string){if(!isGeneralId(id))throw Error('Invalid listing');return 'wantiss://general/'+kind+'/'+id.toLowerCase();}
export function parseGeneralShareLink(url:string):GeneralLink|null{
 const match=/^wantiss:\/\/general\/(product|shop)\/([0-9a-f-]{36})\/?$/i.exec(url);
 return match&&isGeneralId(match[2])?{kind:match[1].toLowerCase() as GeneralLink['kind'],id:match[2].toLowerCase()}:null;
}
