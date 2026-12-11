/** WTX-TB-005 — isolated, non-commercial design fixtures from WTX-FA-001.
 * Browsing a tier never changes account membership. No server, Wallet or payment operations. */
export const TIERS=[
 {id:'basic',name:'Basic',threshold:0,colors:['#67419B','#A17BD5','#51327C'],metal:['#E9D9FF','#B995E8','#7650A7']},
 {id:'bronze',name:'Bronze',threshold:100,colors:['#8D6453','#BA947A','#735042'],metal:['#F8DEC1','#C68E65','#764D40']},
 {id:'silver',name:'Silver',threshold:300,colors:['#4D586C','#747F95','#394354'],metal:['#F8FAFF','#BBC6D9','#6B768A']},
 {id:'gold',name:'Gold',threshold:600,colors:['#84572F','#B98A48','#77502E'],metal:['#FFF1BE','#E9B650','#9D662B']},
 {id:'platinum',name:'Platinum',threshold:1000,colors:['#424044','#666268','#2D2A31'],metal:['#FFF7EB','#DFC2AA','#8C817D']},
 {id:'diamond',name:'Diamond',threshold:2000,colors:['#393653','#615987','#302744'],metal:['#F0EBFF','#B0A8F6','#6252AD']},
 {id:'black',name:'Black Diamond',threshold:10000,colors:['#140E1C','#342044','#09070F'],metal:['#F9E4FF','#A876E0','#4F277A']}
] as const;
export type TierId=typeof TIERS[number]['id'];
export const CURRENT_TIER:TierId='silver';
export const SAMPLE_GROWTH=469;
export const CATEGORIES=['Featured','Shopping','Lifestyle','Travel'] as const;
export type Category=typeof CATEGORIES[number];
export type BenefitGroup=Exclude<Category,'Featured'>;
export type Benefit={id:string;group:BenefitGroup;title:string;icon:string;source:string;minimum:TierId;terms:string;amount?:string;limited?:boolean;featured?:boolean;partner?:boolean};
export const BENEFITS:readonly Benefit[]=[
 {id:'installments',group:'Shopping',title:'Flexible payments',icon:'wallet',source:'General',minimum:'bronze',terms:'Illustrative payment offer'},
 {id:'samples',group:'Shopping',title:'Brand trials',icon:'gift',source:'General',minimum:'bronze',terms:'Selected samples',amount:'₱25',featured:true},
 {id:'parcel',group:'Shopping',title:'Parcel savings',icon:'truck',source:'Konsoliss',minimum:'bronze',terms:'1 offer / month',amount:'₱80',featured:true},
 {id:'manager',group:'Shopping',title:'Member support',icon:'headphones',source:'Wantiss',minimum:'black',terms:'Priority support preview'},
 {id:'luxury',group:'Shopping',title:'Premium finds',icon:'gem',source:'General',minimum:'black',terms:'Selected member offers'},
 {id:'mobile',group:'Lifestyle',title:'Mobile top-up',icon:'smartphone',source:'Wantiss',minimum:'bronze',terms:'Selected offers',amount:'₱10',featured:true},
 {id:'utility',group:'Lifestyle',title:'Everyday savings',icon:'zap',source:'Wantiss',minimum:'bronze',terms:'Member offers',amount:'₱20',featured:true},
 {id:'cinema',group:'Lifestyle',title:'Entertainment',icon:'film',source:'Gatherz',minimum:'bronze',terms:'Monthly offer',amount:'₱50',featured:true},
 {id:'birthday',group:'Lifestyle',title:'Birthday gift',icon:'cake',source:'Wantiss',minimum:'bronze',terms:'Once per year'},
 {id:'instant',group:'Lifestyle',title:'Instant deals',icon:'ticket',source:'Goodies',minimum:'bronze',terms:'Daily offer',amount:'₱12',featured:true},
 {id:'priority',group:'Lifestyle',title:'Priority delivery',icon:'truck',source:'Goodies',minimum:'black',terms:'2 uses / month'},
 {id:'travel-points',group:'Travel',title:'Stayz member offers',icon:'coins',source:'Stayz',minimum:'bronze',terms:'Eligible bookings',partner:true},
 {id:'hotel',group:'Travel',title:'Stayz savings',icon:'bed',source:'Stayz',minimum:'bronze',terms:'Selected stays',amount:'₱300',featured:true},
 {id:'late',group:'Travel',title:'Late checkout',icon:'clock',source:'Stayz',minimum:'bronze',terms:'Selected properties',partner:true},
 {id:'bundle',group:'Travel',title:'Travel voucher',icon:'ticket',source:'Stayz',minimum:'bronze',terms:'Selected travel offers',amount:'₱70',featured:true},
 {id:'rides',group:'Travel',title:'Ride voucher',icon:'car',source:'Woulib',minimum:'silver',terms:'Selected rides',amount:'₱20',featured:true},
 {id:'travel-deals',group:'Travel',title:'Travel savings',icon:'plane',source:'Stayz',minimum:'silver',terms:'Selected destinations',amount:'₱100',featured:true},
 {id:'upgrade',group:'Travel',title:'Room upgrade',icon:'bed',source:'Stayz',minimum:'gold',terms:'Subject to availability'},
 {id:'cleaning',group:'Lifestyle',title:'Home services',icon:'sparkles',source:'Services',minimum:'platinum',terms:'Selected services',amount:'₱30',featured:true}
];
/** Offer tiles are illustrative campaigns, not additional entitlements or live product inventory. */
export const OFFERS:readonly Benefit[]=[
 {...BENEFITS[9],id:'offer-daily',group:'Lifestyle',title:'Daily savings',minimum:'silver'},
 {...BENEFITS[15],id:'offer-ride',title:'Ride voucher'},
 {...BENEFITS[0],id:'offer-pay',amount:'₱80',minimum:'silver',featured:true},
 {...BENEFITS[2],id:'offer-parcel'},
 {...BENEFITS[1],id:'offer-trial'},
 {...BENEFITS[12],id:'offer-hotel'},
 {id:'offer-flash',group:'Shopping',title:'Flash sale',source:'General',icon:'zap',minimum:'silver',terms:'Selected finds',amount:'40% off',limited:true,featured:true},
 {id:'offer-general',group:'Shopping',title:'Wantiss voucher',source:'General',icon:'ticket',minimum:'silver',terms:'Selected orders',amount:'₱11',limited:true,featured:true},
 {...BENEFITS[7],id:'offer-cinema'},
 {...BENEFITS[14],id:'offer-travel'},
 {...BENEFITS[18],id:'offer-cleaning',minimum:'silver'},
 {...BENEFITS[6],id:'offer-utility'},
 {...BENEFITS[16],id:'offer-travel-deals'}
];
export const TASKS=[
 {id:'questions',title:'Participate in product Q&A',description:'Ask or answer a product question',reward:1,max:2},
 {id:'photo-answer',title:'Answer with an image',description:'Add a useful image to a product answer',reward:2,max:2}
] as const;
export function tierIndex(id:TierId){return TIERS.findIndex(t=>t.id===id);}
export function tierById(id:TierId){return TIERS[tierIndex(id)]??TIERS[tierIndex(CURRENT_TIER)];}
export function canPreviewBenefit(tier:TierId,benefit:Benefit){return tierIndex(tier)>=tierIndex(benefit.minimum);}
export function benefitCount(tier:TierId){return BENEFITS.filter(b=>canPreviewBenefit(tier,b)).length;}
export function visibleOffers(category:Category){return OFFERS.filter(b=>canPreviewBenefit(CURRENT_TIER,b)&&(category==='Featured'?b.featured:b.group===category));}
export function offerColumns(category:Category){const offers=visibleOffers(category);const rows=category==='Shopping'?1:2;return Array.from({length:Math.ceil(offers.length/rows)},(_,i)=>offers.slice(i*rows,(i+1)*rows));}
export function nextTier(tier:TierId,delta:number){return TIERS[Math.max(0,Math.min(TIERS.length-1,tierIndex(tier)+delta))].id;}
export function claimPreview(ids:readonly string[],id:string){return ids.includes(id)||!OFFERS.some(b=>b.id===id&&canPreviewBenefit(CURRENT_TIER,b))?ids:[...ids,id];}
export function progressFor(tier:TierId){const next=TIERS[tierIndex(tier)+1];return next?Math.min(1,SAMPLE_GROWTH/next.threshold):1;}

/** Tier-specific illustrative terms; same count need not mean identical privileges. */
export function benefitTerms(tier:TierId,b:Benefit){
 if(b.id==='late'&&tierIndex(tier)>=tierIndex('diamond'))return 'Priority late checkout';
 if(b.id==='upgrade'&&tierIndex(tier)>=tierIndex('diamond'))return 'Priority room upgrade';
 if(b.id==='travel-points'&&tier==='black')return 'Premium booking benefits';
 return b.terms;
}
