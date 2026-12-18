export type MarketChoice = {id:string;selected:boolean;is_primary:boolean;publication_enabled:boolean};

export function extrasFor(ids:readonly string[],primary:string|null){
 return [...new Set(ids)].filter(id=>id!==primary).sort();
}

export function addMarkets(rows:readonly MarketChoice[],picks:readonly string[]){
 const primary=rows.find(row=>row.is_primary);
 if(!primary||picks.some(id=>!rows.some(row=>row.id===id&&row.publication_enabled)))
  throw Error('GENERAL_INVALID_MARKET_SELECTION');
 return extrasFor([...rows.filter(row=>row.selected).map(row=>row.id),...picks],primary.id);
}

// Source order resolves ties. A saved cover stays first. URLs are never inferred
// from item positions or names. Supplier fragments are not standalone photos.
export function photoPlan(gallery:readonly string[],details:readonly string[],variants:readonly string[],stored:Record<string,string>){
 const linked=new Set(variants);
 const all=[...new Set([...gallery.slice(0,1),...gallery.filter(x=>linked.has(x)),...gallery,...details])];
 const pending=all.filter(url=>!stored[url]);
 const usable=pending.filter(url=>/\.(?:jpe?g|webp)(?:_[a-z0-9_.-]+)?$/i.test(new URL(url).pathname)
  &&!/~crop,\d+,\d+,\d+,\d{1,2}~/.test(url));
 return {all,usable,skipped:pending.length-usable.length,missing:[...linked].filter(url=>!stored[url])};
}

export function listingIssues(d:{title:string;description:string;category:string|null;currency:string|null;market_id:string|null;
 rights_confirmed:boolean;price_minor:number|null;stock:number|null;sku_rows:{price_minor:number|null;stock:number|null}[];
 pending_photos?:number},photos:number,missing:number){
 const issues:string[]=[];
 if(!d.title.trim()||!d.description.trim())issues.push('Enter a title and description in Details.');
 if(!d.category)issues.push('Choose a category in Details.');
 if(!d.market_id)issues.push('Choose a primary selling market.');
 if(!d.rights_confirmed)issues.push('Save permission to use the description and photos.');
 if(!d.currency||!d.price_minor)issues.push('Set a retail currency and selling price.');
 if(d.sku_rows.length?d.sku_rows.some(s=>!s.price_minor||s.stock==null):d.stock==null)
  issues.push('Enter a price and stock for every selling option.');
 if(!photos)issues.push('Save at least one product photo.');
 if(d.pending_photos)issues.push('Uploads still pending ('+d.pending_photos+'). Refresh after they finish.');
 if(missing)issues.push('Missing supplier variant photos ('+missing+'). Open Photos to recover them.');
 return issues;
}
