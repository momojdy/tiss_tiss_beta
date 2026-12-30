import {konsolissShortDate,bookingCopy,bookingNumber,bookingTerm,validBookingText} from './bookingCopy';
import {pendingAmount,pendingLabels,pendingDeadline,pendingRows,pendingTime,uuid,type HubRecord} from './hub/model';
import {requestMessageLayout} from './formLayout';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Modal,Pressable,RefreshControl,ScrollView,SectionList,Text,TextInput,View,useWindowDimensions} from 'react-native';
import Svg,{Path,Rect} from 'react-native-svg';
import {supabase} from '../../lib/supabase';
import KonsolissCheckout,{parseCheckoutSnapshot,parseCheckoutCards,type CheckoutSnapshot,type SavedCheckoutCard,type CheckoutChoice} from './KonsolissCheckout';
import KonsolissPaymentAccount from './KonsolissPaymentAccount';

type Palette={bg:string;tx:string;mu:string;ac:string;inp:string;bd:string};
type Props={t:Palette;copy:Record<string,string>;locale?:string;initialView?:'book'|'shipments'|'bookings';onHub?:()=>void;initialOrderId?:string;initialDraftId?:string;initialQuoteId?:string;initialRoute?:import('./konso/model').KonsoRoute;onClose:()=>void;onWarehouse?:(destination?:{pieceId?:string;orderId?:string;page?:'form'|'details'|'list'})=>void};
type Method='cbm'|'dims'|'future';
type Preflight={decision:'standard_priced'|'specialist_review'|'needs_information'|'unavailable';reasons:string[];estimate?:{status:string;total_cents?:number;version?:number};checkout_ready:false};
type Pack={id:number;kind:'dims'|'cbm';l:string;w:string;h:string;v:string;q:string;weight:string};
type RouteConfig={code:string;country:string;region:string;mode:'LCL'|'FCL';delivery:'pickup'|'door';requests_enabled:boolean;service_verified:boolean;checkout_enabled:boolean;price_published:boolean;density:number;rate_version?:number;max_cbm?:number};
type RightBalance={right_id:string;order_id:string;source_kind:string;purchased_cbm:number;active_cbm:number;total_released_cbm:number;acquired_at:string;tracking_due_at:string;cancel_until:string};
type CargoPiece={id:string;order_id:string;piece_reference:string;description:string|null;declared_category:string|null;declared_value_usd:number|null;declared_cbm:number;measured_cbm:number|null;measured_kg:number|null;received_at:string|null};
type PieceTracking={piece_id:string;tracking_number:string;status:string;first_carrier_scan_at:string|null};
type PaidBooking={konsoliss_consignment_pieces?:{count:number}[];id:string;created_at:string;status:string;physical_entitlement_cbm:number|null;paid_cents:number;accepted_scope:Record<string,unknown>;paid_at:string|null;terms_version:string;received_cbm:number;loaded_cbm:number};
type BookingContainer={order_id:string;container_id:string;container_number:string;container_status:'filling'|'filled'|'departed'|'arrived';package_count:number;loaded_count:number;allocated_cbm:number;loaded_cbm:number;staged_at:string|null;loaded_at:string|null;departed_at:string|null;arrived_at:string|null};
type BookingFinancialEvent={id:string;category:string;amount_cents:number;created_at:string};
type ServiceRequest={created_at:string;id:string;order_id:string;request_kind:string;description:string;status:string;decision_note:string|null};
type Quote={id:string;status:string;shipping_mode:string;country:string;region:string;delivery:string;physical_cbm:number|null;base_freight_cents:number|null;weight_surcharge_cents:number|null;requested_total_cents:number|null;approved_total_cents:number|null;approved_scope:Record<string,unknown>|null;quote_version:number;expires_at:string|null;created_at:string};
type HistoryEntry={kind:'order';record:PaidBooking}|{kind:'quote';record:Quote};
type Cursor={id:string;created_at:string};
export const historyStart=()=>({order:{cursor:null as Cursor|null,done:false},quote:{cursor:null as Cursor|null,done:false}});
export const historyCompare=(a:HistoryEntry,b:HistoryEntry)=>{const x=a.record,y=b.record;const us=(v:string)=>Number((v.match(/\.(\d+)/)?.[1]||'').padEnd(6,'0').slice(3,6));return Date.parse(y.created_at)-Date.parse(x.created_at)||us(y.created_at)-us(x.created_at)||(x.id===y.id?a.kind.localeCompare(b.kind):x.id>y.id?-1:1)};
export const cursorFilter=(c:Cursor)=>{if(!/^[0-9a-f-]{36}$/i.test(c.id)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(c.created_at))throw Error('Invalid booking cursor');return 'created_at.lt.'+c.created_at+',and(created_at.eq.'+c.created_at+',id.lt.'+c.id+')'};
export function supportPage<T extends Cursor>(rows:T[]){
 if(!Array.isArray(rows))throw Error('Missing service history');
 const last=rows[49];
 return {items:rows.slice(0,50),next:rows.length>50?{id:last.id,created_at:last.created_at}:null};
}
export function mergeBookingHistory(orders:PaidBooking[],quotes:Quote[],pos:ReturnType<typeof historyStart>){
 const all:HistoryEntry[]=[...orders.map(record=>({kind:'order' as const,record})),...quotes.map(record=>({kind:'quote' as const,record}))];const page=all.sort(historyCompare).slice(0,30);
 const paid=page.flatMap(e=>e.kind==='order'?[e.record]:[]),quoted=page.flatMap(e=>e.kind==='quote'?[e.record]:[]);
 const next={...pos};for(const kind of ['order','quote'] as const){const consumed=page.filter(e=>e.kind===kind),last=consumed[consumed.length-1]?.record,count=kind==='order'?orders.length:quotes.length;next[kind]={cursor:last?{id:last.id,created_at:last.created_at}:pos[kind].cursor,done:pos[kind].done||(count<=30&&consumed.length===count)}}
 return {page,paid,quoted,next};
}
export function bookingHistoryGroup(value:string,now:Date,locale:string,tx:(key:string,fallback:string)=>string){
 const d=new Date(value),day=(x:Date)=>Date.UTC(x.getFullYear(),x.getMonth(),x.getDate())/86400000,n=day(now)-day(d);
 if(!Number.isFinite(n)||n>=90)return {key:'earlier',title:tx('history.earlier','Earlier')};
 if(n<=0)return {key:'today',title:tx('history.today','Today')};
 if(n===1)return {key:'yesterday',title:tx('history.yesterday','Yesterday')};
 if(n<7){let title:string;try{title=d.toLocaleDateString(locale,{weekday:'long'})}catch{title=d.toLocaleDateString('en',{weekday:'long'})}return {key:'day'+n,title}};
 if(n<14)return {key:'lastWeek',title:tx('history.lastWeek','Last week')};
 if(n<30){const w=Math.floor(n/7);return {key:'week'+w,title:tx('history.weeksAgo','{count} weeks ago').replace('{count}',String(w))}}
 if(n<60)return {key:'lastMonth',title:tx('history.lastMonth','Last month')};
 return {key:'twoMonths',title:tx('history.twoMonths','2 months ago')};
}
const R='#A90E02',C='#FFFBD4',GOLD='#F2D179',COPPER='#E8935A',GREEN='#5FD38A';
const presets=[.02,.10,.30,.50,1],factors={cm:.01,mm:.001,m:1,in:.0254,ft:.3048},units=['cm','mm','m','in','ft'] as const;

