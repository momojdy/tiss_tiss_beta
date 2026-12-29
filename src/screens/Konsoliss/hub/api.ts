import {supabase} from '../../../lib/supabase';
import {sendKonsolissSupport} from '../supportApi';
import {amount,emptyHub,noticeTarget,ordered,orderActive,quotePending,short,uuid,type HubApi,type HubData,type HubRecord,type HubTarget} from './model';
async function ownerMatches(owner:string|null):Promise<string>{const {data,error}=await supabase.auth.getUser();if(error||!owner||data.user?.id!==owner)throw Error('Account changed');return owner;}
type Row=Record<string,any>;
type Result={data:any;error:any;count?:number|null};
const booking:HubTarget={kind:'bookings'};
const bookingTarget=(id:string,bookingKind:'order'|'quote'='order'):HubTarget=>({kind:'bookings',id,bookingKind});
const sourcing=(id:string):HubTarget=>({kind:'sourcing',id});
const warehouse=(id:string):HubTarget=>({kind:'warehouse',id});
const ticket=(id:string):HubTarget=>({kind:'ticket',id});
function record(r:Row,title:string,target:HubTarget,detail?:string):HubRecord{return {id:String(r.id??r.request_id),title,detail,status:r.status,date:r.created_at??r.updated_at,target,reference:String(r.id??r.request_id)};}
async function load(owner:string|null):Promise<HubData>{
 const uid=await ownerMatches(owner);const d=emptyHub();const take=100;
 // All client-accessible records explicitly scope the owner in addition to database RLS.
 const [orders,quotes,service,sourcingRows,notifications,payments,support,addresses,warehouseRows,active,pending,complete,unread,docs,rights,awaiting]=await Promise.all([
 supabase.from('konsoliss_booking_orders').select('id,status,physical_entitlement_cbm,paid_cents,accepted_scope,created_at,paid_at,received_cbm').eq('customer_id',uid).order('created_at',{ascending:false}).limit(take),
 supabase.from('konsoliss_booking_quotes').select('id,status,shipping_mode,country,region,physical_cbm,approved_total_cents,created_at,expires_at').eq('customer_id',uid).order('created_at',{ascending:false}).limit(take),
 supabase.from('konsoliss_customer_service_requests').select('id,order_id,request_kind,description,status,created_at,decision_note').eq('customer_id',uid).order('created_at',{ascending:false}).limit(take),
 supabase.from('konsoliss_sourcing_requests').select('id,kind,items,status,work_state,created_at,updated_at').eq('customer_id',uid).order('updated_at',{ascending:false}).limit(take),
 supabase.from('notifications').select('id,title,body,read,notification_type,metadata,created_at').eq('user_id',uid).ilike('feature_name','konsoliss').order('created_at',{ascending:false}).limit(take),
 supabase.from('wallet_transactions').select('id,status,description,wallet_amount,wallet_currency,original_amount,original_currency,created_at,direction,reference_id').eq('user_id',uid).ilike('feature_name','konsoliss').order('created_at',{ascending:false}).limit(take),
 supabase.from('settings_support_requests').select('id,subject,message,status,ticket_code,created_at').eq('user_id',uid).like('subject','[Konsoliss] %').order('created_at',{ascending:false}).limit(take),
 supabase.from('user_addresses').select('id,recipient_name,country,department,city,street_address,apartment,postal_code,is_default').eq('user_id',uid).order('is_default',{ascending:false}).limit(take),
 supabase.rpc('konsoliss_warehouse_list',{p_admin:false,p_limit:100,p_offset:0}),
 supabase.from('konsoliss_booking_orders').select('id',{count:'exact',head:true}).eq('customer_id',uid).in('status',orderActive),
 supabase.from('konsoliss_booking_quotes').select('id',{count:'exact',head:true}).eq('customer_id',uid).in('status',quotePending),
 supabase.from('konsoliss_booking_orders').select('id',{count:'exact',head:true}).eq('customer_id',uid).eq('status','completed'),
 supabase.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',uid).ilike('feature_name','konsoliss').eq('read',false),
 supabase.from('konsoliss_hub_documents').select('id,title,description,created_at').eq('customer_id',uid).eq('published',true).order('created_at',{ascending:false}).limit(take),
 supabase.from('konsoliss_rights_balance').select('right_id,order_id,active_cbm,tracking_due_at').eq('customer_id',uid).gt('active_cbm',0).order('tracking_due_at').limit(take),
 supabase.from('konsoliss_booking_orders').select('id',{count:'exact',head:true}).eq('customer_id',uid).eq('status','awaiting_verified_payment')
 ]);await ownerMatches(owner);
 const get=(result:Result,section:string):Row[]=>{if(result.error||!Array.isArray(result.data)){d.errors.push(section);return [];}return result.data;};
 if(!active.error&&!pending.error&&!complete.error&&!awaiting.error&&[active.count,pending.count,complete.count,awaiting.count].every(n=>typeof n==='number'))d.counts={active:active.count!,pending:pending.count!+awaiting.count!,completed:complete.count!};else d.errors.push('bookings');
 if(!unread.error&&typeof unread.count==='number')d.unread=unread.count;else d.errors.push('notifications');
 const orderList=get(orders,'bookings'),quoteList=get(quotes,'bookings'),serviceList=get(service,'requests'),sourceList=get(sourcingRows,'requests'),noticeList=get(notifications,'notifications'),payList=get(payments,'payments'),tickets=get(support,'support'),addressList=get(addresses,'addresses'),documentList=get(docs,'documents');
 d.bookings=ordered([...orderList.map(r=>record(r,'Booking '+short(r.id),bookingTarget(r.id),[r.accepted_scope?.country,r.physical_entitlement_cbm!=null?r.physical_entitlement_cbm+' CBM':null].filter(Boolean).join(' · '))),...quoteList.map(r=>record(r,'Quotation '+short(r.id),bookingTarget(r.id,'quote'),[r.shipping_mode,r.country,r.region].filter(Boolean).join(' · ')))]);
 const requestRecords=sourceList.map(r=>record(r,r.kind==='smart'?'Smart sourcing':'Buy for me',sourcing(r.id),Array.isArray(r.items)?r.items.map((i:Row)=>i.title).filter(Boolean).join(' · '):undefined));
 const ticketRecords=tickets.map(r=>record(r,String(r.subject).replace(/^\[Konsoliss\] /,''),ticket(r.id),r.ticket_code));
 const serviceRecords=serviceList.map(r=>record(r,String(r.request_kind).replace(/_/g,' '),bookingTarget(r.order_id),r.description));
 d.requests=ordered([...requestRecords,...serviceRecords]);d.claims=serviceRecords.filter((_,i)=>['claim','refund','return'].includes(serviceList[i].request_kind));
 d.support=ticketRecords;d.messages=ordered([...requestRecords.map(r=>({...r,target:{kind:'sourcingMessage' as const,id:r.id}})),...ticketRecords]);
 d.notifications=noticeList.map(r=>({...record(r,r.title,noticeTarget(r),r.body),unread:!r.read,noticeId:r.id}));
 d.payments=payList.map(r=>({...record(r,r.description||r.direction||'Wallet transaction',{kind:'none'},r.reference_id??undefined),amount:r.wallet_amount!=null&&r.wallet_currency?String(r.wallet_currency)+' '+String(r.wallet_amount):r.original_amount!=null&&r.original_currency?String(r.original_currency)+' '+String(r.original_amount):undefined}));
 // Booking receipts are links to existing verified records, not fabricated invoices.
 d.documents=[...documentList.map(r=>record(r,r.title,{kind:'document',id:r.id},r.description)),...orderList.filter(r=>r.paid_at).map(r=>({...record(r,'Booking record '+short(r.id),bookingTarget(r.id),r.physical_entitlement_cbm!=null?r.physical_entitlement_cbm+' CBM':undefined),amount:amount(r.paid_cents)}))];
 d.addresses=addressList.map(r=>record(r,r.recipient_name,{kind:'none'},[r.street_address,r.apartment,r.city,r.department,r.postal_code,r.country].filter(Boolean).join(', ')));
 d.actions=[...quoteList.filter(r=>r.status==='approved'&&(!r.expires_at||new Date(r.expires_at)>new Date())).map(r=>({...record(r,'Review booking quotation',bookingTarget(r.id,'quote'),short(r.id)),titleKey:'actionBookingQuote'})),...sourceList.filter(r=>['quoted','needs_information','quote_selected'].includes(r.status)&&!['closed','external_delivered','warehouse_received','supplier_ordered','inbound','purchasing','refund_review','researching'].includes(r.work_state)||r.work_state==='supplier_change').map(r=>({...record(r,'Review sourcing request',sourcing(r.id),short(r.id)),titleKey:'actionSourcing'}))];
 if(warehouseRows.error||!warehouseRows.data||!Array.isArray(warehouseRows.data.packages)||!Array.isArray(warehouseRows.data.warehouses)){d.errors.push('addresses','requests','actions');}else{
  const w=warehouseRows.data;
  d.addresses=[...w.warehouses.map((a:Row)=>record(a,a.label,{kind:'none'},a.address)),...d.addresses];
  for(const p of w.packages as Row[]){
   if(!p.warehouse_returned_at&&!p.received_at&&!p.tracking_number)d.actions.push({...record(p,'Submit carrier tracking',warehouse(p.id),p.piece_reference),titleKey:'actionTracking'});
   if(!p.warehouse_returned_at&&Number(p.storage?.due_cents)>0)d.actions.push({...record(p,'Outstanding warehouse fee',warehouse(p.id),p.piece_reference),id:p.id+':fee',titleKey:'actionFee',amount:amount(p.storage.due_cents)});
   for(const s of p.services??[]){d.requests.push(record(s,String(s.kind).replace(/_/g,' '),warehouse(p.id),p.piece_reference));if(s.status==='quoted')d.actions.push({...record(s,'Review warehouse service',warehouse(p.id),p.piece_reference),titleKey:'actionWarehouse',amount:amount(s.quoted_cents)});}
   if(p.return_id){const r=record({id:p.return_id,status:p.return_status},'Supplier return',warehouse(p.id),p.piece_reference);d.requests.push(r);d.claims.push(r);}
   if(p.tracking_number)d.bookings.push({...record(p,p.piece_reference,warehouse(p.id),p.tracking_number),reference:p.tracking_number});
  }
  const verifiedOrderIds=new Set(orderList.filter(r=>orderActive.includes(r.status)).map(r=>r.id));
  const rightsRows=get(rights,'actions');
  const withoutTracking=new Map<string,Row>();
  // A deadline is shown only when all warehouse rows fit in the response; unknown tracking is never inferred.
  if(w.packages.length<take)for(const r of rightsRows){
   if(!verifiedOrderIds.has(r.order_id)||!r.tracking_due_at||!Number.isFinite(Date.parse(r.tracking_due_at)))continue;
   const hasTracking=w.packages.some((p:Row)=>p.order_id===r.order_id&&!p.warehouse_returned_at&&(p.received_at||p.carrier_status==='carrier_accepted'));
   if(!hasTracking&&!withoutTracking.has(r.order_id))withoutTracking.set(r.order_id,r);
  }
  for(const r of withoutTracking.values())d.actions.push({...record({id:r.right_id},'Submit carrier tracking',bookingTarget(r.order_id),short(r.order_id)),titleKey:'actionTracking',detail:short(r.order_id),due:r.tracking_due_at} as HubRecord);
 }
 if(sourceList.length){
  const ids=sourceList.map(r=>r.id);
  const [refunds,findings]=await Promise.all([
   supabase.from('konsoliss_sourcing_refund_reviews').select('id,request_id,reason,status,created_at').in('request_id',ids).order('created_at',{ascending:false}).limit(take),
   supabase.from('konsoliss_sourcing_findings').select('id,request_id,kind,remarks,published_at').in('request_id',ids).eq('status','published').order('published_at',{ascending:false}).limit(take)
  ]);await ownerMatches(owner);
  d.claims.push(...get(refunds,'claims').map(r=>record(r,'Sourcing refund',sourcing(r.request_id),r.reason)));
  d.documents.push(...get(findings,'documents').filter(r=>r.kind==='report').map(r=>record({...r,created_at:r.published_at},'Inspection report',sourcing(r.request_id),r.remarks)));
 }
 d.activity=ordered([...d.notifications,...d.requests,...d.payments,...d.bookings]).slice(0,take);d.errors=[...new Set(d.errors)];return d;
}
async function ownTicket(owner:string|null,id:string){const uid=await ownerMatches(owner);if(!uuid(id))throw Error('Invalid ticket');const r=await supabase.from('settings_support_requests').select('id').eq('id',id).eq('user_id',uid).like('subject','[Konsoliss] %').single();if(r.error||!r.data)throw Error('Ticket unavailable');return uid;}
export const hubApi:HubApi={
 load,
 async documentUrl(owner,id){const uid=await ownerMatches(owner);if(!uuid(id))throw Error("Invalid document");const r=await supabase.from("konsoliss_hub_documents").select("storage_path").eq("id",id).eq("customer_id",uid).eq("published",true).single();if(r.error||!r.data)throw Error("Document unavailable");const signed=await supabase.storage.from("konsoliss-hub-documents").createSignedUrl(r.data.storage_path,60);await ownerMatches(owner);if(signed.error||!signed.data?.signedUrl)throw Error("Document unavailable");return signed.data.signedUrl;},
 async readNotice(owner,id){const uid=await ownerMatches(owner);if(!uuid(id))throw Error('Invalid notice');const r=await supabase.from('notifications').update({read:true}).eq('id',id).eq('user_id',uid).ilike('feature_name','konsoliss').select('id').single();if(r.error||!r.data)throw Error('Notice unavailable');await ownerMatches(owner);},
 async thread(owner,id){const uid=await ownTicket(owner,id);const [base,replies]=await Promise.all([supabase.from('settings_support_requests').select('id,message,created_at').eq('id',id).eq('user_id',uid).single(),supabase.from('konsoliss_hub_support_messages').select('id,body,sender_id,created_at').eq('ticket_id',id).order('created_at',{ascending:false}).limit(300)]);await ownerMatches(owner);if(base.error||replies.error||!base.data||!replies.data)throw Error('Conversation unavailable');return [{id:base.data.id,body:base.data.message,mine:true,date:base.data.created_at},...replies.data.reverse().map((m:Row)=>({id:m.id,body:m.body,mine:m.sender_id===uid,date:m.created_at}))];},
 async reply(owner,id,body,key){const uid=await ownTicket(owner,id);if(!uuid(key)||!body.trim()||body.length>4000)throw Error('Invalid message');const r=await supabase.from('konsoliss_hub_support_messages').insert({id:key,ticket_id:id,sender_id:uid,body:body.trim()});if(r.error){const existing=await supabase.from('konsoliss_hub_support_messages').select('id').eq('id',key).eq('ticket_id',id).eq('sender_id',uid).maybeSingle();if(existing.error||!existing.data)throw r.error;}await ownerMatches(owner);},
 async createTicket(owner,subject,body,key){const uid=await ownerMatches(owner);if(!subject.trim()||!body.trim()||subject.length>160||body.length>4000||!uuid(key))throw Error('Invalid ticket');await sendKonsolissSupport(key,subject,body,uid);await ownerMatches(owner);}
};
