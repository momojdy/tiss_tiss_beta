// All data is synthetic V6 design fixture data, never live provider verification or payments.
export type Trust='Identity'|'Credentials'|'License'|'Business'|'Employer';
export const trustInfo:Record<Trust,string>={Identity:'The sample person’s identity was checked. This is not a criminal background check.',Credentials:'The sample qualifications relevant to this service were checked. This is not a guarantee of work quality.',License:'The sample professional license was checked for the relevant trade.',Business:'The sample business registration was checked.',Employer:'The sample employer identity or registration was checked.'};
export type Kind='active'|'professionals'|'services'|'requests'|'micro'|'jobs';
export type RecordItem={id:string;kind:Kind;title:string;name:string;category:string;icon:string;mode?:'Remote'|'On-site';price?:number;priceText?:string;rating?:number;reviews?:number;detail?:string;location?:string;trust?:Trust[];photo?:number;available?:boolean;employment?:string;experience?:string;language?:string;salaryMax?:number;period?:string};
export const categories=['Home & Maintenance','Design','Tech & IT','Education','Translation','Photography','Business','Construction','Automotive','Customization','Consultations','Personal Assistance'] as const;
export const locations=['Pétion-Ville, Haiti','Port-au-Prince, Haiti','Cap-Haïtien, Haiti','Jacmel, Haiti','All areas'];
export const rows:RecordItem[]=[
{id:'professionals-0',kind:'professionals',title:'Graphic Designer',name:'Jean M. Pierre',category:'Design',mode:'Remote',price:25,priceText:'$25/hr',rating:4.9,reviews:128,trust:['Identity','Credentials'],icon:'brush',photo:0,language:'English'},
{id:'professionals-1',kind:'professionals',title:'Plumber',name:'Marc A. Dorvil',category:'Home & Maintenance',mode:'On-site',price:40,priceText:'$40/hr',rating:4.8,reviews:96,location:locations[0],trust:['Identity','License'],icon:'wr',photo:1,language:'Haitian Creole'},
{id:'professionals-2',kind:'professionals',title:'Tutor (Math & Science)',name:'Nadine L. Paul',category:'Education',mode:'Remote',price:20,priceText:'$20/hr',rating:4.9,reviews:72,trust:['Identity'],icon:'cap',photo:2,language:'French'},
{id:'services-0',kind:'services',title:'Logo design',name:'Jean M. Pierre',category:'Design',mode:'Remote',price:35,priceText:'From $35',rating:4.9,reviews:128,detail:'3 days',trust:['Identity','Credentials'],icon:'brush',photo:0,available:true,language:'English'},
{id:'services-1',kind:'services',title:'Plumbing repair',name:'Marc A. Dorvil',category:'Home & Maintenance',mode:'On-site',price:40,priceText:'From $40',rating:4.8,reviews:96,detail:'On-site',location:locations[0],trust:['Identity','License'],icon:'wr',photo:1,available:true,language:'Haitian Creole'},
{id:'services-2',kind:'services',title:'Math & science tutoring',name:'Nadine L. Paul',category:'Education',mode:'Remote',price:20,priceText:'From $20',rating:4.9,reviews:72,detail:'Per hour',trust:['Identity'],icon:'cap',photo:2,available:true,language:'French'},
{id:'services-3',kind:'services',title:'Website development',name:'Rose C. Charles',category:'Tech & IT',mode:'Remote',price:150,priceText:'From $150',rating:4.7,reviews:41,detail:'7 days',icon:'code',photo:3,language:'English'},
{id:'requests-0',kind:'requests',title:'Fix bathroom plumbing leak',name:'$80 – $150',category:'Home & Maintenance',mode:'On-site',location:locations[0],price:80,detail:'Pétion-Ville, HT',icon:'wr'},
{id:'requests-1',kind:'requests',title:'Design a logo for my business',name:'$50 – $150',category:'Design',mode:'Remote',price:50,detail:'Remote',icon:'mon'},
{id:'micro-0',kind:'micro',title:'Translate a short document',name:'French to English · 1 opening',category:'Translation',mode:'Remote',price:15,detail:'Remote · 1 hour',icon:'tr',language:'French'},
{id:'micro-1',kind:'micro',title:'Photograph a property',name:'Cap-Haïtien · 2 openings',category:'Photography',mode:'On-site',location:locations[2],price:25,detail:'On-site · 2 hours',icon:'cam'},
{id:'jobs-0',kind:'jobs',title:'Customer Support Agent',name:'Wantiss Solutions',category:'Business',mode:'Remote',price:400,priceText:'$400 – $700',salaryMax:700,period:'month',detail:'/ month',employment:'Full-time',experience:'Entry level',trust:['Employer'],icon:'hs',language:'English'},
{id:'jobs-1',kind:'jobs',title:'Electrician',name:'Caribe Construction',category:'Construction',mode:'On-site',location:locations[1],price:30,priceText:'$30 – $50',salaryMax:50,period:'hour',detail:'/ hr',employment:'Contract',experience:'Experienced',trust:['Business'],icon:'bolt'},
{id:'jobs-2',kind:'jobs',title:'Graphic Designer',name:'Kreyol Media',category:'Design',mode:'Remote',price:25,priceText:'$25 – $35',salaryMax:35,period:'hour',detail:'/ hr',employment:'Part-time',experience:'Intermediate',icon:'pen',language:'French'},
{id:'active-0',kind:'active',title:'Logo design',name:'with Jean M. Pierre',category:'Design',detail:'Due Dec 3',icon:'brush'},
{id:'active-1',kind:'active',title:'Customer Support Agent',name:'Wantiss Solutions',category:'Business',detail:'Tue · 10:00 AM',icon:'brief'}
];
export type Filter={category:string;mode:string;location:string;min:string;max:string;rating:string;language:string;availability:boolean;credentials:boolean;turnaround:string;employment:string;experience:string;period:string;employerVerified:boolean};
export const initialFilter=():Filter=>({category:'',mode:'',location:'',min:'',max:'',rating:'',language:'',availability:false,credentials:false,turnaround:'',employment:'',experience:'',period:'',employerVerified:false});
export type SearchKind='services'|'professionals'|'jobs';
export const coords:Record<string,[number,number]>={'Pétion-Ville, Haiti':[18.512,-72.287],'Port-au-Prince, Haiti':[18.594,-72.307],'Cap-Haïtien, Haiti':[19.759,-72.201],'Jacmel, Haiti':[18.234,-72.534]};
export function near(a:string,b:string|undefined,radius:number){if(!b||a==='All areas'||a===b)return true;const p=coords[a],q=coords[b];if(!p||!q)return false;const rad=Math.PI/180;const h=Math.sin((q[0]-p[0])*rad/2)**2+Math.cos(p[0]*rad)*Math.cos(q[0]*rad)*Math.sin((q[1]-p[1])*rad/2)**2;return 6371*2*Math.asin(Math.sqrt(h))<=radius}
export function validRange(f:Filter,kind:SearchKind){const v=[f.min,f.max].filter(x=>x!=='').map(Number);return v.every(x=>Number.isFinite(x)&&x>=0)&&!(f.min!==''&&f.max!==''&&Number(f.min)>Number(f.max))&&!(kind==='jobs'&&v.length&&!f.period)}
export function matches(r:RecordItem,f:Filter,location:string,radius:number,remoteOnly:boolean,q=''){
 if(q&&!([r.title,r.name,r.category].join(' ').toLowerCase().includes(q.trim().toLowerCase())))return false;
 if(f.category&&r.category!==f.category)return false;
 const mode=f.mode||(remoteOnly?'Remote':'');if(mode&&r.mode!==mode)return false;
 if(r.mode==='On-site'&&!near(f.location||location,r.location,radius))return false;
 if(f.language&&r.language!==f.language)return false;
 if(r.kind==='jobs'){
 if(f.period&&r.period!==f.period)return false;
 if((f.min!==''||f.max!=='')&&!f.period)return false;
 if(f.min!==''&&(r.salaryMax??0)<Number(f.min))return false;
 if(f.max!==''&&(r.price??Infinity)>Number(f.max))return false;
 return (!f.employment||r.employment===f.employment)&&(!f.experience||r.experience===f.experience)&&(!f.employerVerified||!!r.trust?.some(t=>t==='Employer'||t==='Business'));
 }
 return (f.min===''||(r.price??-1)>=Number(f.min))&&(f.max===''||(r.price??Infinity)<=Number(f.max))&&(!f.rating||(r.rating??0)>=Number(f.rating))&&(!f.credentials||!!r.trust?.some(t=>t==='Credentials'||t==='License'))&&(!f.availability||!!r.available)&&(!f.turnaround||r.detail===f.turnaround);
}