const num=bookingNumber;
const fmt=(n:number)=>Number.isFinite(n)?String(Number(n.toPrecision(10))):'';
const idempotency=()=> 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.floor(Math.random()*16);return (c==='x'?r:(r&3|8)).toString(16)});
const newPack=(id:number):Pack=>({id,kind:'dims',l:'',w:'',h:'',v:'',q:'1',weight:''});
const countries=[['HT','Haiti'],['US','United States'],['DO','Dominican Republic']];
const regions=[['PAP','Port-au-Prince'],['CAP','Cap-Haïtien'],['CAY','Les Cayes'],['OTHER','Other region']];
type BookingIconName='warehouse'|'truck'|'lock'|'box'|'measure'|'emptyBox'|'check'|'close'|'down'|'up';
const iconPaths:Record<BookingIconName,string>={warehouse:'M3 10 12 4l9 6v11H3z M8 21v-8h8v8 M8 16h8 M8 19h8',truck:'M2 6h13v11H2z M15 10h4l3 4v3h-7 M6 17v2m12-2v2 M4 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0 M16 19a2 2 0 1 0 4 0 2 2 0 1 0-4 0',lock:'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',box:'M12 3 21 8v9l-9 5-9-5V8z M3 8l9 5 9-5 M12 13v9 M7.5 5.5l9 5',measure:'M5 8h12v12H5z M5 8l5-5h12v12l-5 5 M17 8l5-5 M2 8v12 M1 8h2 M1 20h2 M5 23h12 M5 22v2 M17 22v2',emptyBox:'M4 10 12 14 20 10v9l-8 4-8-4z M4 10 1 6l8-4 3 4 3-4 8 4-3 4 M12 14v9 M4 10l8-4 8 4',check:'M5 12l4 4L19 6',close:'M6 6l12 12 M18 6 6 18',down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6'};
function BookingIcon({name,color,size=20}:{name:BookingIconName;color:string;size?:number}){return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no"><Path d={iconPaths[name]} stroke={color} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></Svg>}
export default function KonsolissBookSpace({t,copy,locale='en',initialView='book',initialOrderId,initialQuoteId,initialDraftId,initialRoute,onClose,onWarehouse,onHub}:Props){
 const {height}=useWindowDimensions();
 const local=useCallback((fallback:string)=>bookingCopy(locale,fallback),[locale]);
 const term=(code?:string|null)=>bookingTerm(locale,code);
 const cash=(c:number|null|undefined)=>c==null?'—':'$'+(c/100).toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
 const [country,setCountry]=useState(initialRoute?.country||'HT'),[region,setRegion]=useState(initialRoute?.region||'PAP'),[mode,setMode]=useState<'LCL'|'FCL'>(initialRoute?.shipping_mode==='FCL'?'FCL':'LCL'),[door,setDoor]=useState(initialRoute?.delivery==='door');
 const [drop,setDrop]=useState<''|'country'|'region'>('');
 const [method,setMethod]=useState<Method>('cbm'),[space,setSpace]=useState('0.50'),[weight,setWeight]=useState('250'),[weightUnknown,setWeightUnknown]=useState(false);
 const [dimUnit,setDimUnit]=useState<keyof typeof factors>('cm'),[weightUnit,setWeightUnit]=useState<'kg'|'lb'>('kg');
 const [packs,setPacks]=useState<Pack[]>([newPack(1)]),[nextPack,setNextPack]=useState(2);
 const [fclCount,setFclCount]=useState('1'),[category,setCategory]=useState('unknown'),[battery,setBattery]=useState('installed');
 const [value,setValue]=useState(''),[valueUnknown,setValueUnknown]=useState(true),[description,setDescription]=useState(''),[address,setAddress]=useState('');
 const [cargoOpen,setCargoOpen]=useState(false),[inspectionOpen,setInspectionOpen]=useState(false),[guaranteeOpen,setGuaranteeOpen]=useState(true);
 const [terms,setTerms]=useState(false),[truth,setTruth]=useState(false);
 const [step,setStep]=useState<'edit'|'review'|'checkout'|'sent'|'quotes'|'quoteReview'|'acknowledged'|'serviceRequests'|'bookingDetails'|'serviceRequestForm'|'pieceDeclaration'|'pieceTracking'>(initialView!=='book'?'serviceRequests':'edit'),[quote,setQuote]=useState<Quote|null>(null),[scopeAgreed,setScopeAgreed]=useState(false);
 const openedInitial=useRef(false);
 const [quotes,setQuotes]=useState<Quote[]>([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[backend,setBackend]=useState<Record<string,any>|null>(null);
 const [preflight,setPreflight]=useState<{key:string;data:Preflight}|null>(null);
 const [drafts,setDrafts]=useState<HubRecord[]>([]),[confirmId,setConfirmId]=useState(''),[clock,setClock]=useState(Date.now);
 const [resumeLabel,cancelLabel,confirmLabel,keepLabel,expiredLabel,disabledLabel]=pendingLabels(locale);
 const [checkout,setCheckout]=useState<{id:string;deadline:number;goods:string;resumed:boolean;key:string;data:CheckoutSnapshot;owner:string}|null>(null);
 const [cards,setCards]=useState<SavedCheckoutCard[]|null>(null);
 const [choice,setChoice]=useState<CheckoutChoice>({method:'wallet',cardId:null});
 const [paymentPage,setPaymentPage]=useState<'wallet'|'addcard'|null>(null);
 const localeRef=useRef(locale);localeRef.current=locale;
 const checkoutOwner=useRef<string|null>(null),checkoutGeneration=useRef(0),alive=useRef(true),accountEpoch=useRef(0),accountId=useRef<string|null>(null);
 useEffect(()=>{alive.current=true;const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
  const next=session?.user.id||null,previous=accountId.current;accountId.current=next;
  if((previous&&previous!==next)||event==='SIGNED_OUT'||(checkoutOwner.current&&next!==checkoutOwner.current)){
   setAddress('');setDescription('');setValue('');setValueUnknown(true);setPieceValue('');setPieceVolume('');setScopeAgreed(false);setExpandedKey(undefined);accountEpoch.current++;checkoutGeneration.current++;historyPosition.current=historyStart();historyLock.current=false;setHistoryLoading(false);setHistoryMore(false);setHistoryError('');checkoutOwner.current=null;setCheckout(null);setCards(null);setChoice({method:'wallet',cardId:null});setPaymentPage(null);setPreflight(null);setQuote(null);setDrafts([]);setConfirmId('');setQuotes([]);setPaidBookings([]);setBookingContainers([]);setDetailOrder(null);setFinancialEvents([]);setServiceRequests([]);setSupportCursor(null);setPieces([]);setPieceTracking([]);setRightBalances([]);setRequestOrder(null);setActivePiece(null);setRequestReason('');setPieceRef('');setPieceDescription('');setPieceTrack('');requestId.current=null;requestIdentity.current={signature:'',key:''};setStep(initialView==='book'?'edit':'serviceRequests');setTerms(false);setTruth(false);setNotice(bookingCopy(localeRef.current,'Sign in again to continue booking.'));
  }
 });return()=>{alive.current=false;accountEpoch.current++;checkoutGeneration.current++;subscription.unsubscribe()}},[]);
 const [content,setContent]=useState<{locale:string;values:Record<string,string>}|null>(null);
 const [routes,setRoutes]=useState<RouteConfig[]|null>(null),[configError,setConfigError]=useState(false),[configRevision,setConfigRevision]=useState(0);
 const [paidBookings,setPaidBookings]=useState<PaidBooking[]>([]),[serviceRequests,setServiceRequests]=useState<ServiceRequest[]>([]);
 const [historyLoading,setHistoryLoading]=useState(false),[historyMore,setHistoryMore]=useState(false),[historyError,setHistoryError]=useState(''),[retryAppend,setRetryAppend]=useState(false);
 const [supportCursor,setSupportCursor]=useState<Cursor|null>(null);
 const historyPosition=useRef(historyStart()),historyLock=useRef(false);
 const [bookingContainers,setBookingContainers]=useState<BookingContainer[]>([]);
 const [detailOrder,setDetailOrder]=useState<string|null>(null),[financialEvents,setFinancialEvents]=useState<BookingFinancialEvent[]>([]);
 const [pieces,setPieces]=useState<CargoPiece[]>([]),[pieceTracking,setPieceTracking]=useState<PieceTracking[]>([]),[rightBalances,setRightBalances]=useState<RightBalance[]>([]);
 const [pieceRef,setPieceRef]=useState(''),[pieceDescription,setPieceDescription]=useState(''),[pieceCategory,setPieceCategory]=useState('general');
 const [pieceValue,setPieceValue]=useState(''),[pieceVolume,setPieceVolume]=useState(''),[activePiece,setActivePiece]=useState<string|null>(null),[pieceTrack,setPieceTrack]=useState('');
 const [eligibility,setEligibility]=useState<{order:string;rows:{container?:string;cbm:number;result:string}[]}|null>(null);
 const [requestOrder,setRequestOrder]=useState<string|null>(null),[requestKind,setRequestKind]=useState<'refund'|'return'|'alternative_service'|'claim'>('refund'),[requestReason,setRequestReason]=useState('');
 const requestId=useRef<string|null>(null);
 const submitLock=useRef(false);
 const requestIdentity=useRef<{signature:string;key:string}>({signature:'',key:''});
 const rule=local('Ordinary refunds are available for 12 days after payment while paid space is at or below 57%. If the container is not full by its published fill deadline, you qualify for a wallet refund even after these limits.');
 const outcomes:Record<string,string>={within_window:'Within the cancellation window',time_closed:'The 12-day window has ended',fill_closed:'Paid space exceeds 57%',missed_fill:'Fill deadline missed · Eligible for wallet refund'};
 useEffect(()=>{
  if(step!=='serviceRequestForm'||!requestOrder||requestKind!=='refund')return;
  const epoch=accountEpoch.current;
  let current=true;
  const refresh=async()=>{
   try{
    const result=await supabase.rpc('konsoliss_booking_refund_window',{p_order:requestOrder});
    if(current&&epoch===accountEpoch.current)setEligibility({order:requestOrder,rows:!result.error&&Array.isArray(result.data)?result.data:[]});
   }catch{if(current&&epoch===accountEpoch.current)setEligibility({order:requestOrder,rows:[]})}
  };
  void refresh();const timer=setInterval(refresh,60000);
  return()=>{current=false;clearInterval(timer)};
 },[step,requestOrder,requestKind]);
 const tx=useCallback((key:string,fallback:string)=>{
  const published=(content?.locale===locale?content.values['bookspace.'+key]:undefined)||copy['bookspace.'+key];
  return validBookingText(fallback,published)?published:local(fallback);
 },[content,copy,locale,local]);
 const dark=t.bg!=='#FFFBD4',paper=dark?'#241a18':'#FFF9DF',line=dark?'rgba(255,251,212,.18)':'rgba(169,14,2,.16)',ink=t.tx,muted=t.mu,accent=R;
 const bump=useCallback(()=>{setTerms(false);setTruth(false);setNotice('')},[]);
 useEffect(()=>{
  let active=true,request=0;
  setContent(null);
  const load=async()=>{
   const id=++request;
   try{
    const res=await supabase.rpc('konsoliss_public_booking_copy',{p_locale:locale});
    if(active&&id===request&&!res.error&&res.data&&typeof res.data==='object'&&!Array.isArray(res.data))setContent({locale,values:res.data});
   }catch{/* Preserve the last known wording for this language. */}
  };
  void load();
  const sub=AppState.addEventListener('change',state=>{if(state==='active')void load()});
  return()=>{active=false;sub.remove()};
 },[locale]);
 useEffect(()=>{
  if(step!=='edit')return;
  let active=true,inflight=false;
  const load=async()=>{
   if(!active||inflight)return;
   inflight=true;
   try{
    const {data,error}=await supabase.rpc('konsoliss_booking_config');
    if(error||!Array.isArray(data))throw Error();
    if(active){setRoutes((data as RouteConfig[]).filter(r=>r.requests_enabled===true));setConfigError(false);}
   }catch{if(active){setRoutes([]);setConfigError(true);}}
   finally{inflight=false}
  };
  void load();
  const sub=AppState.addEventListener('change',state=>{if(state==='active')void load()});
  const timer=setInterval(()=>{if(AppState.currentState==='active')void load()},30000);
  return()=>{active=false;sub.remove();clearInterval(timer)};
 },[configRevision,step]);
 const updatePack=(id:number,key:keyof Pack,v:string)=>{setPacks(xs=>xs.map(p=>p.id===id?{...p,[key]:v}:p));bump()};
 const calc=useMemo(()=>{
  const lines=packs.map(p=>{const q=num(p.q),volume=p.kind==='dims'?num(p.l)*num(p.w)*num(p.h)*factors[dimUnit]**3:num(p.v);
   const gross=num(p.weight)*(weightUnit==='lb'?.45359237:1);
   return{volume:volume*q,weight:gross*q,valid:q>0&&q<=100000&&Number.isInteger(q)&&Number.isFinite(volume)&&volume>0&&(p.kind!=='dims'||[p.l,p.w,p.h].every(v=>Number.isFinite(num(v))&&num(v)>0&&num(v)*factors[dimUnit]<=100)),weightValid:Number.isFinite(gross)&&gross>0}});
  const rawPhysical=method==='dims'?lines.reduce((a,x)=>a+x.volume,0):num(space);
  const rawKg=weightUnknown?null:method==='dims'?lines.reduce((a,x)=>a+x.weight,0):num(weight)*(weightUnit==='lb'?.45359237:1);
  const physical=Number(rawPhysical.toFixed(6));
  const kg=rawKg===null?null:Number(rawKg.toFixed(4));
  const valid=Number.isFinite(rawPhysical)&&rawPhysical>=.02&&rawPhysical<=68&&physical>=.02&&(method!=='dims'||lines.every(p=>p.valid&&(weightUnknown||p.weightValid)));
  const validKg=kg==null||(Number.isFinite(kg)&&kg>0&&rawKg!==null&&rawKg<=80000);
  return{physical,kg,valid,validKg,lines};
 },[packs,dimUnit,method,space,weightUnknown,weightUnit,weight]);

 const countryOptions:string[][]=routes===null?countries:[...new Set(routes.filter(r=>r.mode===mode).map(r=>r.country))].sort((a,b)=>a==='HT'?-1:b==='HT'?1:a.localeCompare(b)).map(code=>{
  const known=countries.find(x=>x[0]===code);return [code,known?local(known[1]):code];
 });
 const regionOptions:string[][]=routes===null?regions:[...new Set(routes.filter(r=>r.country===country&&r.mode===mode).map(r=>r.region))].sort((a,b)=>a==='PAP'?-1:b==='PAP'?1:a.localeCompare(b)).map(code=>{
  const known=regions.find(x=>x[0]===code);return [code,known?local(known[1]):code];
 });
 const pickupAvailable=!!routes?.some(r=>r.country===country&&r.mode===mode&&r.region===region&&r.delivery==='pickup');
 const doorAvailable=!!routes?.some(r=>r.country===country&&r.mode===mode&&r.region===region&&r.delivery==='door');
 const routeRecord=routes?.find(r=>r.country===country&&r.mode===mode&&r.delivery===(door?'door':'pickup')&&r.region===region);
 const route=routeRecord?.code||'';
 useEffect(()=>{if(!routes)return;if(countryOptions.length&&!countryOptions.some(x=>x[0]===country)){setCountry(countryOptions[0][0]);bump();return;}if(regionOptions.length&&!regionOptions.some(x=>x[0]===region)){setRegion(regionOptions[0][0]);bump();return;}if(door&&!doorAvailable&&pickupAvailable){setDoor(false);bump();}else if(!door&&!pickupAvailable&&doorAvailable){setDoor(true);bump();}},[routes,country,region,mode,door,pickupAvailable,doorAvailable,bump]);
 useEffect(()=>{setTerms(false);setTruth(false)},[route]);

 const electronics=category==='electronics'||category==='battery';
 const selectBattery=(kind:string)=>{
  setCategory(kind==='none'?'electronics':'battery');
  setBattery(kind);
  bump();
 };
 const unsupported=category==='battery'&&battery==='damaged';
 const countValid=Number.isInteger(num(fclCount))&&num(fclCount)>0&&num(fclCount)<=100;
 const valid=mode==='FCL'?countValid:calc.valid&&calc.validKg&&calc.physical<=(routeRecord?.max_cbm??68);
 const exceptionCandidate=mode==='FCL'||category==='battery'||category==='special';
 const standardUnavailable=mode==='LCL'&&!exceptionCandidate&&routeRecord?.price_published!==true;
 const includedKg=calc.valid&&routeRecord&&Number.isFinite(routeRecord.density)&&routeRecord.density>0?calc.physical*routeRecord.density:null;
 const estimateKey=JSON.stringify([route,calc.physical,calc.kg,mode,configRevision,routeRecord?.price_published,routeRecord?.density,routeRecord?.rate_version]);
 useEffect(()=>{let active=true;if(!route||mode!=='LCL'||!calc.valid||!calc.validKg){setBackend(null);return()=>{active=false}};
 setBackend(null);
 const timer=setTimeout(async()=>{try{
  const {data,error}=await supabase.rpc('konsoliss_booking_estimate',{p_route_code:route,p_cbm:calc.physical,p_weight_kg:calc.kg});
  if(error||!data||data.status!=='estimate_only'||data.route!==route||data.version!==routeRecord?.rate_version||
     data.cbm!==calc.physical||![data.base_cents,data.weight_cents,data.total_cents].every(n=>Number.isSafeInteger(n)&&n>=0)||
     data.base_cents+data.weight_cents!==data.total_cents)throw Error();
  if(active)setBackend({...data,estimateKey});
 }catch{if(active)setBackend({estimateKey,status:'failed'})}},220);
 return()=>{active=false;clearTimeout(timer)};
 },[route,calc.physical,calc.kg,calc.valid,calc.validKg,mode,estimateKey]);
 const amount=backend?.estimateKey===estimateKey&&backend?.status==='estimate_only'?Number(backend.total_cents):null;
 const base=backend?.estimateKey===estimateKey&&backend?.status==='estimate_only'?Number(backend.base_cents):null;
 const surcharge=backend?.estimateKey===estimateKey&&backend?.status==='estimate_only'?Number(backend.weight_cents):null;
 const estimateFailed=valid&&!unsupported&&!exceptionCandidate&&!standardUnavailable&&backend?.estimateKey===estimateKey&&backend.status==='failed';
 const estimateText=unsupported||standardUnavailable||estimateFailed?local('Not available'):!valid?'—':exceptionCandidate?local('Price pending'):amount!=null?cash(amount):local('Calculating…');
 const box=(children:React.ReactNode,extra:object={})=><View style={[{borderWidth:.5,borderColor:line,borderRadius:8,padding:11,marginBottom:12,backgroundColor:paper},extra]}>{children}</View>;
 const text=(s:string,size=12,color=ink,bold=false,extra:object={})=><Text style={[{fontSize:size,color,fontWeight:bold?'500':'400',lineHeight:size*1.46},extra]}>{s}</Text>;
 const heading=(s:string)=>text(s,13,ink,true,{marginBottom:9});
 const input=(v:string,onChange:(x:string)=>void,placeholder:string,keyboard:'decimal-pad'|'default'='decimal-pad')=><TextInput value={v} onChangeText={x=>{onChange(x);bump()}} placeholder={placeholder} placeholderTextColor={muted} keyboardType={keyboard} style={{height:39,backgroundColor:t.inp,color:ink,borderColor:line,borderWidth:.5,borderRadius:6,paddingHorizontal:10,fontSize:13,marginTop:5}}/>;
 const btn=(label:string,enabled:boolean,selected:boolean,action:()=>void,small=false,icon?:BookingIconName,locked=false)=><Pressable disabled={!enabled} accessibilityRole="button" accessibilityState={{selected,disabled:!enabled}} onPress={action}
  style={{minHeight:small?32:38,paddingVertical:small?5:8,paddingHorizontal:small?5:8,backgroundColor:!enabled?(dark?'#241a18':'#EEE9DD'):selected?R:paper,borderWidth:selected?0:.5,borderColor:line,borderRadius:6,alignItems:'center',justifyContent:'center',flex:1,flexDirection:icon&&['warehouse','truck'].includes(icon)?'row':'column',gap:3}}>
  {icon?<BookingIcon name={icon} color={!enabled?muted:selected?C:ink} size={icon==='warehouse'||icon==='truck'?13:14}/>:null}{text(label,small?11:12,!enabled?muted:selected?C:ink,true,{textAlign:'center',flexShrink:1})}{locked?<BookingIcon name="lock" color={muted} size={11}/>:null}</Pressable>;
 const select=(name:'country'|'region',label:string,value:string,choices:string[][])=><View style={{marginBottom:8}}>
  {text(label,11,ink,true)}
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={()=>setDrop(drop===name?'':name)} style={{backgroundColor:t.inp,borderWidth:.5,borderColor:line,borderRadius:6,padding:10,marginTop:5,flexDirection:'row',justifyContent:'space-between'}}>
   {text(choices.find(x=>x[0]===value)?.[1]||value,13)}<BookingIcon name="down" color={accent} size={16}/>
  </Pressable>
  {drop===name?<View style={{backgroundColor:paper,borderColor:line,borderWidth:.5,borderRadius:6,marginTop:3}}>
   {choices.map(([k,label])=><Pressable key={k} onPress={()=>{if(name==='country'){setCountry(k);setRegion('');setDoor(false)}else setRegion(k);setDrop('');bump()}} style={{paddingVertical:12,paddingHorizontal:11,borderBottomWidth:.5,borderColor:line}}>{text(label,12,k===value?accent:ink,k===value)}</Pressable>)}
  </View>:null}
 </View>;
 const pill=(...children:React.ReactNode[])=><View style={{flexDirection:'row',gap:6,marginBottom:8}}>{children}</View>;
 const check=(checked:boolean,label:string,action:()=>void,extra:object={})=><Pressable accessibilityRole="checkbox" accessibilityState={{checked}} onPress={action} style={[{flexDirection:'row',alignItems:'flex-start',gap:8,paddingVertical:5},extra]}><Svg width={17} height={17} viewBox="0 0 24 24" fill="none"><Rect x={3} y={3} width={18} height={18} rx={3} stroke={checked?accent:muted} strokeWidth={1.4}/>{checked?<Path d={iconPaths.check} stroke={accent} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/>:null}</Svg><View style={{flex:1}}>{text(label,12)}</View></Pressable>;
 const footer=(label:string,onPress:()=>void,disabled=false)=><Pressable disabled={disabled||busy} onPress={onPress} accessibilityRole="button" style={{paddingVertical:13,paddingHorizontal:18,backgroundColor:disabled||busy?'#B5A891':R,borderRadius:9,alignItems:'center',marginTop:12}}>
  {busy?<ActivityIndicator color={C}/>:text(label,12,C,true)}</Pressable>;
 const packagePayload=mode==='LCL'&&method==='dims'?packs.map(p=>({kind:p.kind,q:num(p.q),...(p.kind==='dims'?{l:num(p.l),w:num(p.w),h:num(p.h),dimension_unit:dimUnit}:{v:num(p.v)}),...(!weightUnknown?{weight:num(p.weight),weight_unit:weightUnit}:{})})):[];
 const requestDetails={p_route:route,p_cbm:mode==='LCL'?calc.physical:null,p_weight:mode==='LCL'?calc.kg:null,p_containers:mode==='FCL'?num(fclCount):null,p_category:category,p_description:description.trim(),p_value:valueUnknown?null:num(value),p_address:door?address.trim():null,p_packages:packagePayload,p_battery:category==='battery'?battery:null};
 const signature=JSON.stringify(requestDetails);
 const reviewKey=JSON.stringify([signature,routeRecord?.rate_version,routeRecord?.service_verified,routeRecord?.checkout_enabled,routeRecord?.price_published,terms,truth]);
 const reviewKeyRef=useRef(reviewKey);reviewKeyRef.current=reviewKey;
 const checked=preflight?.key===reviewKey?preflight.data:null;
 const reviewAmount=checked?.estimate?.status==='estimate_only'&&typeof checked.estimate.total_cents==='number'?checked.estimate.total_cents:null;
 const review=async()=>{
  const epoch=accountEpoch.current;
  if(submitLock.current||busy)return;
  if(!route||routes===null||!valid||unsupported||!terms||!truth||(door&&address.trim().length<8)||(!valueUnknown&&(!Number.isFinite(num(value))||num(value)<0))){setNotice(local('Check the shipment details and merchandise value before continuing.'));return}
  submitLock.current=true;setBusy(true);setNotice('');setPreflight(null);
  try{
   const {data,error}=await supabase.rpc('konsoliss_booking_preflight',requestDetails);
   if(!alive.current||epoch!==accountEpoch.current||reviewKeyRef.current!==reviewKey)return;
   if(error||!data)throw new Error(error?.message||'Could not verify shipping details. Please retry.');
   const result=data as Preflight;
   if(result.decision==='needs_information'){setNotice(local('Please check the shipment measurements, delivery details and goods declaration.'));return}
   if(result.decision==='unavailable'){setNotice(local('This shipment is not currently available. Please check your route and goods.'));return}
   if(result.checkout_ready!==false||!['standard_priced','specialist_review'].includes(result.decision))throw new Error('Could not verify the current booking status.');
   setPreflight({key:reviewKey,data:result});setStep('review');
  }catch{if(alive.current&&epoch===accountEpoch.current&&reviewKeyRef.current===reviewKey)setNotice(copy['hub.error'])}
  finally{submitLock.current=false;setBusy(false)}
 };
 const ticking=!!drafts.length||!!(checkout&&checkout.deadline>clock);
 useEffect(()=>{if(!ticking)return;const tick=()=>{const now=Date.now();setClock(now);setDrafts(rows=>rows.some(r=>(r.deadline??0)<=now)?rows.filter(r=>(r.deadline??0)>now):rows)};
 const timer=setInterval(tick,1000);const sub=AppState.addEventListener('change',state=>{if(state==='active')tick()});return()=>{clearInterval(timer);sub.remove()}},[ticking]);
 const openCheckout=async(id?:string)=>{
  const resumed=!!id&&(step!=='checkout'||!!checkout?.resumed);
  if(submitLock.current||busy||(!id&&(checked?.decision!=='standard_priced'||reviewAmount===null||!Number.isSafeInteger(checked.estimate?.version))))return;
  const version=checked?.estimate?.version as number;
  const generation=++checkoutGeneration.current;
  const current=()=>alive.current&&generation===checkoutGeneration.current&&(resumed||reviewKeyRef.current===reviewKey);
  submitLock.current=true;setBusy(true);setNotice('');
  try{
   const auth=await supabase.auth.getUser();const owner=auth.data.user?.id;
   if(!current())return;
   if(auth.error||!owner||checkoutOwner.current&&checkoutOwner.current!==owner)throw new Error('Sign in again to continue booking.');
   checkoutOwner.current=owner;
   const [preview,methods]=await Promise.all([supabase.rpc('konsoliss_pending_checkout',id?{p_action:'resume',p_id:id}:{p_action:'start',p_request:{...requestDetails,p_expected_version:version,p_expected_cents:reviewAmount}}),Promise.resolve(supabase.rpc('get_my_payment_methods')).catch(()=>({data:null,error:true}))]);
   const latest=await supabase.auth.getUser();
   if(!current())return;
   if(latest.error||latest.data.user?.id!==owner)throw new Error('Your account changed. Review booking again.');
   if(preview.error)throw new Error(preview.error.message);
   const review=preview.data,raw=review?.snapshot,deadline=pendingDeadline(review?.expires,review?.now);
   if(!deadline||!uuid(review?.id)||(id&&review.id!==id))throw Error(expiredLabel);
   const snapshot=parseCheckoutSnapshot(raw,resumed?raw?.route:route,resumed?raw?.rate_version:version,resumed?raw?.total_cents:reviewAmount);
   if(!snapshot)throw new Error('Checkout information could not be verified.');
   const saved=methods.error?null:parseCheckoutCards(methods.data);
   setCards(saved);
   setChoice(prev=>({...prev,cardId:saved?.some(c=>c.id===prev.cardId)?prev.cardId:saved?.find(c=>c.is_default)?.id??saved?.[0]?.id??null}));
   setClock(Date.now());setCheckout({id:review.id,resumed,deadline,goods:review.category,key:reviewKey,data:snapshot,owner});setStep('checkout');
  }catch{if(current()){setCheckout(null);setCards(null);setStep(resumed?'serviceRequests':'review');setNotice(copy['hub.error'])}}
  finally{submitLock.current=false;if(alive.current)setBusy(false)}
 };
 const submit=async()=>{if(submitLock.current||busy)return;submitLock.current=true;setBusy(true);setNotice('');
  try{
   if(!route||!valid||unsupported||!terms||!truth||(door&&address.trim().length<8))throw new Error('Review the current shipment details before submitting.');
   const epoch=accountEpoch.current;const user=await supabase.auth.getUser();if(!alive.current||epoch!==accountEpoch.current)return;if(user.error||!user.data.user)throw new Error('Sign in to submit a reservation or quotation request.');
   if(!valueUnknown&&(!Number.isFinite(num(value))||num(value)<0))throw new Error('Enter a valid merchandise value or choose unknown value.');
   if(!checked||reviewKeyRef.current!==reviewKey)throw new Error('The booking details changed. Return to edit and review again.');
   if(checked.decision!=='specialist_review'||!exceptionCandidate)throw new Error('Standard shared-space bookings do not require a manual request.');
   if(requestIdentity.current.signature!==signature)requestIdentity.current={signature,key:idempotency()};
   const payload={p_key:requestIdentity.current.key,...requestDetails};
   const {data,error}=await supabase.rpc('konsoliss_booking_request_v2',payload);
   if(error)throw new Error(error.message);
   const {data:record,error:readErr}=await supabase.from('konsoliss_booking_quotes').select('id,status,shipping_mode,country,region,delivery,physical_cbm,base_freight_cents,weight_surcharge_cents,requested_total_cents,approved_total_cents,approved_scope,quote_version,expires_at,created_at').eq('id',data.id).eq('customer_id',user.data.user.id).single();
   if(readErr)throw readErr;
   if(!alive.current||epoch!==accountEpoch.current)return;
   setQuote(record);setStep('sent');
  }catch{setNotice(copy['hub.error'])}finally{submitLock.current=false;setBusy(false)}
 };
 const loadHistory=async(append=false,force=false)=>{
  if(historyLock.current||(!force&&busy)||append&&!historyMore&&!supportCursor)return;
  const epoch=accountEpoch.current;historyLock.current=true;setHistoryLoading(true);setRetryAppend(append);setHistoryError('');setNotice('');
  if(!append){setConfirmId('');setStep('serviceRequests')}
  const current=()=>alive.current&&epoch===accountEpoch.current;
  try{
   const auth=await supabase.auth.getUser(),owner=auth.data.user?.id;if(auth.error||!owner)throw Error('Sign in to see your bookings.');if(!current())return;accountId.current=owner;
   const pos=append?historyPosition.current:initialView==='shipments'||initialOrderId?{...historyStart(),quote:{cursor:null,done:true}}:initialQuoteId?{...historyStart(),order:{cursor:null,done:true}}:historyStart();
   let orders=supabase.from('konsoliss_booking_orders').select('id,created_at,status,physical_entitlement_cbm,paid_cents,accepted_scope,paid_at,terms_version,received_cbm,loaded_cbm,konsoliss_consignment_pieces(count)').eq('customer_id',owner).in('status',initialView==='shipments'?['reserved','held','fulfilling','ready','completed','cancelled']:['awaiting_verified_payment','reserved','held','fulfilling','ready','completed','cancelled']).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(31);
   let exceptions=supabase.from('konsoliss_booking_quotes').select('id,status,shipping_mode,country,region,delivery,physical_cbm,base_freight_cents,weight_surcharge_cents,requested_total_cents,approved_total_cents,approved_scope,quote_version,expires_at,created_at').eq('customer_id',owner).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(31);
   if(initialOrderId)orders=orders.eq('id',initialOrderId);if(initialQuoteId)exceptions=exceptions.eq('id',initialQuoteId);
   if(pos.order.cursor)orders=orders.or(cursorFilter(pos.order.cursor));if(pos.quote.cursor)exceptions=exceptions.or(cursorFilter(pos.quote.cursor));
   // Older support requests have their own cursor. A booking deep link must
   // never include a different booking's refund or return history.
   const fetchSupport=initialView!=='shipments'&&!initialQuoteId&&(!append||(!historyMore&&supportCursor));
   let support=supabase.from('konsoliss_customer_service_requests')
    .select('id,order_id,request_kind,description,status,decision_note,created_at')
    .eq('customer_id',owner).order('created_at',{ascending:false}).order('id',{ascending:false});
   if(initialOrderId)support=support.eq('order_id',initialOrderId);
   if(append&&supportCursor)support=support.or(cursorFilter(supportCursor));
   const [reviews,o,q,requests]=await Promise.all([
    append||initialView==='shipments'||initialQuoteId||initialOrderId?null:supabase.rpc('konsoliss_pending_checkout',{p_action:'list'}),
    pos.order.done?Promise.resolve({data:[],error:null}):orders,
    pos.quote.done?Promise.resolve({data:[],error:null}):exceptions,
    fetchSupport?support.limit(51):Promise.resolve({data:null,error:null})
   ]);
   const latest=await supabase.auth.getUser();if(!current())return;if(latest.error||latest.data.user?.id!==owner)throw Error('Session changed');
   if(reviews){setClock(Date.now());setDrafts(pendingRows(reviews.data));if(reviews.error)setHistoryError(copy['konso.bookingError'])}
   if(o.error||q.error||requests.error)throw Error(o.error?.message||q.error?.message||requests.error?.message||'Could not load booking history.');
   const {paid,quoted,next}=mergeBookingHistory((o.data||[]) as PaidBooking[],(q.data||[]) as Quote[],pos);
   const supportResult=fetchSupport?supportPage(requests.data as ServiceRequest[]):null;
   const shipments=paid.length?await supabase.rpc('konsoliss_my_booking_containers',{p_order_ids:paid.map(b=>b.id)}):{data:[],error:null};
   const shipmentOwner=await supabase.auth.getUser();if(!current())return;if(shipmentOwner.error||shipmentOwner.data.user?.id!==owner)throw Error('Session changed');if(shipments.error||!Array.isArray(shipments.data))throw Error(shipments.error?.message||'Could not load container information.');
   setBookingContainers(old=>append?[...old.filter(c=>!paid.some(b=>b.id===c.order_id)),...(shipments.data as BookingContainer[])]:shipments.data as BookingContainer[]);
   const combine=<T extends {id:string},>(old:T[],rows:T[])=>append?[...new Map([...old,...rows].map(r=>[r.id,r])).values()]:rows;
   setPaidBookings(old=>combine(old,paid));setQuotes(old=>combine(old,quoted));
   if(supportResult){
    setServiceRequests(old=>combine(old,supportResult.items));
    setSupportCursor(supportResult.next);
   }else if(!append){setServiceRequests([]);setSupportCursor(null)}
   historyPosition.current=next;setHistoryMore(!next.order.done||!next.quote.done);
  }catch(e){if(current())setHistoryError(copy['konso.bookingError'])}
  finally{if(current()){historyLock.current=false;setHistoryLoading(false);}}
 };
 useEffect(()=>{openedInitial.current=false;if(initialView!=='book'){void loadHistory(false,true)}},[initialView,initialOrderId,initialQuoteId]);
 const loadServiceRequests=async(force=false)=>loadHistory(false,force);
 const openBookingDetails=async(id:string)=>{
  if(busy||!paidBookings.some(b=>b.id===id))return;
  const epoch=accountEpoch.current;setBusy(true);setNotice('');setFinancialEvents([]);
  try{
   const auth=await supabase.auth.getUser(),owner=auth.data.user?.id;if(auth.error||!owner)throw Error('Sign in to see your booking.');
   if(!alive.current||epoch!==accountEpoch.current)return;
   const {data:order,error:oe}=await supabase.from('konsoliss_booking_orders').select('id,created_at,status,physical_entitlement_cbm,paid_cents,accepted_scope,paid_at,terms_version,received_cbm,loaded_cbm,konsoliss_consignment_pieces(count)').eq('id',id).eq('customer_id',owner).single();
   if(oe||!order)throw Error('Booking unavailable.');
   const {data:events,error:ee}=await supabase.from('konsoliss_booking_financial_events').select('id,category,amount_cents,created_at').eq('order_id',id).order('created_at',{ascending:true}).order('id',{ascending:true});
   if(ee)throw ee;
   const [cargo,rights,shipments]=await Promise.all([
    supabase.from('konsoliss_consignment_pieces').select('id,order_id,piece_reference,description,declared_category,declared_value_usd,declared_cbm,measured_cbm,measured_kg,received_at').eq('customer_id',owner).eq('order_id',id).order('created_at',{ascending:false}),
    supabase.from('konsoliss_rights_balance').select('right_id,order_id,source_kind,purchased_cbm,active_cbm,total_released_cbm,acquired_at,tracking_due_at,cancel_until').eq('customer_id',owner).eq('order_id',id),
    supabase.rpc('konsoliss_my_booking_containers',{p_order_ids:[id]})
   ]);if(shipments.error||!Array.isArray(shipments.data))throw Error(shipments.error?.message||'Could not load container information.');if(cargo.error||rights.error)throw Error(cargo.error?.message||rights.error?.message||'Could not load packages.');
   const ids=(cargo.data||[]).map(p=>p.id),tracking:PieceTracking[]=[];for(let i=0;i<ids.length;i+=100){const r=await supabase.from('konsoliss_piece_carrier_records').select('piece_id,tracking_number,status,first_carrier_scan_at').eq('customer_id',owner).in('piece_id',ids.slice(i,i+100));if(r.error)throw r.error;tracking.push(...(r.data||[]) as PieceTracking[])}
   const latest=await supabase.auth.getUser();if(!alive.current||epoch!==accountEpoch.current||latest.error||latest.data.user?.id!==owner)return;
   setBookingContainers(old=>[...old.filter(c=>c.order_id!==id),...(shipments.data as BookingContainer[])]);
   setPieces((cargo.data||[]) as CargoPiece[]);setRightBalances((rights.data||[]) as RightBalance[]);setPieceTracking(tracking);
   setPaidBookings(old=>old.map(b=>b.id===id?order as PaidBooking:b));setFinancialEvents((events||[]) as BookingFinancialEvent[]);setDetailOrder(id);setStep('bookingDetails');
  }catch(e){if(alive.current&&epoch===accountEpoch.current)setNotice(copy['konso.bookingError'])}
  finally{if(alive.current)setBusy(false)}
 };
 const detailBooking=paidBookings.find(b=>b.id===detailOrder);
 const sendServiceRequest=async()=>{
  if(busy||!requestOrder||requestReason.trim().length<10){setNotice(local('Enter at least ten characters describing your request.'));return}
  if(submitLock.current)return;
  const epoch=accountEpoch.current;
  submitLock.current=true;setBusy(true);setNotice('');try{
   if(!requestId.current)requestId.current=idempotency();
   const {error:e}=await supabase.rpc('konsoliss_customer_request_service',{
    p_order_id:requestOrder,p_kind:requestKind,p_reason:requestReason.trim(),p_key:requestId.current
   });
   if(!alive.current||accountEpoch.current!==epoch)return;if(e)throw Error();
   requestId.current=null;setRequestReason('');await loadServiceRequests(true);
  }catch{if(alive.current&&accountEpoch.current===epoch)setNotice(copy['hub.error'])}finally{submitLock.current=false;if(alive.current)setBusy(false)}
 };
 const declarePiece=async()=>{
  if(busy||!requestOrder||pieceRef.trim().length<4||pieceDescription.trim().length<3||
    !Number.isFinite(num(pieceValue))||num(pieceValue)<0||!Number.isFinite(num(pieceVolume))||num(pieceVolume)<=0){
   setNotice(local('Enter a piece reference, description, declared value and physical CBM.'));return;
  }
  if(submitLock.current)return;
  const epoch=accountEpoch.current;
  submitLock.current=true;setBusy(true);setNotice('');try{
   const {error:e}=await supabase.rpc('konsoliss_customer_declare_piece',{
    p_order_id:requestOrder,p_piece_reference:pieceRef.trim(),p_description:pieceDescription.trim(),
    p_category:pieceCategory,p_value_usd:num(pieceValue),p_cbm:num(pieceVolume)
   });if(!alive.current||accountEpoch.current!==epoch)return;if(e)throw Error();
   setPieceRef('');setPieceDescription('');setPieceValue('');setPieceVolume('');await loadServiceRequests(true);
  }catch{if(alive.current&&accountEpoch.current===epoch)setNotice(copy['hub.error'])}finally{submitLock.current=false;if(alive.current)setBusy(false)}
 };
 const submitTracking=async()=>{
  if(busy||!activePiece||pieceTrack.trim().length<6){setNotice(local('Enter your complete carrier tracking number.'));return}
  if(submitLock.current)return;
  const epoch=accountEpoch.current;
  submitLock.current=true;setBusy(true);setNotice('');try{
   const {error:e}=await supabase.rpc('konsoliss_customer_submit_piece_tracking',{
    p_piece_id:activePiece,p_tracking_number:pieceTrack.trim()
   });if(!alive.current||accountEpoch.current!==epoch)return;if(e)throw Error();
   setPieceTrack('');await loadServiceRequests(true);
  }catch{if(alive.current&&accountEpoch.current===epoch)setNotice(copy['hub.error'])}finally{submitLock.current=false;if(alive.current)setBusy(false)}
 };
 const reset=()=>{checkoutGeneration.current++;checkoutOwner.current=null;setPaymentPage(null);setCards(null);setChoice({method:'wallet',cardId:null});setCheckout(null);setStep('edit');setNotice('');setScopeAgreed(false);bump()};
 const quoteScope=(key:string):string=>{const v=quote?.approved_scope?.[key];return Array.isArray(v)?v.join(' · '):typeof v==='string'?v:v==null?local('Not specified'):String(v)};
 const acceptQuote=async()=>{if(!scopeAgreed||busy||!quote||quote.status!=='approved')return;if(submitLock.current)return;
  const epoch=accountEpoch.current;
  submitLock.current=true;setBusy(true);setNotice('');try{const {data,error:e}=await supabase.rpc('konsoliss_customer_acknowledge_quote',{p_quote_id:quote.id,p_quote_version:quote.quote_version});if(!alive.current||accountEpoch.current!==epoch)return;if(e)throw Error();if(!data||data.payment_taken!==false||data.space_reserved!==false)throw new Error('Unexpected checkout state; contact support.');setQuote({...quote,status:'accepted_awaiting_checkout'});setStep('acknowledged')}catch{if(alive.current&&accountEpoch.current===epoch)setNotice(copy['hub.error'])}finally{submitLock.current=false;if(alive.current)setBusy(false)}};
 const inline=(label:string,action:()=>void)=><Pressable accessibilityRole="button" disabled={busy} onPress={action} style={{paddingVertical:9,alignSelf:'flex-start'}}>{text(label,12,t.ac)}</Pressable>;
 const section=(children:React.ReactNode)=><View style={{paddingVertical:13,borderBottomWidth:.5,borderBottomColor:line,gap:4}}>{children}</View>;
 const statusColor=(status:string)=>['completed','ready','arrived'].includes(status)?(dark?'#79C99B':'#246944'):['departed','fulfilling'].includes(status)?(dark?'#91BCE8':'#245C91'):['cancelled','rejected','expired'].includes(status)?(dark?'#ED9489':'#A90E02'):['submitted','held','accepted_awaiting_checkout','filling'].includes(status)?(dark?'#E4BF79':'#8B550F'):(dark?'#C9B6E4':'#73539A');
 const statusLabel=(status:string)=>tx('bookingStatus.'+status,({awaiting_verified_payment:'Awaiting payment verification',submitted:'Submitted',approved:'Ready to review',accepted_awaiting_checkout:'Awaiting checkout',reserved:'Reserved',held:'On hold',fulfilling:'In progress',ready:'Ready',completed:'Completed',cancelled:'Cancelled',rejected:'Declined',expired:'Expired',filling:'Consolidating',filled:'Container filled',departed:'Departed',arrived:'Arrived'} as Record<string,string>)[status]||term(status));
 const containerState=(c:BookingContainer)=>c.loaded_count<c.package_count&&['departed','arrived'].includes(c.container_status)?'assignment_pending':c.container_status;
 const containerLabel=(c:BookingContainer)=>containerState(c)==='assignment_pending'?tx('history.assignmentPending','Loading confirmation pending'):statusLabel(c.container_status);
 const containerColor=(c:BookingContainer)=>statusColor(containerState(c)==='assignment_pending'?'held':c.container_status);
 const [expandedKey,setExpandedKey]=useState<string|null|undefined>(undefined);
 const fact=(name:string,value:string,color=ink)=><View style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:12}}>
  {text(name,11,muted,false,{flexShrink:1})}{text(value,11,color,false,{maxWidth:'60%',textAlign:'right',fontWeight:'600'})}
 </View>;
 const historyDate=(date:string)=>konsolissShortDate(date,locale);
 const progress=(order:PaidBooking,containers:BookingContainer[])=><>
  {text(tx('history.containerDetails','Containers & shipment progress'),11,ink,false,{fontWeight:'700',marginTop:5})}
  {[[tx('history.bookingDate','Booking date'),order.created_at],[tx('paidDate','Payment date'),order.paid_at]].map(([name,date])=>date&&name?<View key={name} style={{flexDirection:'row',alignItems:'center',gap:8}}>
   <View style={{width:8,height:8,borderRadius:4,backgroundColor:accent}}/><View style={{flex:1}}>{text(name,10.5)}</View>{text(historyDate(date),10,muted)}
  </View>:null)}
  {!containers.length?text(tx('history.noContainer','No container assigned yet.'),11,muted):null}
  {containers.map(c=><View key={c.container_id} style={{gap:8}}>
   {fact(c.container_number,containerLabel(c),containerColor(c))}
   {fact(tx('history.allocatedSpace','Allocated space'),(c.allocated_cbm==null?'—':Number(c.allocated_cbm).toLocaleString(locale,{minimumFractionDigits:3,maximumFractionDigits:6}))+' CBM')}
   {fact(tx('history.loadedSpace','Loaded space'),(c.loaded_cbm==null?'—':Number(c.loaded_cbm).toLocaleString(locale,{minimumFractionDigits:3,maximumFractionDigits:6}))+' CBM')}
   {fact(tx('history.packagesLoaded','Packages loaded'),c.loaded_count+' / '+c.package_count)}
   {[[c.loaded_at,tx('history.loadedRecorded','Latest loading recorded')],[c.departed_at,tx('history.departureRecorded','Container departure recorded')],[c.arrived_at,tx('history.arrivalRecorded','Container arrival recorded')]].map(([at,name])=><View key={name} style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{width:8,height:8,borderRadius:4,borderWidth:1,borderColor:at?accent:muted,backgroundColor:at?accent:'transparent'}}/><View style={{flex:1}}>{text(name||'',10.5,at?ink:muted)}</View>{text(at?historyDate(at):'—',10,muted)}
   </View>)}
  </View>)}
 </>;
 // Historical shipment layout from the pre-Hub Book Space screen. Only order and warehouse observations drive milestones.
 const shipmentDestination=(b:PaidBooking)=>{
  const scope=b.accepted_scope||{},place=regions.find(r=>r[0]===scope.region&&r[0]!=='OTHER')?.[1];
  const name=countries.find(c=>c[0]===scope.country)?.[1];
  return [place,name&&local(name)].filter(Boolean).join(', ');
 };
 const shipmentProgress=(b:PaidBooking,containers:BookingContainer[])=>{
  const count=b.konsoliss_consignment_pieces?.[0]?.count;
  const assigned=containers.reduce((sum,c)=>sum+c.package_count,0);
  const allAssigned=count!=null&&count>0&&assigned===count;
  const allLoaded=allAssigned&&containers.every(c=>c.loaded_count===c.package_count);
  const pickup=b.accepted_scope?.delivery==='pickup';
  const steps:[string,boolean,string?][]=[
   [local('Booking confirmed'),!!b.paid_at,b.paid_at?historyDate(b.paid_at):undefined],
   [local('Goods registered'),(count??0)>0,count==null?'—':undefined],
   [local('Warehouse received'),b.received_cbm>0,b.received_cbm>0?b.received_cbm+' CBM':undefined],
   [local('Container assigned'),allAssigned,assigned>0&&count?assigned+' / '+count:undefined],
   [local('Container departed'),allLoaded&&containers.every(c=>!!c.departed_at)],
   [local('Arrived at destination'),allLoaded&&containers.every(c=>!!c.arrived_at)],
   [pickup?local('Ready for collection'):local('Ready'),['ready','completed'].includes(b.status)]
  ];
  return <>{text(local('Progress'),11,ink,false,{fontWeight:'700',marginTop:6})}
   {steps.map(([phase,done,value])=><View key={phase} style={{flexDirection:'row',alignItems:'center',gap:8}}>
    <View style={{width:8,height:8,borderRadius:4,borderWidth:1,borderColor:done?accent:muted,backgroundColor:done?accent:'transparent'}}/>
    {text(phase,10.5,done?ink:muted,false,{flexShrink:1})}
    {text(value??(done?'✓':b.status==='cancelled'?'—':local('Pending')),9,muted,false,{marginLeft:'auto'})}
   </View>)}
  </>;
 };
 const rowTitle=(id:string,created:string,title:string,detail:string,right:string,status:string,action:()=>void,shipments:BookingContainer[]=[],order?:PaidBooking)=>{
  const expanded=expandedKey===undefined?!!order&&historyEntries[0]?.record.id===id:expandedKey===id,clr=statusColor(status);
  const destination=order?shipmentDestination(order):'',count=order?.konsoliss_consignment_pieces?.[0]?.count;
  const mode=order?.accepted_scope?.shipping_mode;
  const kind=mode==='LCL'?tx('sharedSpace','Shared space'):mode==='FCL'?tx('fullContainer','Full container'):'';
  return <View style={{backgroundColor:dark?'#2B201D':'#FFF8DF',borderWidth:.5,borderColor:dark?'rgba(255,251,212,.14)':'rgba(169,14,2,.13)',borderRadius:15,overflow:'hidden',marginVertical:4.5}}>
   <Pressable accessibilityRole="button" accessibilityState={{expanded}} disabled={busy} onPress={()=>setExpandedKey(expanded?null:id)} style={{padding:13,gap:8}}>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
     <View style={{flex:1,gap:3}}>{text(order&&!order.paid_at?local('Booking'):order?local('Shipment'):title,13.5,ink,false,{fontWeight:'700'})}{text('#'+id.slice(-8).toUpperCase()+' · '+historyDate(created),10.5,muted)}</View>
     <View style={{maxWidth:'42%',backgroundColor:clr+'1F',borderRadius:7,paddingVertical:5,paddingHorizontal:8}}>{text(statusLabel(status),10,clr,false,{fontWeight:'600'})}</View>
     <Svg width={14} height={14} viewBox="0 0 24 24" fill="none"><Path d={expanded?'M6 15l6-6 6 6':'M9 6l6 6-6 6'} stroke={muted} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round"/></Svg>
    </View>
    {order?<View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}>
     <View style={{flex:1}}>{text(destination||title,11.5,ink,false,{fontWeight:'600'})}
      {destination&&kind?text(kind,10.5,muted,false,{marginTop:3}):null}
     </View>
     <View style={{alignItems:'flex-end'}}>{text(detail,12,ink,false,{fontWeight:'700'})}
      {count!=null?text(local(count===1?'{n} package':'{n} packages').replace('{n}',String(count)),10.5,muted,false,{marginTop:3}):null}
     </View>
    </View>:<><View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><View style={{flex:1}}>{text(detail,11.5,ink,true)}</View>{text(right,12,ink,false,{fontWeight:'700'})}</View></>}
    {shipments.map(c=><View key={c.container_id} style={{flexDirection:'row',alignItems:'center',gap:5}}><View style={{width:5,height:5,borderRadius:3,backgroundColor:accent}}/>{text(c.container_number,10.5,muted)}{text(containerLabel(c),10.5,containerColor(c))}</View>)}
   </Pressable>
   {expanded?<View style={{paddingHorizontal:13,paddingTop:10,paddingBottom:14,borderTopWidth:.5,borderTopColor:line,gap:9}}>
    {order?<>{text(local('Shipment details'),12,ink,false,{fontWeight:'700'})}
     {shipments.length?shipments.map(c=><View key={c.container_id}>{fact(local('Container number'),c.container_number)}</View>):fact(local('Container number'),'—')}
     {fact(local('Total volume'),detail)}
     {destination?fact(tx('destination','Destination'),destination):null}
     {shipmentProgress(order,shipments)}</>:null}
    {inline(tx('bookingDetails','Booking details')+' ›',action)}
   </View>:null}
  </View>;
 };
 useEffect(()=>{if(initialView!=='bookings'||openedInitial.current||historyLoading||busy)return;if(initialQuoteId){const q=quotes.find(v=>v.id===initialQuoteId);if(q){openedInitial.current=true;setQuote(q);setScopeAgreed(false);setNotice('');setStep('quoteReview');}}else if(initialOrderId&&paidBookings.some(b=>b.id===initialOrderId)){openedInitial.current=true;void openBookingDetails(initialOrderId);}},[initialView,initialOrderId,initialQuoteId,quotes,paidBookings,historyLoading,busy]);
 useEffect(()=>{if(initialDraftId&&!openedInitial.current&&!historyLoading&&!busy&&drafts.some(r=>r.id===initialDraftId)){openedInitial.current=true;void openCheckout(initialDraftId)}},[drafts,initialDraftId,historyLoading,busy]);
 const cancelPending=async(id:string,action:'cancel'|'withdraw')=>{
  if(submitLock.current||busy)return;
  const epoch=accountEpoch.current;submitLock.current=true;setBusy(true);setNotice('');
  try{
   const {data,error}=await supabase.rpc('konsoliss_pending_checkout',{p_action:action,p_id:id});
   if(!alive.current||epoch!==accountEpoch.current)return;
   if(error||!data?.cancelled)throw Error();
   setDrafts(rows=>rows.filter(r=>r.id!==id));setCheckout(null);setCards(null);
   setQuotes(rows=>rows.map(r=>r.id===id?{...r,status:'cancelled'}:r));
   await loadHistory(false,true);
  }catch{if(alive.current&&epoch===accountEpoch.current)setNotice(copy['konso.bookingError'])}
  finally{submitLock.current=false;if(alive.current){setBusy(false);setConfirmId('')}}
 };
 const cancelControl=(id:string,action:'cancel'|'withdraw')=>confirmId===id?<View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>{inline(action==='cancel'?local('Keep estimate'):keepLabel,()=>setConfirmId(''))}{inline(confirmLabel,()=>void cancelPending(id,action))}</View>:inline(action==='cancel'?local('Discard estimate'):cancelLabel,()=>setConfirmId(id));
 const renderQuote=(q:Quote)=><View key={q.id}>{rowTitle(q.id,q.created_at,(q.shipping_mode==='FCL'?tx('fullContainer','Full container'):tx('sharedSpace','Shared space'))+' · '+local(countries.find(c=>c[0]===q.country)?.[1]||q.country),(q.physical_cbm!=null?(q.physical_cbm==null?'—':Number(q.physical_cbm).toLocaleString(locale,{minimumFractionDigits:3,maximumFractionDigits:6}))+' CBM · ':'')+(regions.find(r=>r[0]===q.region)?.[1]||q.region),q.approved_total_cents!=null?cash(q.approved_total_cents):q.requested_total_cents!=null?cash(q.requested_total_cents):'—',q.status,()=>{setQuote(q);setScopeAgreed(false);setNotice('');setStep('quoteReview')})}</View>;
 const historyView=['serviceRequests','quotes','bookingDetails','quoteReview'].includes(step);
 const goHistoryBack=()=>{setConfirmId('');if(step==='quoteReview'||step==='bookingDetails'||step==='quotes'){setStep('serviceRequests');setNotice('')}else if(initialView!=='book')onClose();else reset()};
 const listHistory=step==='serviceRequests'||step==='quotes';
 const historyEntries:HistoryEntry[]=[...paidBookings.map(record=>({kind:'order' as const,record})),...(initialView==='shipments'?[]:quotes.map(record=>({kind:'quote' as const,record})))];historyEntries.sort(historyCompare);
 const historySections:{key:string;title:string;data:HistoryEntry[]}[]=[];const now=new Date();
 for(const entry of historyEntries){const g=bookingHistoryGroup(entry.record.created_at,now,locale,tx),last=historySections[historySections.length-1];if(last?.key===g.key)last.data.push(entry);else historySections.push({...g,data:[entry]})}
 const paidTitle=(b:PaidBooking)=>{const scope=b.accepted_scope||{},country=typeof scope.country==='string'?countries.find(c=>c[0]===scope.country)?.[1]:undefined;const mode=scope.shipping_mode==='FCL'?tx('fullContainer','Full container'):scope.shipping_mode==='LCL'?tx('sharedSpace','Shared space'):tx('booking','Booking');return country?mode+' · '+local(country):mode};
 const renderHistoryEntry=({item}:{item:HistoryEntry})=>item.kind==='quote'?renderQuote(item.record):rowTitle(item.record.id,item.record.created_at,paidTitle(item.record),(item.record.physical_entitlement_cbm==null?'—':Number(item.record.physical_entitlement_cbm).toLocaleString(locale,{minimumFractionDigits:3,maximumFractionDigits:6}))+' CBM',cash(item.record.paid_cents),item.record.status,()=>void openBookingDetails(item.record.id),bookingContainers.filter(c=>c.order_id===item.record.id),item.record);
 const liveDrafts=drafts.filter(r=>r.deadline!>clock);
 const historyFooter=<View style={{paddingBottom:18}}>
 {historyLoading&&historyEntries.length>0?<ActivityIndicator size="small" color={ink} style={{padding:12}}/>:historyError?<>{text(historyError,11,muted)}{inline(tx('history.retry','Try again'),()=>void loadHistory(retryAppend))}</>:null}
 {serviceRequests.length?<>{text(tx('bookingSupport','Booking support'),13,ink,false,{marginTop:20})}{serviceRequests.map(r=><View key={r.id}>{section(<>{text(term(r.request_kind)+' · '+statusLabel(r.status),12)}{text(r.description,11,muted)}{r.decision_note?text(r.decision_note,11,muted):null}</>)}</View>)}
 {!historyMore&&supportCursor&&!historyLoading&&!historyError?inline(copy['hub.loadOlder'],()=>void loadHistory(true)):null}
 </>:null}{notice?text(notice,11,accent):null}</View>;

 return <View style={{maxHeight:height*.86,minHeight:0,flexShrink:1,height:initialView!=='book'?Math.min(height*.82,Math.max(370,(step==='checkout'?height:(historyEntries.length+liveDrafts.length)*125+140))):undefined,backgroundColor:t.bg}}>
  <View style={{width:40,height:4,borderRadius:3,backgroundColor:dark?'#6D6050':'#C3B38F',alignSelf:'center',marginBottom:12}}/>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:.5,borderBottomColor:line,paddingVertical:4,marginBottom:10}}>
   {historyView?<Pressable accessibilityRole="button" accessibilityLabel={local('Back')} onPress={goHistoryBack} hitSlop={10} style={{paddingRight:9,paddingVertical:8}}><Svg width={20} height={20} viewBox="0 0 24 24" fill="none"><Path d="m15 6-6 6 6 6" stroke={ink} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></Svg></Pressable>:null}<View style={{flex:1}}>{text(step==='bookingDetails'?tx('bookingDetails','Booking details'):step==='serviceRequests'?(initialView==='shipments'?tx('myShipments','My shipments'):(copy['hub.bookings']||local('My bookings'))):step==='quotes'?local('Booking history'):step==='sent'?local('Review requested'):step==='checkout'?tx('checkout.title','Checkout'):step==='review'?local('Review booking'):step==='quoteReview'?tx('bookingDetails','Booking details'):step==='acknowledged'?local('Quote acknowledged'):tx('heading','Book Space'),21,ink,true)}
   {!historyView?text(tx('subtitle','China warehouse → Your destination'),11,muted):null}</View>
   <Pressable accessibilityRole="button" accessibilityLabel={initialView==='book'?local('Close Book Space'):copy['common.close']||local('Close')} onPress={onClose}><BookingIcon name="close" color={ink} size={24}/></Pressable>
  </View>
  {listHistory?<SectionList key="booking-history" sections={historySections} keyExtractor={item=>item.kind+':'+item.record.id} renderItem={renderHistoryEntry} renderSectionHeader={({section:g})=><View style={{backgroundColor:t.bg,paddingTop:16,paddingBottom:3}}>{text(g.title,12,dark?'#E6AB83':'#A90E02',true)}</View>} stickySectionHeadersEnabled={false} style={{flexGrow:0,flexShrink:1}} contentContainerStyle={{paddingHorizontal:12,paddingBottom:22}} showsVerticalScrollIndicator={false} onEndReachedThreshold={.5} onEndReached={()=>{if(historyMore&&!historyLoading&&!historyError&&!busy)void loadHistory(true)}} refreshControl={<RefreshControl refreshing={false} onRefresh={()=>void loadHistory(false)} tintColor={ink} colors={[accent]}/>} ListHeaderComponent={<View>{notice?text(notice,12,accent):null}{liveDrafts.map(r=><View key={r.id} style={{paddingVertical:10,borderBottomWidth:.5,borderColor:line,gap:4}}>
   {text([r.detail,pendingAmount(r,locale)].filter(Boolean).join(' · '),14,ink)}{text(disabledLabel,11,muted)}
   <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap'}}>{inline(resumeLabel+' · '+pendingTime(r.deadline!,clock),()=>void openCheckout(r.id))}{cancelControl(r.id,'cancel')}</View>
  </View>)}</View>} ListEmptyComponent={!liveDrafts.length&&!serviceRequests.length&&!historyLoading&&!historyError?text(initialView==='shipments'?tx('shipmentsEmpty','No shipments yet. Your paid shipments will appear here.'):tx('history.empty','No bookings yet.'),12,muted):historyLoading?<ActivityIndicator size="small" color={ink}/>:null} ListFooterComponent={historyFooter}/>:<ScrollView style={{flexShrink:1}} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" nestedScrollEnabled showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:18}}>
   {step==='edit'?<>
    {pill(btn(local('LCL · Shared space'),true,mode==='LCL',()=>{setMode('LCL');bump()}),btn(local('FCL · Full container'),true,mode==='FCL',()=>{setMode('FCL');bump()}))}
    <View style={{marginTop:10}}>{heading(tx('destination','Destination'))}
     {select('country',tx('destination','Destination'),country,countryOptions)}
     {regionOptions.length?select('region',tx('region','Pickup region'),region,regionOptions):null}
     {configError?<>{text(local('Shipping availability could not be loaded.'),11,muted)}{footer(local('Retry availability'),()=>setConfigRevision(x=>x+1))}</>:routes!==null&&!countryOptions.length?text(local('No services currently available for this shipping mode.'),11,muted):null}
     {pill(btn(tx('pickup','Warehouse pickup'),pickupAvailable,!door,()=>{setDoor(false);bump()},false,'warehouse',!pickupAvailable),btn(tx('door','Door delivery'),doorAvailable,door,()=>{setDoor(true);bump()},false,'truck',!doorAvailable))}
    </View>
    <View style={{height:.5,backgroundColor:line,marginVertical:13}}/>
    {mode==='LCL'?<>
     {heading(tx('method','How would you like to reserve your space?'))}
     {pill(btn(tx('chooseCbm','Choose CBM'),true,method==='cbm',()=>{setMethod('cbm');bump()},false,'box'),btn(tx('dimensions','L × W × H'),true,method==='dims',()=>{setMethod('dims');bump()},false,'measure'),btn(tx('noGoods','No goods yet'),true,method==='future',()=>{setMethod('future');bump()},false,'emptyBox'))}
     <View style={{height:2,backgroundColor:line,flexDirection:'row',marginBottom:12}}><View style={{backgroundColor:R,height:2,width:'33.333%',marginLeft:method==='dims'?'33.333%':method==='future'?'66.666%':'0%'}}/></View>
     {method==='dims'?<>
       <View style={{flexDirection:'row',justifyContent:'space-between',marginBottom:9}}>{heading(tx('packages','Packages'))}<Pressable onPress={()=>{setPacks(xs=>[...xs,newPack(nextPack)]);setNextPack(x=>x+1);bump()}}>{text(local('+ Add Package'),11,accent,true)}</Pressable></View>
       {pill(...units.map(u=>btn(u,true,dimUnit===u,()=>{if(u===dimUnit)return;setPacks(xs=>xs.map(p=>{const v={...p};for(const k of ['l','w','h'] as const){const x=num(p[k]);if(Number.isFinite(x))v[k]=fmt(x*factors[dimUnit]/factors[u])}return v}));setDimUnit(u);bump()},true)))}
       {packs.map((p,i)=><View key={p.id}>{box(<>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>{heading(local('Package')+' '+(i+1))}
        {packs.length>1?<Pressable onPress={()=>{setPacks(xs=>xs.filter(x=>x.id!==p.id));bump()}}>{text('×',20,muted)}</Pressable>:null}</View>
        {pill(btn(local('L × W × H'),true,p.kind==='dims',()=>{if(p.kind==='dims')return;setPacks(xs=>xs.map(x=>x.id===p.id?{...x,kind:'dims',l:'',w:'',h:''}:x));bump()}),btn(local('CBM / box'),true,p.kind==='cbm',()=>{if(p.kind==='cbm')return;const v=num(p.l)*num(p.w)*num(p.h)*factors[dimUnit]**3;setPacks(xs=>xs.map(x=>x.id===p.id?{...x,kind:'cbm',v:fmt(v)}:x));bump()}))}
        {p.kind==='dims'?<View style={{flexDirection:'row',gap:7}}>{(['l','w','h'] as const).map((k,j)=><View key={k} style={{flex:1}}>{text([local('Length'),local('Width'),local('Height')][j],11)}{input(p[k],v=>updatePack(p.id,k,v),'0')}</View>)}</View>:<View>{text(local('CBM per box'),11)}{input(p.v,v=>updatePack(p.id,'v',v),'0.500')}</View>}
        <View style={{flexDirection:'row',gap:7,marginTop:9}}><View style={{flex:1}}>{text(local('Number of boxes'),11)}{input(p.q,v=>updatePack(p.id,'q',v),'1')}</View><View style={{flex:1}}>{text(local('Weight per box')+' ('+weightUnit+')',11)}{input(p.weight,v=>updatePack(p.id,'weight',v),'0')}</View></View>
        {text(local('Package volume')+': '+(Number.isFinite(calc.lines[i]?.volume)?fmt(calc.lines[i].volume):'—')+' CBM',11,muted,false,{marginTop:8})}
       </>)}</View>)}
      </>:<View>{pill(...presets.map(n=>btn(n.toLocaleString(locale,{minimumFractionDigits:2,maximumFractionDigits:2}),true,num(space)===n,()=>{setSpace(String(n));bump()},true)))}
       {text(tx('custom','Custom CBM'),11,ink,true)}
       {input(space,setSpace,'0.500')}
      </View>}
      {text(tx('shopLater','Reserve now, shop later. Submit carrier-accepted tracking by Day 25.'),11,muted,false,{marginTop:10,marginBottom:14})}
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>{heading(method==='future'?tx('estimatedWeight','Estimated shipment weight'):tx('grossWeight','Gross shipment weight'))}
       <View style={{width:94}}>{pill(btn('kg',true,weightUnit==='kg',()=>{if(weightUnit==='kg')return;setWeight(v=>fmt(num(v)*.45359237));setPacks(xs=>xs.map(p=>({...p,weight:fmt(num(p.weight)*.45359237)})));setWeightUnit('kg');bump()},true),btn('lb',true,weightUnit==='lb',()=>{if(weightUnit==='lb')return;setWeight(v=>fmt(num(v)/.45359237));setPacks(xs=>xs.map(p=>({...p,weight:fmt(num(p.weight)/.45359237)})));setWeightUnit('lb');bump()},true))}</View></View>
      {check(weightUnknown,tx('unknownWeight',"I don't know my estimated weight yet"),()=>{setWeightUnknown(x=>!x);bump()})}
      {!weightUnknown&&method!=='dims'?input(weight,setWeight,local('Weight in {unit}').replace('{unit}',weightUnit)):null}
      {includedKg!=null?text(local('Includes up to {kg} kg').replace('{kg}',fmt(includedKg)),11,muted):!calc.valid?text(local('Check the volume and dimensions.'),11,muted):null}
      {calc.kg!=null&&calc.validKg&&includedKg!=null&&calc.kg>includedKg?text(local('Additional weight · {kg} kg').replace('{kg}',fmt(calc.kg-includedKg)),11,COPPER,true):null}
     </>:<>{heading(local('FCL · 40HQ full container'))}{text(local('One or more full containers, individually quoted. 68 CBM is nominal planning capacity only.'),11,muted)}{text(local('Number of containers'),11,ink,true,{marginTop:10})}{input(fclCount,setFclCount,'1')}</>}
     <View style={{height:.5,backgroundColor:line,marginVertical:13}}/>
     <Pressable onPress={()=>setCargoOpen(v=>!v)}>{heading(tx('goods','What are you shipping?')+'   '+(cargoOpen?'⌃':'⌄'))}</Pressable>
     {cargoOpen?<View>{pill(btn(local('Not chosen yet'),true,category==='unknown',()=>{setCategory('unknown');bump()},true),btn(local('General'),true,category==='general',()=>{setCategory('general');bump()},true))}
      {pill(btn(local('Electronics'),true,electronics,()=>{if(!electronics)selectBattery('installed')},true),btn(local('Special cargo'),true,category==='special',()=>{setCategory('special');bump()},true))}
      {electronics?pill(
       btn(local('No battery'),true,category==='electronics',()=>selectBattery('none'),true),
       btn(local('Installed'),true,battery==='installed',()=>selectBattery('installed'),true),
       btn(local('Loose'),true,battery==='loose',()=>selectBattery('loose'),true),
       btn(local('Damaged'),true,battery==='damaged',()=>selectBattery('damaged'),true)
      ):null}
      {(category==='battery'||category==='special')?box(text(unsupported?local('Damaged or recalled batteries cannot be carried as standard cargo.'):local('Some products need extra documents or inspection. We check your options before you send them.'),11,accent)):null}
      {text(local('Goods description (optional if not purchased)'),11,ink,true)}
      {input(description,setDescription,local('Describe the products'),'default')}
      {text(local('Estimated merchandise value (USD)'),11,ink,true,{marginTop:7})}
      {check(valueUnknown,local("I don't know the value yet"),()=>{setValueUnknown(x=>!x);bump()})}
      {!valueUnknown?input(value,setValue,local('Invoice or expected value')):null}
     </View>:null}
     {door?<View>{heading(local('Destination delivery address'))}{input(address,setAddress,local('Street, city and postal code'),'default')}</View>:null}
     <View style={{backgroundColor:dark?'#2B1210':'#2B1210',borderRadius:8,padding:14,marginTop:12,marginBottom:14}}>
       {text(local(mode==='FCL'?'FCL · CARRIER QUOTATION':country==='HT'&&region==='PAP'?'HAITI LCL · FREIGHT ESTIMATE':'DESTINATION QUOTATION'),10,'#D9CCB5',true,{letterSpacing:1})}
       {text(estimateText,amount!==null&&!unsupported&&!exceptionCandidate?35:20,GOLD,true,{marginTop:4,marginBottom:8})}
       {estimateFailed?<Pressable accessibilityRole="button" onPress={()=>setConfigRevision(n=>n+1)} style={{paddingVertical:10}}>{text(local('Retry estimate'),13,C,true)}</Pressable>:amount!=null&&!unsupported&&!exceptionCandidate&&valid?<>{text(local('Estimated freight · not yet payable.'),11,'#D5C7B0')}
         <View style={{height:.5,backgroundColor:'#67534C',marginVertical:9}}/>
         <View style={{flexDirection:'row',justifyContent:'space-between'}}>{text(local('Freight for reserved space'),11,C)}{text(cash(base),11,C,true)}</View>
         <View style={{flexDirection:'row',justifyContent:'space-between',marginTop:5}}>{text(local('Additional weight charge'),11,C)}{text(calc.kg===null?local('Pending'):surcharge?('+'+cash(surcharge)):local('No extra charge'),11,surcharge?COPPER:GREEN,true)}</View>
       </>:text(local('A verified service and price are required before booking.'),11,'#D5C7B0')}
     </View>
     {heading(tx('covers','What your shipping service covers'))}
     {[local('China warehouse receiving & consolidation'),local('Ocean shipping'),local('Destination warehouse pickup')].map((str,i)=><View key={i} style={{flexDirection:'row',gap:8,marginBottom:7}}>
      {text('○',16,'#AD8929')}{text(str,12,ink)}
     </View>)}
     {text(local('Customs, duties and delivery coverage are confirmed in the booking terms.'),11,muted,false,{marginTop:5,marginBottom:14})}
     <Pressable onPress={()=>setInspectionOpen(x=>!x)}>{heading(tx('inspection','Pricing after inspection')+'   '+(inspectionOpen?'⌃':'⌄'))}</Pressable>
     {inspectionOpen?text(local('We measure and weigh your goods when they reach our China warehouse. If they differ from your booking, we explain any permitted change and ask for approval before collecting more.'),11,muted,false,{marginBottom:12}):null}
     <View style={{backgroundColor:dark?'#33281A':'#F2E5B4',padding:12,borderRadius:8,marginBottom:14}}>
      <Pressable onPress={()=>setGuaranteeOpen(x=>!x)}>{text(tx('delivery','Delivery commitment'),13,ink,true)}
       {text(mode==='LCL'&&country==='HT'&&region==='PAP'&&!door?local('45–80 calendar days · Day 80 latest'):local('Confirmed in booking terms'),12,ink,true)}</Pressable>
      {guaranteeOpen?text(mode==='LCL'&&country==='HT'&&region==='PAP'&&!door?local('The clock starts after eligible goods are verified at our China warehouse and ends at Haiti warehouse pickup readiness. It does not start when you pay.'):local('Route-specific timing is confirmed before booking.'),11,muted,false,{marginTop:8}):null}
     </View>
     {text(local('Day 12 cancellation terms · Day 25 carrier-accepted tracking · Optional paid extension to Day 32 when eligible.'),11,muted,false,{marginBottom:13})}
     {mode==='LCL'?text(rule,11,muted,false,{marginBottom:10}):null}
     {check(terms,tx('terms','I accept the booking terms and delivery conditions.'),()=>setTerms(x=>!x))}
     {check(truth,category==='unknown'?tx('bookingDeclarationFuture',"I understand that I must declare my goods before sending them and that space is reserved only after booking confirmation."):tx('declaration','My declaration is accurate. I understand goods are subject to inspection and eligible loading.'),()=>setTruth(x=>!x),{marginTop:8})}
     {notice?text(notice,11,accent,true,{marginTop:10}):null}
   </>:null}
   {step==='review'?<>
    {box(<>{heading(mode==='FCL'?local('Container booking'):local('Shared-space booking'))}
     {text(local('Shipping')+': '+mode+' · '+(countryOptions.find(x=>x[0]===country)?.[1]||country),12)}
     {text(local('Destination')+' · '+(regionOptions.find(x=>x[0]===region)?.[1]||region)+' · '+(door?local('Door delivery'):local('Warehouse pickup')),12)}
     {mode==='LCL'?text(local('Physical space')+': '+fmt(calc.physical)+' CBM',12):text(local('Full containers')+': '+fclCount+' × 40HQ',12)}
     {mode==='LCL'?text(local('Gross weight')+': '+(calc.kg==null?local('Not known yet'):fmt(calc.kg)+' kg'),12):null}
     {text(local('Goods')+' · '+(category==='unknown'?local('Not chosen yet'):term(category)),12)}
     {text(local('Estimated freight')+' · '+(reviewAmount==null?local('Pending review'):cash(reviewAmount)),14,ink,true,{marginTop:8})}
     {text(checked?.decision==='specialist_review'&&exceptionCandidate?local('No payment is taken for specialist review.'):local('Review your price and payment details before booking.'),11,muted,false,{marginTop:8})}
    </>)}
    {!checked?text(local('Booking details changed. Return to edit and review again.'),11,muted):checked.decision==='specialist_review'&&exceptionCandidate?text(local('This shipment requires a specialist review before booking.'),11,muted):null}
    {notice?text(notice,11,accent):null}
    {checked?.decision==='specialist_review'&&exceptionCandidate?footer(local('Request specialist review'),()=>{void submit()}):footer(tx('checkout.continueToCheckout','Continue to checkout'),()=>{void openCheckout()},!checked||reviewAmount===null||checked.decision!=='standard_priced')}
    {footer(local('‹ Edit booking'),reset)}
   </>:null}
   {step==='checkout'?checkout&&(checkout.resumed||checkout.key===reviewKey)?checkout.deadline<=clock?<>{text(expiredLabel,14,accent)}{inline(copy['hub.bookings'],()=>void loadHistory())}</>:<>{text(pendingTime(checkout.deadline,clock)+' · '+disabledLabel,12,accent)}<KonsolissCheckout locale={locale} snapshot={checkout.data} t={t} tx={tx} destination={checkout.resumed?[local(countries.find(c=>c[0]===checkout.data.country)?.[1]||checkout.data.country),local(regions.find(r=>r[0]===checkout.data.region)?.[1]||checkout.data.region)].join(' · '):(countryOptions.find(x=>x[0]===country)?.[1]||country)+' · '+(regionOptions.find(x=>x[0]===region)?.[1]||region)} goods={checkout.goods==='unknown'?tx('checkout.goodsUnknown','Not chosen yet'):term(checkout.goods)} onBack={()=>{if(checkout.resumed){void loadHistory();return}setStep('review');setNotice('')}} onFinish={checkout.resumed?()=>void loadHistory():reset} onRefresh={()=>{void openCheckout(checkout.id)}} cards={cards} choice={choice} onChoice={setChoice} onOpenWallet={()=>setPaymentPage('wallet')} onAddCard={()=>setPaymentPage('addcard')} busy={busy} notice={notice}/></>:<>{text(local('Booking details changed. Review again.'),12,muted)}{footer(local('Review booking'),()=>{setStep('edit');setCheckout(null);bump()})}</>:null}
   {step==='sent'?<>{box(<>{heading(local('Request received'))}{text(local('Your reference')+' · '+(quote?.id||'—'),12)}
    {text(local('Our team will review the service, price and availability. No payment was taken and no space has been reserved.'),12,muted,false,{marginTop:6})}</>)}
    {onHub?footer(copy['hub.viewBookings']||local('View bookings in Hub'),onHub):null}{footer(local('Back to Book Space'),reset)}{footer(local('Close'),onClose)}</>:null}
   {step==='quoteReview'&&quote?<>
     {section(<>{text(statusLabel(quote.status),12,statusColor(quote.status),true)}
       {text([quote.shipping_mode,local(countries.find(c=>c[0]===quote.country)?.[1]||quote.country),local(regions.find(r=>r[0]===quote.region)?.[1]||quote.region),term(quote.delivery)].filter(Boolean).join(' · '),13)}
       {text(local('Reference')+' '+quote.id.slice(0,8),11,muted)}{text(new Date(quote.created_at).toLocaleString(locale),11,muted)}{quote.physical_cbm!=null?text(Number(quote.physical_cbm).toLocaleString(locale,{maximumFractionDigits:6})+' CBM',12):null}{text(cash(quote.approved_total_cents??quote.requested_total_cents),16,ink)}{quote.approved_scope?<>
       {text(local('Approved route')+' '+quoteScope('route_code')+' · '+quoteScope('country')+' · '+quoteScope('region'),11,ink,true,{marginTop:7})}
       {text(local('Equipment')+' '+quoteScope('equipment')+' · '+quoteScope('shipping_mode'),11)}
       {text(local('Delivery method')+' '+quoteScope('delivery_method'),11)}
       {quote.approved_scope?.destination_address?text(local('Destination')+' '+quoteScope('destination_address'),11):text(local('Pickup area')+' '+quoteScope('pickup_region'),11)}
       {text(local('Quote valid for {days} days from approval').replace('{days}',quoteScope('validity_days')),11,muted)}

       {text(local('Reviewed price')+' '+cash(quote.approved_total_cents),20,ink,true,{marginVertical:7})}
       {text(local('Included services'),11,ink,true)}{text(quoteScope('services_included'),11)}
       {text(local('Excluded services'),11,ink,true,{marginTop:9})}{text(quoteScope('services_excluded'),11)}
       {text(local('Customs and import costs'),11,ink,true,{marginTop:9})}{text(quoteScope('customs_treatment'),11)}
       {text(local('Cargo eligibility'),11,ink,true,{marginTop:9})}{text(quoteScope('cargo_review'),11)}
       {text(local('Delivery commitment'),11,ink,true,{marginTop:9})}{text(quoteScope('delivery_commitment'),11)}
       {text(local('Quote expires')+' · '+(quote.expires_at?new Date(quote.expires_at).toLocaleString(locale):'—'),11,muted,false,{marginTop:7})}</>:null}
     </>)}
     {quote.status==='submitted'?cancelControl(quote.id,'withdraw'):null}
     {quote.status==='approved'?check(scopeAgreed,local('I have read the included services, exclusions and delivery terms. I understand no payment or space reservation is made at this step.'),()=>setScopeAgreed(x=>!x)):null}
     {notice?text(notice,11,accent,true,{marginTop:8}):null}
     {quote.status==='approved'?footer(local('Acknowledge quotation scope'),()=>{void acceptQuote()},!scopeAgreed):null}
     
    </>:null}
   {step==='acknowledged'?<>
     {box(<>{heading(local('Quote scope acknowledged'))}{text(local('Your quotation has been acknowledged. Payment is unavailable.'),12,muted)}
       {text(local('No payment taken · No space reserved'),12,accent,true,{marginTop:8})}</>)}
     {onHub?footer(copy['hub.viewBookings']||local('View bookings in Hub'),onHub):null}{footer(local('Close'),onClose)}
   </>:null}
   {step==='bookingDetails'?detailBooking?<>
     <View style={{backgroundColor:dark?'#2B201D':'#FFF8DF',borderWidth:1,borderColor:line,borderRadius:15,padding:13,gap:9,marginTop:4}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
       <View style={{flex:1,gap:3}}>{text(paidTitle(detailBooking),13.5,ink,false,{fontWeight:'700'})}{text('#'+detailBooking.id.slice(-8).toUpperCase(),10.5,muted)}</View>
       <View style={{backgroundColor:statusColor(detailBooking.status)+'1F',borderRadius:7,paddingVertical:5,paddingHorizontal:8}}>{text(statusLabel(detailBooking.status),10,statusColor(detailBooking.status),true)}</View>
      </View>
      {fact(tx('paidAmount','Paid'),cash(detailBooking.paid_cents))}
      {fact(tx('purchasedSpace','Purchased space'),(detailBooking.physical_entitlement_cbm??'—')+' CBM')}
      {fact(tx('receivedSpace','Warehouse received'),detailBooking.received_cbm+' CBM')}
      {fact(tx('loadedSpace','Loaded'),detailBooking.loaded_cbm+' CBM')}
      {fact(tx('termsVersion','Terms version'),String(detailBooking.terms_version))}
      <View style={{borderTopWidth:.5,borderTopColor:line,gap:9,paddingTop:6}}>{progress(detailBooking,bookingContainers.filter(c=>c.order_id===detailBooking.id))}</View>
     </View>
     {financialEvents.length>0&&section(<>{heading(tx('paymentHistory','Payment history'))}{financialEvents.length?financialEvents.map(e=><View key={e.id} style={{borderTopWidth:.5,borderColor:line,paddingVertical:8}}>{text(term(e.category)+' · '+cash(e.amount_cents),12)}{text(new Date(e.created_at).toLocaleString(locale),11,muted)}</View>):text(tx('noPaymentEntries','No itemized financial entries are available.'),11,muted)}</>)}
     {rightBalances.some(r=>r.order_id===detailBooking.id)&&section(<>{heading(tx('purchasedRights','Purchased space'))}{rightBalances.filter(r=>r.order_id===detailBooking.id).map(r=><View key={r.right_id} style={{paddingVertical:6,borderTopWidth:.5,borderColor:line}}>{text(term(r.source_kind)+' · '+r.active_cbm+' / '+r.purchased_cbm+' CBM',12)}{text(tx('trackingDue','Tracking due')+' · '+new Date(r.tracking_due_at).toLocaleDateString(locale),11,muted)}{text(tx('cancelUntil','Cancellation until')+' · '+new Date(r.cancel_until).toLocaleDateString(locale),11,muted)}</View>)}</>)}
     {onWarehouse?inline(tx('viewPackages','View packages'),()=>onWarehouse({orderId:detailBooking.id,page:'list'})):null}
            {['reserved','held','fulfilling'].includes(detailBooking.status)?inline(tx('declarePiece','Declare goods'),()=>{if(onWarehouse){onWarehouse({orderId:detailBooking.id,page:'form'});return;}setEligibility(null);setRequestOrder(detailBooking.id);setPieceRef('');setPieceDescription('');setPieceCategory('general');setPieceValue('');setPieceVolume('');setStep('pieceDeclaration')}):null}
       {pieces.filter(p=>p.order_id===detailBooking.id).map(p=><View key={p.id} style={{borderTopWidth:.5,borderColor:line,paddingVertical:7}}>
         {onWarehouse?<Pressable accessibilityRole="button" onPress={()=>onWarehouse({pieceId:p.id,orderId:detailBooking.id,page:'details'})}>{text(p.piece_reference+' · '+(p.description||local('Goods not described'))+' ›',11,ink,true)}</Pressable>:text(p.piece_reference+' · '+(p.description||local('Goods not described')),11,ink,true)}
         {text(local('Declared')+' '+p.declared_cbm+' CBM · '+term(p.declared_category)+' · '+(p.received_at?local('Warehouse received'):local('Not warehouse-received')),11,muted)}
         {pieceTracking.find(x=>x.piece_id===p.id)?text(local('Tracking')+': '+pieceTracking.find(x=>x.piece_id===p.id)?.tracking_number+' · '+term(pieceTracking.find(x=>x.piece_id===p.id)?.status),11,muted):!p.received_at&&['reserved','held','fulfilling'].includes(detailBooking.status)?inline(tx('addTracking','Add carrier tracking'),()=>{setEligibility(null);setRequestOrder(detailBooking.id);setActivePiece(p.id);setPieceTrack('');setStep('pieceTracking')}):null}
       </View>)}
       {inline(tx('bookingSupport','Booking support'),()=>{setEligibility(null);setRequestOrder(detailBooking.id);setRequestKind('refund');setRequestReason('');requestId.current=null;setStep('serviceRequestForm')})}

     {notice?text(notice,11,accent):null}
   </>:footer(local('‹ My bookings'),()=>void loadServiceRequests()):null}
   {step==='pieceDeclaration'?<>
     {box(<>{heading(tx('declarePiece','Declare goods'))}
       {text(local('Booking')+' '+(requestOrder?.slice(0,8)||'—'),11,muted)}
       {text(tx('pieceReference','Parcel / piece reference'),11,ink,true,{marginTop:9})}
       <TextInput value={pieceRef} onChangeText={setPieceRef} autoCapitalize="characters" placeholder={local('e.g. CARTON-01')} placeholderTextColor={muted} style={{borderWidth:.5,borderColor:line,color:ink,backgroundColor:paper,borderRadius:6,padding:10}}/>
       {text(tx('pieceDescription','Goods description'),11,ink,true,{marginTop:9})}
       <TextInput value={pieceDescription} onChangeText={setPieceDescription} placeholder={local('What is inside this parcel?')} placeholderTextColor={muted} style={{borderWidth:.5,borderColor:line,color:ink,backgroundColor:paper,borderRadius:6,padding:10}}/>
       <View style={{flexDirection:'row',gap:6,flexWrap:'wrap',marginVertical:9}}>
         {(['general','electronics','battery','special','unknown'] as const).map(k=><Pressable key={k} onPress={()=>setPieceCategory(k)} style={{borderWidth:.5,borderColor:line,backgroundColor:pieceCategory===k?R:paper,padding:8,borderRadius:6}}>{text(term(k),11,pieceCategory===k?C:ink)}</Pressable>)}
       </View>
       {text(tx('pieceValue','Declared item value (USD)'),11,ink,true)}
       <TextInput value={pieceValue} keyboardType="decimal-pad" onChangeText={setPieceValue} placeholder={local('e.g. 80.00')} placeholderTextColor={muted} style={{borderWidth:.5,borderColor:line,color:ink,backgroundColor:paper,borderRadius:6,padding:10}}/>
       {text(tx('pieceCBM','Physical volume (CBM)'),11,ink,true,{marginTop:8})}
       <TextInput value={pieceVolume} keyboardType="decimal-pad" onChangeText={setPieceVolume} placeholder={local('e.g. 0.020')} placeholderTextColor={muted} style={{borderWidth:.5,borderColor:line,color:ink,backgroundColor:paper,borderRadius:6,padding:10}}/>
       {text(tx('pieceDocuments','Some goods require documents or specialist review. No file is uploaded from this screen; do not send restricted cargo until approved.'),11,muted,false,{marginTop:9})}
     </>)}
     {notice?text(notice,11,accent):null}
     {footer(tx('saveDeclaration','Save declaration'),()=>{void declarePiece()},busy||pieceRef.trim().length<4||pieceDescription.trim().length<3)}
     {footer(local('‹ My bookings'),()=>{void loadServiceRequests()})}
   </>:null}
   {step==='pieceTracking'?<>
     {box(<>{heading(tx('addTracking','Add carrier tracking'))}
       {text(local('Piece')+' '+(pieces.find(p=>p.id===activePiece)?.piece_reference||'—'),12,muted)}
       {text(tx('carrierTracking','Carrier tracking number'),11,ink,true,{marginTop:9})}
       <TextInput value={pieceTrack} onChangeText={setPieceTrack} autoCapitalize="characters" placeholder={local('Full China-domestic tracking number')} placeholderTextColor={muted} style={{borderWidth:.5,borderColor:line,color:ink,backgroundColor:paper,borderRadius:6,padding:10}}/>
       {text(tx('trackingNeedsScan','A submitted tracking number is not carrier acceptance. Staff verifies the first carrier scan separately.'),11,muted,false,{marginTop:9})}
     </>)}
     {notice?text(notice,11,accent):null}
     {footer(tx('submitTracking','Submit tracking'),()=>{void submitTracking()},busy||pieceTrack.trim().length<6)}
     {footer(local('‹ My bookings'),()=>{void loadServiceRequests()})}
   </>:null}
   {step==='serviceRequestForm'?<>
     {box(<>{heading(tx('bookingSupport','Booking support'))}
       {text(local('Booking')+' '+(requestOrder?.slice(0,8)||'—'),12,muted)}
       {text(tx('requestType','Request type'),11,ink,true,{marginTop:9})}
       <View style={{flexDirection:'row',gap:5,flexWrap:'wrap',marginTop:7}}>
        {(['refund','return','alternative_service','claim'] as const).map(k=><Pressable key={k} accessibilityRole="button" onPress={()=>{if(k==='return'&&onWarehouse){onWarehouse({orderId:requestOrder||undefined,page:'list'});return;}setRequestKind(k);requestId.current=null}} style={{borderWidth:.5,borderColor:line,padding:8,borderRadius:6,backgroundColor:k===requestKind?R:paper}}>{text(term(k),11,k===requestKind?C:ink,true)}</Pressable>)}
       </View>
       {requestKind==='refund'?<>
        {text(rule,11,muted)}
        {eligibility&&eligibility.order===requestOrder?eligibility.rows.length?eligibility.rows.map((r,i)=><View key={i}>{text([r.container,Number(r.cbm).toLocaleString(locale,{maximumFractionDigits:6})+' CBM',local(outcomes[r.result]??'Eligibility needs review')].filter(Boolean).join(' · '),12,ink)}</View>):text(local('Eligibility needs review'),12,muted):<ActivityIndicator size="small" color={ink}/>}
       </>:null}
       {text(tx('requestDetails','Explain your request'),11,ink,true,{marginTop:10})}
       <TextInput multiline value={requestReason} onChangeText={v=>{setRequestReason(v);requestId.current=null}} maxLength={2000} placeholder={local('Describe the issue and expected resolution')} placeholderTextColor={muted} style={[requestMessageLayout,{borderWidth:.5,borderColor:line,backgroundColor:paper,color:ink,borderRadius:7,padding:10,marginTop:7}]}/>
       {text(tx('requestNotSettlement','Admin review does not automatically issue a refund or return shipment.'),11,muted,false,{marginTop:8})}
     </>)}
     {notice?text(notice,11,accent):null}
     {footer(tx('submitRequest','Submit request'),()=>{void sendServiceRequest()},busy||requestReason.trim().length<10)}
     {footer(local('‹ My bookings'),()=>{void loadServiceRequests()})}
   </>:null}
  </ScrollView>}
  {paymentPage&&checkout&&(checkout.resumed||checkout.key===reviewKey)?<Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>{setPaymentPage(null);void openCheckout(checkout.id)}}><KonsolissPaymentAccount initialPage={paymentPage} owner={checkout.owner} t={t} tx={tx} onBack={()=>{setPaymentPage(null);void openCheckout(checkout.id)}}/></Modal>:null}
  {step==='edit'?<View style={{borderTopWidth:.5,borderTopColor:line,paddingTop:9,paddingBottom:3,marginTop:2}}>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
      <View style={{flex:1}}>{text(local('Estimated freight'),10,muted)}{text(estimateText,18,ink,true)}</View>
      <View style={{minWidth:145}}>{footer(unsupported?local('Not available'):tx('reviewBooking','Review booking'),()=>{void review()},
       !route||routes===null||!valid||unsupported||standardUnavailable||estimateFailed||!terms||!truth||(door&&address.trim().length<8))}</View>
     </View>
    </View>:null}
 </View>;
}
