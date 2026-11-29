export type Trust='identity'|'credentials'|'license'|'employer'|'business';
export type Kind='professional'|'service'|'request'|'micro'|'job';
export type Listing={id:string;kind:Kind;title:string;name?:string;category:string;mode:'Remote'|'On-site';place?:string;price:string;amount:number;rating?:string;reviews?:number;duration?:string;trust?:Trust[];image?:number;portrait?:number;employment?:string;available?:boolean};
export const trustInfo:Record<Trust,{title:string;description:string;icon:string}>={identity:{title:'Identity verified',description:'The identity of this individual has been checked. This does not establish qualifications or guarantee service quality.',icon:'user-check'},credentials:{title:'Credentials verified',description:'Relevant professional qualifications have been checked. This is not a guarantee of workmanship.',icon:'award'},license:{title:'License verified',description:'A relevant professional license has been checked. Scope, jurisdiction and expiry must be confirmed before regulated work.',icon:'shield'},employer:{title:'Employer verified',description:'The employer’s identity and authority to recruit have been checked. Job terms and outcomes are not guaranteed.',icon:'briefcase'},business:{title:'Business verified',description:'Business registration has been checked. This does not guarantee performance or financial standing.',icon:'check-circle'}};
export const categories=[['Home & Maintenance','home'],['Design','pen-tool'],['Tech & IT','monitor'],['Education','book-open'],['Translation','globe'],['Photography','camera'],['Business','briefcase'],['Construction','tool'],['Automotive','truck'],['Customization','edit-3'],['Consultations','calendar'],['Personal Assistance','user']] as const;
export const professionals:Listing[]=[
{id:'p1',kind:'professional',title:'Graphic Designer',name:'Jean M. Pierre',category:'Design',mode:'Remote',price:'From $25/hr',amount:25,rating:'4.9',reviews:128,trust:['identity','credentials'],portrait:0,available:true},
{id:'p2',kind:'professional',title:'Plumber',name:'Marc A. Dorvil',category:'Home & Maintenance',mode:'On-site',place:'Pétion-Ville',price:'From $40/hr',amount:40,rating:'4.8',reviews:96,trust:['identity','license'],portrait:1,available:true},
{id:'p3',kind:'professional',title:'Tutor (Math & Science)',name:'Nadine L. Paul',category:'Education',mode:'Remote',price:'From $20/hr',amount:20,rating:'4.9',reviews:72,trust:['identity'],portrait:2,available:true}];
export const services:Listing[]=[
{...professionals[0],id:'s1',kind:'service',title:'Logo design',price:'From $35',amount:35,duration:'3 days',image:0},
{...professionals[1],id:'s2',kind:'service',title:'Plumbing repair',price:'From $40',duration:'On-site',image:1},
{...professionals[2],id:'s3',kind:'service',title:'Math & science tutoring',price:'$20',duration:'Per hour',image:2},
{id:'s4',kind:'service',title:'Website development',name:'Rose C. Charles',category:'Tech & IT',mode:'Remote',price:'$150',amount:150,rating:'4.7',reviews:41,duration:'7 days',image:3,portrait:3}];
export const requests:Listing[]=[
{id:'r1',kind:'request',title:'Fix a bathroom leak',category:'Home & Maintenance',mode:'On-site',place:'Pétion-Ville',price:'$80–150',amount:80},
{id:'r2',kind:'request',title:'Design a logo',category:'Design',mode:'Remote',price:'$50–150',amount:50}];
export const microjobs:Listing[]=[
{id:'m1',kind:'micro',title:'Translate a short doc',category:'Translation',mode:'Remote',price:'$15',amount:15,duration:'1 hr'},
{id:'m2',kind:'micro',title:'Photograph a property',category:'Photography',mode:'On-site',place:'Cap-Haïtien',price:'$25',amount:25,duration:'2h'}];
export const jobs:Listing[]=[
{id:'j1',kind:'job',title:'Customer Support Agent',name:'Wantiss Solutions',category:'Business',mode:'Remote',price:'$400–700/month',amount:400,employment:'Full-time',trust:['employer']},
{id:'j2',kind:'job',title:'Electrician',name:'Caribe Construction',category:'Construction',mode:'On-site',place:'Port-au-Prince',price:'$30–50/hr',amount:30,employment:'Contract',trust:['business']},
{id:'j3',kind:'job',title:'Graphic Designer',name:'Kreyol Media',category:'Design',mode:'Remote',price:'$25–35/hr',amount:25,employment:'Part-time'}];
export const allListings=[...professionals,...services,...requests,...microjobs,...jobs];
export function matches(item:Listing,query:string,category:string,filter:string,location:string){
 const q=query.trim().toLowerCase();
 return (!q||[item.title,item.name,item.category,item.place].join(' ').toLowerCase().includes(q))&&(category==='All'||item.category===category)&&(
 filter==='All'||filter===item.mode||filter==='Top rated'&&Number(item.rating)>=4.8||filter==='Under $50'&&item.amount<50||filter==='Available now'&&!!item.available||filter==='Near you'&&item.mode==='On-site'&&item.place===location||filter==='Verified'&&!!item.trust?.length);
}
