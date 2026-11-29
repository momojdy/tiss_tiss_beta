// Frozen development fixtures extracted from Bidz_Homepage_Gavel.html. Never use as live data.
export type Kind='standard'|'battle'|'upcoming';
export type Auction={id:number;name:string;art:string;cat:string;condition:string;price:number;bids:number;seconds:number;kind:Kind;seller:number;sponsored:boolean;shipping:number};
const rows: [string,string,string,string,number,number,number,Kind,number,boolean,number][]=[
['Mirrorless camera','camera','Electronics','Used · Excellent',185,12,156,'standard',0,false,5],
['Classic wristwatch','watch','Collectibles','Used · Very good',95,8,312,'standard',1,false,7],
['Acoustic guitar','guitar','Collectibles','Used · Excellent',68,6,425,'battle',2,false,9],
['Vintage wooden radio','radio','Home','Used · Good',42,4,18000,'standard',3,false,12],
['13-inch laptop','laptop','Electronics','Refurbished',240,15,28500,'standard',4,true,4],
['Original painting','painting','Art','New · Original',55,0,7200,'upcoming',5,false,5],
['Dress wristwatch','watch2','Fashion','Used · Excellent',80,0,13500,'upcoming',0,false,7],
['Leather shoulder bag','bag','Fashion','Used · Excellent',76,11,440,'standard',1,false,9],
['Studio headphones','headphones','Electronics','New · Sealed',52,9,680,'standard',2,false,12],
['Mid-century lounge chair','chair','Home','Used · Very good',145,17,535,'battle',3,false,4],
['Limited edition sneakers','sneakers','Fashion','New · Boxed',89,13,395,'battle',4,false,5],
['Handmade ceramic vase','vase','Art','New · Handmade',32,5,22600,'standard',5,false,7],
['Mechanical keyboard','keyboard','Electronics','Used · Excellent',48,7,36000,'standard',0,false,9],
['Vintage film camera','camera2','Collectibles','Used · Good',110,18,39000,'standard',1,false,12],
['Oak side table','table','Home','Used · Excellent',65,3,57600,'standard',2,false,4],
['Silver pendant necklace','jewelry','Fashion','New',38,7,72000,'standard',3,true,5],
['Turntable & dust cover','turntable','Collectibles','Used · Very good',125,10,90000,'standard',4,false,7],
['Wireless speaker','speaker','Electronics','New · Sealed',58,6,105000,'standard',5,false,9],
['Abstract canvas','painting2','Art','New · Original',95,0,28800,'upcoming',0,true,12],
['Espresso machine','coffee','Home','Used · Excellent',120,0,43000,'upcoming',1,false,4],
['Classic fountain pen','pen','Collectibles','Used · Very good',35,0,54000,'upcoming',2,false,5],
['Vintage desk lamp','lamp','Home','Used · Good',45,0,68500,'upcoming',3,false,7],
['Leather travel case','bag2','Fashion','Used · Excellent',72,0,84000,'upcoming',4,false,9],
['Portable game console','console','Electronics','Used · Excellent',135,14,560,'battle',5,false,12],
['Sterling silver ring','jewelry2','Fashion','New',45,4,115000,'standard',0,false,4],
['Art photography print','painting3','Art','New · Signed',49,2,150000,'standard',1,false,5],
['Vintage binoculars','binoculars','Collectibles','Used · Very good',62,5,172800,'standard',2,false,5],
];
export const auctions:Auction[]=rows.map(([name,art,cat,condition,price,bids,seconds,kind,seller,sponsored,shipping],i)=>({id:i+1,name,art,cat,condition,price,bids,seconds,kind,seller,sponsored,shipping}));
export const sellers=[
{name:'Maison Atlas',initial:'MA',city:'Pétion-Ville',rating:'4.9',sold:186,fulfill:'99%'},
{name:'Studio Lakay',initial:'SL',city:'Jacmel',rating:'4.8',sold:92,fulfill:'98%'},
{name:'Le Comptoir',initial:'LC',city:'Port-au-Prince',rating:'4.9',sold:143,fulfill:'99%'},
{name:'Nord Collectibles',initial:'NC',city:'Cap-Haïtien',rating:'4.7',sold:58,fulfill:'97%'},
{name:'Atelier 1804',initial:'A',city:'Jacmel',rating:'4.9',sold:74,fulfill:'98%'},
{name:'Kreyòl Modern',initial:'KM',city:'Delmas',rating:'4.8',sold:117,fulfill:'98%'}];
export const sectionIds={featured:[17,4,13],ending:[1,2,8,9],live:[4,12,13,14],battles:[3,10,11,24],discover:[4,12,13,14,15,17,18,25,26,27],sponsored:[5,16],upcoming:[6,7,19,20,21,22,23],recent:[2,6,8]} as const;
export function select(ids:readonly number[]){return ids.flatMap(id=>{const p=auctions.find(a=>a.id===id);return p?[p]:[]})}
