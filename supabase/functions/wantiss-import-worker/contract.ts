export type Platform = 'taobao' | '1688';
export type Adapter = 'taobao_v1' | '1688_primary_v1' | '1688_fallback_v1';
export type Source = { platform: Platform; source_product_id: string };
type Json = Record<string, unknown>;
export const REGISTRY = {
  taobao_v1: { platform: 'taobao', actor: 'MUqGgf1kdc6vYvWE7', cap: 10000, id: 'itemId', buildEnv: 'WANTISS_IMPORT_TAOBAO_BUILD' },
  '1688_primary_v1': { platform: '1688', actor: 'GBxAaaifG8j9Kx7MB', cap: 10000, id: 'offerId', buildEnv: 'WANTISS_IMPORT_1688_PRIMARY_BUILD' },
  '1688_fallback_v1': { platform: '1688', actor: 'vSKDel6pLyC1P9N83', cap: 15000, id: 'productId', buildEnv: 'WANTISS_IMPORT_1688_FALLBACK_BUILD' },
} as const;
export const idOk = (v: unknown): v is string => typeof v === 'string' && /^[0-9]{1,32}$/.test(v);
export const taobaoShopIdOk = (v: unknown): v is string => typeof v === 'string' && /^0000[A-Za-z0-9_-]{43}$/.test(v);
export const refOk = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9]{8,64}$/.test(v);
export const object = (v: unknown): v is Json => !!v && typeof v === 'object' && !Array.isArray(v);
const taobaoHosts = new Set(['item.taobao.com','h5.m.taobao.com','m.taobao.com','detail.tmall.com','detail.tmall.hk','chaoshi.detail.tmall.com']);
const hosts1688 = new Set(['detail.1688.com','m.1688.com']);
/** Never dereference pasted URLs. Extract only documented product identities; reject redirects, unknown/ambiguous links. */
export function parseSupplierLink(raw: string): Source {
  if (typeof raw !== 'string' || raw.length > 4096) throw new Error('INVALID_LINK');
  const urls = raw.match(/https?:\/\/[^\s<>"'，。！；）】]+/gi) ?? [];
  if (urls.length !== 1) throw new Error('PASTE_ONE_PRODUCT_LINK');
  const u = new URL(urls[0]);
  if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hostname.endsWith('.')) throw new Error('UNSUPPORTED_LINK');
  if (['m.tb.cn','tb.cn','qr.1688.com','s.1688.com'].includes(u.hostname)) throw new Error('EXPAND_SHARE_LINK');
  if (taobaoHosts.has(u.hostname) && ['/item.htm','/awp/core/detail.htm','/detail.htm'].includes(u.pathname)) {
    const ids=u.searchParams.getAll('id');
    if (ids.length===1 && idOk(ids[0])) return {platform:'taobao',source_product_id:ids[0]};
  }
  if (hosts1688.has(u.hostname)) {
    const match=u.pathname.match(/^\/offer\/([0-9]{1,32})\.html$/);
    if(match) return {platform:'1688',source_product_id:match[1]};
  }
  throw new Error('UNSUPPORTED_LINK');
}

export function actorInput(adapter: Adapter, id: string): Json {
  if (!idOk(id)) throw new Error('INVALID_ID');
  switch(adapter) {
    case 'taobao_v1': return {products:[id],freshData:true,minItems:0};
    case '1688_primary_v1': return {offerIds:[id],includeSupplierProfile:false,includeDescription:true,translateToEnglish:true,includeDetails:true,maxResults:1};
    case '1688_fallback_v1': return {mode:'details',productUrls:[id],maxResultsPerInput:1,includeVariants:true,translateToEnglish:true,maxItems:1};
    default: throw new Error('UNKNOWN_ADAPTER');
  }
}
const fields = {
  taobao_v1: ['itemId','platform','title','titleEn','imageUrl','images','price','originalPrice','priceRange','currency','priceType','discountLabel','inStock','stockTotal','stockCapped','variantCount','variantOptions','variants','brand','attributes','minOrderQuantity','categoryId','categoryPath','descriptionImages','sellingPoints','shippingFee','freeShipping','location','scrapedAt'],
  '1688_primary_v1': ['offerId','recordType','title','titleEn','imageUrl','images','videoUrl','currency','price','priceMin','priceMax','quantityPrices','minOrderQuantity','unit','stock','supportsMixedBatch','unitWeightKg','categoryName','categoryNameEn','categoryId','attributes','skuProps','skus','skuCount','dispatchPromiseHours','shippingFeeCny','shipsFrom','deliveryPromise','freeShipping','descriptionText','descriptionImages','scrapedAt'],
  '1688_fallback_v1': ['productId','type','title','titleEn','image','images','videoUrl','currency','priceCny','priceMinCny','priceMaxCny','priceTiers','priceBy','mixedBatch','minOrder','unit','unitEn','stock','skuImages','variants','variantsEn','attributes','attributesEn','weightKgMin','weightKgMax','shipsFrom','shippingPromise','categoryId','descriptionImages','descriptionText','brand','skus','skuCount','skuProps','scrapedAt'],
} satisfies Record<Adapter,string[]>;
const priceOk=(n: unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>0;
const mediaOk=(v: unknown)=>typeof v==='string'&&/^https?:\/\//i.test(v)&&v.length<=4096;
export type Snapshot = Source & { adapter: Adapter; contract_version: 1; data: Json };
/** Source contract only. Keep provider facts and nulls; no generated titles, converted prices or HTML. */
export function extractSnapshot(adapter: Adapter, source: Source, rows: unknown, allowShopListing = false): Snapshot | null {
  const spec=REGISTRY[adapter];
  const opaqueShopListing=allowShopListing && adapter==='taobao_v1' && taobaoShopIdOk(source.source_product_id);
  if(spec.platform!==source.platform || (!idOk(source.source_product_id) && !opaqueShopListing) || !Array.isArray(rows) || rows.length!==1) return null;
  const row=rows[0];
  if(!object(row)) return null;
  if(opaqueShopListing) {
    if(row.details!==true || !idOk(row.shopId) || typeof row.url!=='string' || row.url.length>4096) return null;
    try {
      const url=new URL(row.url);
      if(url.protocol!=='https:' || url.username || url.password || url.port || !taobaoHosts.has(url.hostname) ||
        !['/item.htm','/awp/core/detail.htm','/detail.htm'].includes(url.pathname) ||
        url.searchParams.getAll('id').length!==1 || url.searchParams.get('id')!==source.source_product_id) return null;
    } catch { return null; }
  }
  const rawId=row[spec.id];
  // Long numeric IDs lose precision in JS; providers are documented as strings.
  if(rawId!==source.source_product_id && !(typeof rawId==='number'&&Number.isSafeInteger(rawId)&&String(rawId)===source.source_product_id)) return null;
  if(row.error || row.detailsError || row.detailsIncluded===false || (adapter==='1688_fallback_v1'&&row.type!=='productDetail')) return null;
  if(typeof row.title!=='string'||!row.title.trim()||row.title.length>4096||row.currency!=='CNY') return null;
  const prices=adapter==='1688_fallback_v1'?[row.priceCny,row.priceMinCny,row.priceMaxCny]:[row.price,row.priceMin,row.originalPrice];
  if(object(row.priceRange)) prices.push(row.priceRange.min,row.priceRange.max);
  if(!prices.some(priceOk)) return null;
  if(![row.image,row.imageUrl,...(Array.isArray(row.images)?row.images:[])].some(mediaOk)) return null;
  const data: Json=Object.create(null);
  for(const key of fields[adapter]) if(Object.hasOwn(row,key)) data[key]=row[key];
  if(opaqueShopListing) {
    data.shopId=row.shopId;
    data.shopName=typeof row.shopName==='string'?row.shopName.slice(0,200):null;
    data.url=row.url;
    data.details=true;
  }
  const result: Snapshot={platform:source.platform,source_product_id:source.source_product_id,adapter,contract_version:1,data};
  // No truncation: fail closed instead of silently dropping variants.
  return new TextEncoder().encode(JSON.stringify(result)).length<=1900000?result:null;
}
export function usdMicros(value: unknown): number | null {
  if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>999) return null;
  // Round upward to a millionth, avoiding IEEE representation noise for exact millionths.
  const scaled=value*1e6;
  const rounded=Math.abs(scaled-Math.round(scaled))<1e-7?Math.round(scaled):Math.ceil(scaled);
  return Number.isSafeInteger(rounded)?rounded:null;
}
