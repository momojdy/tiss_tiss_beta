import type {PreviewProduct} from './previewTypes';

/** These are offline presentation fixtures, not real buyers, reviews or shop statistics. */
export type PreviewReview = {
  id: string; name: string; stars: number; age: string; daysAgo: number;
  body: string; photos: number[]; helpful: number; purchased: string;
};
export type PreviewReviewFilter = 'All' | 'With photos' | 'Positive' | 'Mixed' | '5 stars' | '4 stars' | '3 stars' | '2 stars' | '1 star';
export const REVIEW_FILTERS: readonly PreviewReviewFilter[] = ['All','With photos','Positive','Mixed','5 stars','4 stars','3 stars','2 stars','1 star'];
export function getPreviewReviews(product: PreviewProduct): PreviewReview[] {
  if (product.reviewCount <= 0) return [];
  const rows = [
    {id:'r1',name:'a**3',stars:5,age:'2 days ago',daysAgo:2,body:'Really happy with this find. The details look lovely and it arrived neatly packed.',photos:[0],helpful:3},
    {id:'r2',name:'m**6',stars:5,age:'5 days ago',daysAgo:5,body:'Looks like the pictures. The finish is nice and I would shop here again.',photos:[1,2],helpful:7},
    {id:'r3',name:'j**2',stars:3,age:'1 week ago',daysAgo:7,body:'The item was fine, but I would have liked more detail about the product and delivery.',photos:[],helpful:0},
    {id:'r4',name:'s**8',stars:5,age:'8 days ago',daysAgo:8,body:'The parcel was in good condition. Happy with my purchase.',photos:[0],helpful:4},
    {id:'r5',name:'l**5',stars:4,age:'10 days ago',daysAgo:10,body:'A good everyday find. I found the product information useful.',photos:[],helpful:2},
    {id:'r6',name:'c**9',stars:5,age:'2 weeks ago',daysAgo:14,body:'Easy to choose and exactly the option I ordered.',photos:[],helpful:1},
  ];
  // Keep the catalogue's existing rating/count coherent throughout the local preview.
  // Extra rows are deterministic presentation fixtures and are paged, never real reviews.
  const count=Math.max(0,Math.min(1000,Math.floor(product.reviewCount)));
  const target=Math.max(count,Math.min(5*count,Math.round(product.rating*count)));
  let remaining=target;
  const generated=Array.from({length:count},(_,index)=>{
    const seed=rows[index%rows.length];
    const left=count-index-1;
    const desired=index<rows.length?seed.stars:((index*37)%100<Math.round((product.rating-4)*100)?5:4);
    const stars=Math.max(1,remaining-5*left,Math.min(5,remaining-left,desired));
    remaining-=stars;
    return {...seed,id:'r'+(index+1),stars,
      name:index<rows.length?seed.name:(''+String.fromCharCode(97+index%26)+'**'+(index%10)),
      daysAgo:index<rows.length?seed.daysAgo:index+15,
      age:index<rows.length?seed.age:(index+15)+' days ago'};
  });
  return generated.map((row,index)=>({...row,
    photos:Array.from(new Set(row.photos.filter(photo=>photo<product.images.length))),
    purchased:product.options.filter(option=>option.values.length>0).map(option=>option.values[index%option.values.length]).join(' · ') || 'Standard item',
  }));
}
export function reviewSummary(rows: readonly PreviewReview[]) {
  return {count:rows.length, rating:rows.length ? rows.reduce((sum,row)=>sum+row.stars,0)/rows.length : 0};
}
export function filterPreviewReviews(rows: readonly PreviewReview[], filter: PreviewReviewFilter, query = '', sort: 'latest' | 'helpful' = 'latest', votes: Readonly<Record<string,'up'|'down'>> = {}) {
  const normalized=query.trim().toLowerCase();
  return rows.filter(row=>{
    const matches=filter==='All' || (filter==='With photos' ? row.photos.length>0 : filter==='Positive' ? row.stars>=4 : filter==='Mixed' ? row.stars<4 : row.stars===Number.parseInt(filter,10));
    return matches && (!normalized || (row.body+' '+row.purchased+' '+row.name).toLowerCase().includes(normalized));
  }).sort((a,b)=>sort==='helpful'
    ? (b.helpful+(votes[b.id]==='up'?1:0))-(a.helpful+(votes[a.id]==='up'?1:0)) || a.daysAgo-b.daysAgo
    : a.daysAgo-b.daysAgo);
}
export function compactPreviewAttributes(product: PreviewProduct) {
  const labels=new Set<string>();
  // Collection and seller are already shown elsewhere. Never infer a material or dimension.
  return product.specs.filter(spec=>{
    const label=spec.label.trim().toLowerCase();
    if (!label || /^(collection|seller)$/.test(label) || !spec.value.trim() || labels.has(label)) return false;
    labels.add(label); return true;
  }).slice(0,3);
}
export function previewHighlights(product: PreviewProduct) {
  return product.description.trim();
}
export function previewSuggestedQuestions(product: PreviewProduct) {
  if (product.category==='Style') return ['Is it true to size?','How does the material feel?','Does it look like the photos?'];
  if (product.category==='Tech') return ['How easy is it to set up?','What is included?','How is the build quality?'];
  if (product.category==='Pantry') return ['How does it taste?','How is it packaged?','What is included?'];
  if (product.category==='Self-care') return ['How do you use it?','How is it packaged?','What is included?'];
  return ['How is the quality?','Does it look like the photos?','What is included?'];
}
export function previewShopCredibility(sellerId: string, items: readonly PreviewProduct[], following: boolean) {
  const own=items.filter(item=>item.sellerId===sellerId);
  const hash=Array.from(sellerId).reduce((sum,ch)=>(sum*31+ch.charCodeAt(0))>>>0,0);
  const average=own.length ? own.reduce((sum,item)=>sum+item.rating,0)/own.length : 0;
  const badges: string[]=[];
  if (own.length && average>=4.7) badges.push('Top rated');
  if (own.some(item=>item.isNew)) badges.push('New arrivals');
  if (own.length && own.every(item=>item.isLocal)) badges.push('Local shop');
  return {followers:own.length ? 100+hash%2400+(following?1:0) : 0,badges};
}
