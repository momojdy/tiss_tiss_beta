export type Platform = 'taobao' | '1688';
export type Source = { platform: Platform; source_product_id: string };
const idOk = (v: unknown): v is string => typeof v === 'string' && /^[0-9]{1,32}$/.test(v);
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

