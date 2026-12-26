// Local, disposable fixtures only. Never send these identifiers to Supabase.
import type {Data,PackageRow,ServiceOrder} from './KonsolissWarehouse';
const demoDate=(days=0)=>new Date(Date.now()-days*86400000).toISOString();
const booking='preview-booking';
const storage=(due=0)=>({accrued_cents:due,paid_cents:0,waived_cents:0,due_cents:due,chargeable:due>0,daily_cents:due>0?10:null});
const piece=(id:string,desc:string,days:number|null,kind:Partial<PackageRow>={}):PackageRow=>({
 id:'preview-'+id,order_id:booking,piece_reference:'DEMO-'+id,description:desc,declared_category:'general',
 declared_cbm:.1,measured_cbm:days===null?null:.1,measured_kg:days===null?null:8,
 received_at:days===null?null:demoDate(days),warehouse_returned_at:null,days_in_storage:days,
 tracking_number:'DEMO-'+id.toUpperCase()+'001',courier:'Yuan Tong',carrier_status:days===null?'submitted':'carrier_accepted',
 first_carrier_scan_at:days===null?null:demoDate(days),length_cm:days===null?null:50,width_cm:days===null?null:50,height_cm:days===null?null:40,
 verification_status:'not_requested',repack_status:'not_requested',verified_at:null,repacked_at:null,return_id:null,return_status:null,
 return_mode:null,return_destination:null,service_cents:null,shipping_cents:null,allocation_status:null,container_id:null,unallocated:true,
 services:[],storage:storage(),photo_count:days===null?0:1,...kind,
});
const quote=(p:PackageRow,kind:ServiceOrder['kind'],status='quoted'):ServiceOrder=>({id:p.id+'-'+kind,kind,status,quote_version:status==='requested'?0:1,quoted_cents:status==='requested'?null:kind==='verify'?250:400,quote_scope:status==='requested'?null:kind==='verify'?'Sample: inspect contents, condition and photos.':'Sample: repack and measure the carton.'});
export function makeWarehousePreview():Data{
 const ready=piece('001','External purchases · carton',13,{verification_status:'completed',verified_at:demoDate(12),photo_count:2});
 const paid=piece('003','Round-neck sweatshirt',4);
 const repacked=piece('004','External purchases · repacked carton',12,{verification_status:'completed',repack_status:'completed',verified_at:demoDate(11),repacked_at:demoDate(10),photo_count:4});
 return {storage_policy:{enabled:true,rate_cents_cbm_day:100,minimum_cents_day:5,free_days:45},
  bookings:[{id:booking,active_cbm:2,remaining_cbm:.9}],
  warehouses:[{id:'preview-warehouse',label:'Preview warehouse',address:'Sample address only — do not send packages here.'}],
  couriers:[{code:'yto',label:'Yuan Tong'},{code:'yunda',label:'Yun Da'},{code:'sf',label:'SF Express'},{code:'zto',label:'Zhong Tong'}],
  packages:[ready,piece('002','Hand-woven tote bag',7,{courier:'Yun Da'}),{...paid,services:[quote(paid,'verify')],verification_status:'requested'},repacked,
   piece('005','External purchases · storage due',51,{courier:'Zhong Tong',storage:storage(60)}),
   piece('006','Sample supplier return',9,{measured_kg:50,return_id:'preview-return-006',return_status:'quoted',return_mode:'customer_courier',return_destination:'Sample supplier address',service_cents:800,shipping_cents:0}),
   piece('007','Shoes · ready for consolidation',6,{allocation_status:'staged',container_id:'preview-container',unallocated:false}),
   piece('008','Incoming external purchase',null,{courier:'SF Express'}),
   piece('009','Incoming external purchase',null,{courier:'Yun Da',carrier_status:'carrier_accepted',first_carrier_scan_at:demoDate(1)}),
   piece('010','Sample returned package',17,{return_id:'preview-return-010',return_status:'released',return_mode:'arranged',return_destination:'Sample supplier address',service_cents:500,shipping_cents:350,warehouse_returned_at:demoDate(2),unallocated:false,photo_count:2})]};
}
const pending=(p:PackageRow)=>p.services?.some(s=>['requested','quoted','paid'].includes(s.status));
const openReturn=(p:PackageRow)=>!!p.return_id&&!['rejected','released'].includes(p.return_status||'');
export const previewReturnFee=(kg:number)=>500+Math.ceil(Math.max(0,kg-30)*15);
export function previewNextAction(p:PackageRow):string|null{
 if(p.warehouse_returned_at||p.carrier_status==='rejected'||p.allocation_status==='loaded')return null;
 if(!p.received_at)return p.carrier_status==='submitted'?'confirm':'receive';
 if(p.services?.some(s=>s.status==='requested'))return 'quote_service';
 if(p.services?.some(s=>s.status==='paid'))return 'complete_service';
 if(p.return_status==='requested')return 'quote_return';
 if(p.return_status==='paid'&&!p.storage?.due_cents)return 'release_return';
 if(!pending(p)&&!openReturn(p)&&!p.storage?.due_cents)return p.allocation_status==='staged'?'load':'stage';
 return null;
}
export function applyWarehousePreview(data:Data,name:string,args:Record<string,unknown>):Data{
 const find=data.packages.find(p=>p.id===args.p_piece||p.return_id===args.p_return||p.services?.some(s=>s.id===args.p_service));
 if(name==='konsoliss_warehouse_register'){
  const b=data.bookings.find(x=>x.id===args.p_order),volume=Number(args.p_cbm),tracking=String(args.p_tracking||'').trim();
  if(!b||!(volume>0)||volume>b.remaining_cbm||tracking.length<6||data.packages.some(p=>p.tracking_number===tracking))throw Error('PAID_CBM_INSUFFICIENT');
  const id=String(Date.now())+'-'+data.packages.length;
  return {...data,bookings:data.bookings.map(x=>x.id===b.id?{...x,remaining_cbm:Number((x.remaining_cbm-volume).toFixed(6))}:x),packages:[piece(id,String(args.p_description),null,{declared_cbm:volume,tracking_number:tracking,courier:data.couriers.find(c=>c.code===args.p_courier)?.label||'Sample courier',declared_category:String(args.p_category)}),...data.packages]};
 }
 if(!find||!find.id.startsWith('preview-'))throw Error('Preview package unavailable');
 const p=find;let next={...p};let capacity=0;
 const eligible=p.received_at&&!p.warehouse_returned_at&&p.unallocated&&!openReturn(p);
 const changeService=(s:ServiceOrder,change:Partial<ServiceOrder>)=>{next.services=(p.services||[]).map(v=>v.id===s.id?{...v,...change}:v);};
 const setServiceState=(kind:ServiceOrder['kind'],state:string)=>{if(kind==='verify')next.verification_status=state;else next.repack_status=state;};
 switch(name){
 case 'konsoliss_warehouse_cancel_incoming':
  if(p.received_at||p.carrier_status!=='submitted')throw Error('Preview package unavailable');next.carrier_status='rejected';capacity=p.declared_cbm;break;
 case 'konsoliss_warehouse_request_service':{
  const kind=args.p_kind;if(!eligible||(kind!=='verify'&&kind!=='repack'))throw Error('Preview package unavailable');
  const existing=p.services?.find(s=>s.kind===kind);if(existing&&!['cancelled','refunded'].includes(existing.status)||kind==='verify'&&p.verified_at||kind==='repack'&&p.repacked_at)throw Error('Preview service unavailable');
  next.services=[...(p.services||[]).filter(s=>s.kind!==kind),quote(p,kind,'requested')];setServiceState(kind,'requested');break;}
 case 'konsoliss_warehouse_pay_service':{
  const s=p.services?.find(v=>v.id===args.p_service);if(!eligible||!s||s.status!=='quoted'||s.quoted_cents!==args.p_expected_cents||s.quote_version!==args.p_expected_version)throw Error('SERVICE_QUOTE_CHANGED');changeService(s,{status:'paid'});break;}
 case 'konsoliss_warehouse_cancel_service':{
  const s=p.services?.find(v=>v.id===args.p_service);if(!s||!['requested','quoted'].includes(s.status))throw Error('Preview service unavailable');changeService(s,{status:'cancelled'});setServiceState(s.kind,'not_requested');break;}
 case 'konsoliss_warehouse_pay_storage':{
  const balance=p.storage;if(!balance||balance.due_cents!==args.p_expected_cents||balance.paid_cents!==args.p_expected_paid_cents||balance.due_cents<=0)throw Error('STORAGE_AMOUNT_CHANGED');next.storage={...balance,paid_cents:balance.paid_cents+balance.due_cents,due_cents:0};break;}
 case 'konsoliss_warehouse_request_return':
  if(!eligible||pending(p)||String(args.p_destination||'').trim().length<10)throw Error('Preview return unavailable');
  next={...next,return_id:p.id+'-return',return_status:'requested',return_mode:String(args.p_mode),return_destination:String(args.p_destination),service_cents:previewReturnFee(p.measured_kg||0),shipping_cents:null};break;
 case 'konsoliss_warehouse_cancel_return':
  if(!['requested','quoted'].includes(p.return_status||''))throw Error('Preview return unavailable');next.return_status='rejected';break;
 case 'konsoliss_warehouse_pay_return':
  if(p.return_status!=='quoted'||(p.service_cents||0)+(p.shipping_cents||0)!==args.p_expected_cents)throw Error('Preview return unavailable');next.return_status='paid';break;
 case 'preview_staff_step':{
  const step=previewNextAction(p);if(!step)throw Error('Preview step unavailable');
  if(step==='confirm'){next.carrier_status='carrier_accepted';next.first_carrier_scan_at=demoDate();}
  else if(step==='receive'){next={...next,received_at:demoDate(),days_in_storage:0,measured_cbm:p.declared_cbm,measured_kg:8,length_cm:50,width_cm:50,height_cm:40,photo_count:1};}
  else if(step==='quote_service'){const s=p.services!.find(v=>v.status==='requested')!;changeService(s,quote(p,s.kind));}
  else if(step==='complete_service'){const s=p.services!.find(v=>v.status==='paid')!;changeService(s,{status:'completed'});setServiceState(s.kind,'completed');if(s.kind==='verify'){next.verified_at=demoDate();next.photo_count=(p.photo_count||0)+1;}else{next.repacked_at=demoDate();next.photo_count=(p.photo_count||0)+2;next.measured_cbm=Number(((p.measured_cbm||p.declared_cbm)*.8).toFixed(6));next.height_cm=Math.round((p.height_cm||40)*.8);capacity=(p.measured_cbm||p.declared_cbm)-next.measured_cbm;}}
  else if(step==='quote_return'){next.return_status='quoted';next.shipping_cents=p.return_mode==='customer_courier'?0:350;}
  else if(step==='release_return'){next.return_status='released';next.warehouse_returned_at=demoDate();next.unallocated=false;next.photo_count=(p.photo_count||0)+1;capacity=p.measured_cbm||p.declared_cbm;}
  else if(step==='stage'){next.allocation_status='staged';next.container_id='preview-container';next.unallocated=false;}
  else if(step==='load'){next.allocation_status='loaded';}
  break;}
 default:throw Error('Unsupported preview action');
 }
 return {...data,packages:data.packages.map(x=>x.id===p.id?next:x),bookings:capacity?data.bookings.map(x=>x.id===p.order_id?{...x,remaining_cbm:Math.min(x.active_cbm,Number((x.remaining_cbm+capacity).toFixed(6)))}:x):data.bookings};
}
