import {recordWindow,chatHistory,watchChat} from '../chatHistory';
import {noticeText} from '../../../lib/notificationCopy';
import {bookingCopy,bookingTerm} from '../bookingCopy';
import {supabase} from '../../../lib/supabase';
import {sendKonsolissSupport} from '../supportApi';
import {rangeWindow,warehouseWindow,applyChatCounts,pendingRows,amount,cursorFilter,emptyHub,firstPaymentPage,noticeTarget,ordered,orderActive,paymentPageSize,quotePending,short,uuid,type HubPaymentPage,type PaymentScope,type PaymentCursors,type PaymentSource,type HubApi,type HubData,type HubRecord,type HubTarget} from './model';
async function ownerMatches(owner:string|null):Promise<string>{const {data,error}=await supabase.auth.getUser();if(error||!owner||data.user?.id!==owner)throw Error('Account changed');return owner;}
type Row=Record<string,any>;
type Result={data:any;error:any;count?:number|null};
const booking:HubTarget={kind:'bookings'};
const bookingTarget=(id:string,bookingKind:'order'|'quote'='order'):HubTarget=>({kind:'bookings',id,bookingKind});
const sourcing=(id:string):HubTarget=>({kind:'sourcing',id});
const warehouse=(id:string):HubTarget=>({kind:'warehouse',id});
const ticket=(id:string):HubTarget=>({kind:'ticket',id});
function record(r:Row,title:string,target:HubTarget,detail?:string):HubRecord{return {id:String(r.id??r.request_id),title,detail,status:r.status,date:r.created_at??r.updated_at,target,reference:String(r.id??r.request_id)};}
function cents(value:unknown):number|undefined{const n=typeof value==='number'?value:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN;return Number.isSafeInteger(n)&&n>=0?n:undefined;}
function ledgerAmount(r:Row):string|undefined{
 const hasWallet=r.wallet_amount!=null&&r.wallet_currency;const val=hasWallet?r.wallet_amount:r.original_amount,cur=hasWallet?r.wallet_currency:r.original_currency;
 if(val==null||!cur||!Number.isFinite(Number(val)))return undefined;
 return String(cur)+' '+String(val);
}
async function paymentPage(uid:string,scope:PaymentScope,cursors:PaymentCursors):Promise<HubPaymentPage>{
 const sources:PaymentSource[]=scope==='wallet'?['wallet']:['bookings','sourcing'];
 const next:PaymentCursors={},rows:HubRecord[]=[];let partial=false;
 await Promise.all(sources.filter(source=>Object.prototype.hasOwnProperty.call(cursors,source)).map(async source=>{
  const dateColumn=source==='wallet'?'created_at':'paid_at',idColumn=source==='sourcing'?'request_id':'id',cursor=cursors[source];
  let query=source==='wallet'?supabase.from('wallet_transactions').select('id,status,description,wallet_amount,wallet_currency,original_amount,original_currency,created_at,direction,reference_id').eq('user_id',uid).ilike('feature_name','konsoliss'):source==='bookings'?supabase.from('konsoliss_booking_orders').select('id,status,paid_cents,paid_at,verified_payment_reference,physical_entitlement_cbm').eq('customer_id',uid).not('paid_at','is',null).not('verified_payment_reference','is',null).neq('verified_payment_reference','').gt('paid_cents',0):supabase.from('konsoliss_sourcing_payments').select('request_id,status,amount_cents,effective_amount_cents,refunded_cents,paid_at').eq('customer_id',uid).not('paid_at','is',null).in('status',['paid','refunded','partially_refunded']);
  if(cursor)query=query.or(cursorFilter(cursor,dateColumn,idColumn));
  const result=await query.order(dateColumn,{ascending:false}).order(idColumn,{ascending:false}).limit(paymentPageSize+1);
  if(result.error||!Array.isArray(result.data)){partial=true;next[source]=cursor??null;return;}
  const page=result.data.slice(0,paymentPageSize) as Row[];
  if(result.data.length>paymentPageSize&&page.length){const last=page[page.length-1];next[source]={date:String(last[dateColumn]),id:String(last[idColumn])};}
  for(const r of page){
   if(source==='wallet'){rows.push({...record(r,r.description||'Wallet transaction',{kind:'none'},r.reference_id??undefined),id:'wallet:'+r.id,reference:r.reference_id??r.id,direction:r.direction,amount:ledgerAmount(r)});continue;}
   if(source==='bookings'){
    // Paid date, positive cents and a nonblank verified provider reference are required. Never expose that reference.
    if(!r.paid_at||typeof r.verified_payment_reference!=='string'||!r.verified_payment_reference.trim()||!cents(r.paid_cents))continue;
    rows.push({...record({...r,created_at:r.paid_at},'Booking payment',bookingTarget(r.id),short(r.id)),id:'booking-payment:'+r.id,titleKey:'bookingPayment',amount:amount(cents(r.paid_cents))});continue;
   }
   const original=cents(r.amount_cents),effective=cents(r.effective_amount_cents)??original,refund=cents(r.refunded_cents);
   if(!r.paid_at||!original||!effective)continue;
   rows.push({...record({...r,created_at:r.paid_at},'Sourcing payment',sourcing(r.request_id),short(r.request_id)),id:'sourcing-payment:'+r.request_id,titleKey:'sourcingPayment',amount:amount(effective),originalAmount:effective!==original?amount(original):undefined,refundedAmount:refund&&refund>0?amount(refund):undefined});
  }
 }));
 return {rows:ordered(rows),next,partial};
}
function localizedNotice(row:Row,locale:string){
 // Translate known legacy system text only. Document names and free-form content stay verbatim.
 const warehouse=row.notification_type==='konsoliss_warehouse_status';
 return {...record(row,warehouse?noticeText(locale,row.title):row.title,noticeTarget(row),warehouse&&row.body?noticeText(locale,row.body):row.body),unread:!row.read,noticeId:row.id};
}
async function load(owner:string|null,locale='en',windows:Record<string,number>={}):Promise<HubData>{
 const label=(english:string)=>bookingCopy(locale,english);
 const uid=await ownerMatches(owner);const d=emptyHub();
 const depth=(...sections:string[])=>1+(windows.search||0)+sections.reduce((total,key)=>total+(windows[key]||0),0);
 // All client-accessible records explicitly scope the owner in addition to database RLS.
 const [orders,quotes,service,sourcingRows,notifications,payments,support,addresses,warehouseRows,active,pending,complete,unread,docs,rights,awaiting,verifiedPayments]=await Promise.all([
 recordWindow(()=>supabase.from('konsoliss_booking_orders').select('id,status,physical_entitlement_cbm,paid_cents,verified_payment_reference,accepted_scope,created_at,paid_at,received_cbm').eq('customer_id',uid),depth('documents','activity','home'),'created_at'),
 recordWindow(()=>supabase.from('konsoliss_booking_quotes').select('id,status,shipping_mode,country,region,physical_cbm,approved_total_cents,created_at,expires_at').eq('customer_id',uid),depth('activity','home'),'created_at'),
 recordWindow(()=>supabase.from('konsoliss_customer_service_requests').select('id,order_id,request_kind,description,status,created_at,decision_note').eq('customer_id',uid),depth('requests','claims','activity','home'),'created_at'),
 recordWindow(()=>supabase.from('konsoliss_sourcing_requests').select('id,kind,items,status,work_state,created_at,updated_at').eq('customer_id',uid),depth('messages','requests','activity','home'),'updated_at'),
 recordWindow(()=>supabase.from('notifications').select('id,title,body,read,notification_type,metadata,created_at').eq('user_id',uid).ilike('feature_name','konsoliss'),depth('notifications','activity'),'created_at'),
 paymentPage(uid,'wallet',firstPaymentPage('wallet')),
 recordWindow(()=>supabase.from('settings_support_requests').select('id,subject,message,status,ticket_code,created_at').eq('user_id',uid).like('subject','[Konsoliss] %'),depth('support','messages'),'created_at'),
 rangeWindow((from,to)=>supabase.from('user_addresses').select('id,recipient_name,country,department,city,street_address,apartment,postal_code,is_default').eq('user_id',uid).order('is_default',{ascending:false}).order('id',{ascending:false}).range(from,to),depth('addresses'),'id'),
 warehouseWindow((offset,limit)=>supabase.rpc('konsoliss_warehouse_list',{p_admin:false,p_limit:limit,p_offset:offset}),depth('requests','claims','activity','home')),
 supabase.from('konsoliss_booking_orders').select('id',{count:'exact',head:true}).eq('customer_id',uid).in('status',orderActive),
 supabase.from('konsoliss_booking_quotes').select('id',{count:'exact',head:true}).eq('customer_id',uid).in('status',quotePending),
 supabase.from('konsoliss_booking_orders').select('id',{count:'exact',head:true}).eq('customer_id',uid).eq('status','completed'),
 supabase.from('notifications').select('id',{count:'exact',head:true}).eq('user_id',uid).ilike('feature_name','konsoliss').eq('read',false),
 recordWindow(()=>supabase.from('konsoliss_hub_documents').select('id,title,description,created_at').eq('customer_id',uid).eq('published',true),depth('documents'),'created_at'),
 rangeWindow((from,to)=>supabase.from('konsoliss_rights_balance').select('right_id,order_id,active_cbm,tracking_due_at').eq('customer_id',uid).gt('active_cbm',0).order('tracking_due_at').order('right_id').range(from,to),depth('home'),'right_id'),
 supabase.from('konsoliss_booking_orders').select('id',{count:'exact',head:true}).eq('customer_id',uid).eq('status','awaiting_verified_payment'),
 paymentPage(uid,'records',firstPaymentPage('records'))
 ]);await ownerMatches(owner);
 const get=(result:Result,section:string):Row[]=>{if(result.error||!Array.isArray(result.data)){d.errors.push(section);return [];}return result.data;};
 if(!active.error&&!pending.error&&!complete.error&&!awaiting.error&&[active.count,pending.count,complete.count,awaiting.count].every(n=>typeof n==='number'))d.counts={active:active.count!,pending:pending.count!+awaiting.count!,completed:complete.count!};else d.errors.push('bookings');
 if(!unread.error&&typeof unread.count==='number')d.unread=unread.count;else d.errors.push('notifications');
 d.olderSections=[];
 if(warehouseRows.more)d.olderSections.push('requests','claims','activity');
 if(addresses.more)d.olderSections.push('addresses');
 if(orders.more||quotes.more||sourcingRows.more||warehouseRows.more||rights.more)d.olderSections.push('home');
 if(orders.more)d.olderSections.push('documents','activity');
 if(quotes.more)d.olderSections.push('activity');
 if(service.more)d.olderSections.push('requests','claims','activity');
 if(sourcingRows.more)d.olderSections.push('messages','requests','activity');
 if(notifications.more)d.olderSections.push('notifications','activity');
 if(support.more)d.olderSections.push('support','messages');
 if(docs.more)d.olderSections.push('documents');
 if(d.olderSections.length)d.olderSections.push('search');
 const orderList=get(orders,'bookings'),quoteList=get(quotes,'bookings'),serviceList=get(service,'requests'),sourceList=get(sourcingRows,'requests'),noticeList=get(notifications,'notifications'),tickets=get(support,'support'),addressList=get(addresses,'addresses'),documentList=get(docs,'documents');
 d.bookings=ordered([...orderList.map(r=>record(r,label('Booking')+' '+short(r.id),bookingTarget(r.id),[r.accepted_scope?.country,r.physical_entitlement_cbm!=null?r.physical_entitlement_cbm+' CBM':null].filter(Boolean).join(' · '))),...quoteList.map(r=>record(r,label('Quotation')+' '+short(r.id),bookingTarget(r.id,'quote'),[r.shipping_mode,r.country,r.region].filter(Boolean).join(' · ')))]);
 const requestRecords=sourceList.map(r=>record({...r,created_at:r.updated_at??r.created_at},r.kind==='smart'?label('Smart sourcing'):label('Buy for me'),sourcing(r.id),Array.isArray(r.items)?r.items.map((i:Row)=>i.title).filter(Boolean).join(' · '):undefined));
 const ticketRecords=tickets.map(r=>record(r,String(r.subject).replace(/^\[Konsoliss\] /,''),ticket(r.id),r.ticket_code));
 const serviceRecords=serviceList.map(r=>record(r,bookingTerm(locale,r.request_kind),bookingTarget(r.order_id),r.description));
 d.requests=ordered([...requestRecords,...serviceRecords]);d.claims=serviceRecords.filter((_,i)=>['claim','refund','return'].includes(serviceList[i].request_kind));
 d.support=ticketRecords;d.messages=ordered([...requestRecords.map(r=>({...r,target:{kind:'sourcingMessage' as const,id:r.id}})),...ticketRecords]);
 d.notifications=noticeList.map(r=>localizedNotice(r,locale));
 d.payments=payments.rows;d.paymentRecords=verifiedPayments.rows;d.paymentNext={wallet:payments.next,records:verifiedPayments.next};
 if(payments.partial||verifiedPayments.partial)d.errors.push('payments');
 // Booking receipts are links to existing verified records, not fabricated invoices.
 d.documents=[...documentList.map(r=>record(r,r.title,{kind:'document',id:r.id},r.description)),...orderList.filter(r=>r.paid_at&&typeof r.verified_payment_reference==='string'&&r.verified_payment_reference.trim()&&cents(r.paid_cents)).map(r=>({...record(r,label('Booking record')+' '+short(r.id),bookingTarget(r.id),r.physical_entitlement_cbm!=null?r.physical_entitlement_cbm+' CBM':undefined),amount:amount(r.paid_cents)}))];
 d.addresses=addressList.map(r=>record(r,r.recipient_name,{kind:'none'},[r.street_address,r.apartment,r.city,r.department,r.postal_code,r.country].filter(Boolean).join(', ')));
 d.actions=[...quoteList.filter(r=>r.status==='approved'&&(!r.expires_at||new Date(r.expires_at)>new Date())).map(r=>({...record(r,'Review booking quotation',bookingTarget(r.id,'quote'),short(r.id)),titleKey:'actionBookingQuote'})),...sourceList.filter(r=>['quoted','needs_information','quote_selected'].includes(r.status)&&!['closed','external_delivered','warehouse_received','supplier_ordered','inbound','purchasing','refund_review','researching'].includes(r.work_state)||r.work_state==='supplier_change').map(r=>({...record(r,'Review sourcing request',sourcing(r.id),short(r.id)),titleKey:'actionSourcing'}))];
 if(warehouseRows.error||!warehouseRows.data||!Array.isArray(warehouseRows.data.packages)||!Array.isArray(warehouseRows.data.warehouses)){d.errors.push('addresses','requests','actions','claims');}else{
  const w=warehouseRows.data;
  d.addresses=[...w.warehouses.map((a:Row)=>record(a,a.label,{kind:'none'},a.address)),...d.addresses];
  for(const p of w.packages as Row[]){
   if(!p.warehouse_returned_at&&!p.received_at&&!p.tracking_number)d.actions.push({...record(p,'Submit carrier tracking',warehouse(p.id),p.piece_reference),titleKey:'actionTracking'});
   if(!p.warehouse_returned_at&&Number(p.storage?.due_cents)>0)d.actions.push({...record(p,'Outstanding warehouse fee',warehouse(p.id),p.piece_reference),id:p.id+':fee',titleKey:'actionFee',amount:amount(p.storage.due_cents)});
   for(const s of p.services??[]){d.requests.push(record(s,bookingTerm(locale,s.kind),warehouse(p.id),p.piece_reference));if(s.status==='quoted')d.actions.push({...record(s,'Review warehouse service',warehouse(p.id),p.piece_reference),titleKey:'actionWarehouse',amount:amount(s.quoted_cents)});}
   if(p.return_id){const r=record({id:p.return_id,status:p.return_status},label('Supplier return'),warehouse(p.id),p.piece_reference);d.requests.push(r);d.claims.push(r);}
   if(p.tracking_number)d.bookings.push({...record(p,p.piece_reference,warehouse(p.id),p.tracking_number),reference:p.tracking_number});
  }
  const verifiedOrderIds=new Set(orderList.filter(r=>orderActive.includes(r.status)).map(r=>r.id));
  const rightsRows=get(rights,'actions');
  const withoutTracking=new Map<string,Row>();
  // A deadline is shown only when all warehouse rows fit in the response; unknown tracking is never inferred.
  if(!warehouseRows.more)for(const r of rightsRows){
   if(!verifiedOrderIds.has(r.order_id)||!r.tracking_due_at||!Number.isFinite(Date.parse(r.tracking_due_at)))continue;
   const hasTracking=w.packages.some((p:Row)=>p.order_id===r.order_id&&!p.warehouse_returned_at&&(p.received_at||p.carrier_status==='carrier_accepted'));
   if(!hasTracking&&!withoutTracking.has(r.order_id))withoutTracking.set(r.order_id,r);
  }
  for(const r of withoutTracking.values())d.actions.push({...record({id:r.right_id},'Submit carrier tracking',bookingTarget(r.order_id),short(r.order_id)),titleKey:'actionTracking',detail:short(r.order_id),due:r.tracking_due_at} as HubRecord);
 }
 // Filter through the owned parent. A growing list of request UUIDs in the
 // URL can exceed gateway limits and omit findings from older requests.
 const [refunds,findings]=await Promise.all([
  recordWindow(()=>supabase.from('konsoliss_sourcing_refund_reviews')
   .select('id,request_id,reason,status,created_at,konsoliss_sourcing_requests!inner(customer_id)')
   .eq('konsoliss_sourcing_requests.customer_id',uid),depth('claims')),
  recordWindow(()=>supabase.from('konsoliss_sourcing_findings')
   .select('id,request_id,kind,remarks,published_at,konsoliss_sourcing_requests!inner(customer_id)')
   .eq('konsoliss_sourcing_requests.customer_id',uid).eq('status','published').eq('kind','report')
   .not('published_at','is',null),depth('documents'),'published_at')
 ]);
 await ownerMatches(owner);
 if(refunds.more)d.olderSections.push('claims','search');
 if(findings.more)d.olderSections.push('documents','search');
 d.claims.push(...get(refunds,'claims').map(r=>record(r,label('Sourcing refund'),sourcing(r.request_id),r.reason)));
 d.documents.push(...get(findings,'documents').map(r=>record({...r,created_at:r.published_at},label('Inspection report'),sourcing(r.request_id),r.remarks)));
 d.documents=ordered(d.documents);
 d.claims=ordered(d.claims);
 const [reviews,counts]=await Promise.all([supabase.rpc('konsoliss_pending_checkout',{p_action:'list'}),supabase.rpc('konsoliss_chat_unread')]);
 if(counts.error||!counts.data||typeof counts.data!=='object')d.errors.push('messages');
 else applyChatCounts(d,counts.data);
 await ownerMatches(owner);
 const drafts=pendingRows(reviews.data);
 if(reviews.error||!Array.isArray(reviews.data?.rows)){d.errors.push('activity','actions');d.counts=null;}
 d.actions.unshift(...drafts);
 if(d.counts)d.counts.pending+=drafts.length;
 d.activity=[...drafts,...ordered([...d.notifications,...d.requests,...d.payments,...d.bookings])];d.errors=[...new Set(d.errors)];return d;
}
async function ownTicket(owner:string|null,id:string){const uid=await ownerMatches(owner);if(!uuid(id))throw Error('Invalid ticket');const r=await supabase.from('settings_support_requests').select('id').eq('id',id).eq('user_id',uid).like('subject','[Konsoliss] %').single();if(r.error||!r.data)throw Error('Ticket unavailable');return uid;}
export const hubApi:HubApi={
 watch:(id,refresh)=>watchChat(supabase,'support',id,refresh),
 async notice(owner,id,locale='en'){
  const uid=await ownerMatches(owner);
  if(!uuid(id))throw Error('Invalid notification');
  const {data,error}=await supabase.from('notifications').select('id,title,body,read,notification_type,metadata,created_at')
   .eq('user_id',uid).eq('id',id).eq('destination','konsoliss').ilike('feature_name','konsoliss').single();
  await ownerMatches(owner);
  if(error||!data)throw Error('Notification unavailable');
  return localizedNotice(data,locale);
 },
 load,
 async loadPayments(owner,scope,cursors){const uid=await ownerMatches(owner);const result=await paymentPage(uid,scope,cursors);await ownerMatches(owner);return result;},
 async documentUrl(owner,id){const uid=await ownerMatches(owner);if(!uuid(id))throw Error("Invalid document");const r=await supabase.from("konsoliss_hub_documents").select("storage_path").eq("id",id).eq("customer_id",uid).eq("published",true).single();if(r.error||!r.data)throw Error("Document unavailable");const signed=await supabase.storage.from("konsoliss-hub-documents").createSignedUrl(r.data.storage_path,60);await ownerMatches(owner);if(signed.error||!signed.data?.signedUrl)throw Error("Document unavailable");return signed.data.signedUrl;},
 async readNotice(owner,id){const uid=await ownerMatches(owner);if(!uuid(id))throw Error('Invalid notice');const r=await supabase.from('notifications').update({read:true}).eq('id',id).eq('user_id',uid).ilike('feature_name','konsoliss').select('id').single();if(r.error||!r.data)throw Error('Notice unavailable');await ownerMatches(owner);},
 async thread(owner,id,pages=1){const uid=await ownTicket(owner,id);const [base,replies]=await Promise.all([supabase.from('settings_support_requests').select('id,message,created_at').eq('id',id).eq('user_id',uid).single(),chatHistory(supabase,'support',id,'id,body,sender_id,created_at,read_at,recalled_at,reply_to_id',pages)]);await ownerMatches(owner);if(base.error||replies.error||!base.data||!replies.data)throw Error('Conversation unavailable');return [{older:replies.more,id:base.data.id,body:base.data.message,original:true,mine:true,date:base.data.created_at},...replies.data.reverse().map((m:Row)=>({id:m.id,body:m.body,read_at:m.read_at,recalled_at:m.recalled_at,reply_to_id:m.reply_to_id,mine:m.sender_id===uid,date:m.created_at}))];},
 async chatAction(owner,id,action,ids){
  await ownTicket(owner,id);
  const {error}=await supabase.rpc('konsoliss_chat_action',{p_kind:'support',p_thread:id,p_action:action,p_ids:ids});
  if(error)throw error;
  await ownerMatches(owner);
 },
 async reply(owner,id,body,key,replyTo){const uid=await ownTicket(owner,id);if(!uuid(key)||!body.trim()||body.length>4000)throw Error('Invalid message');const r=await supabase.from('konsoliss_hub_support_messages').insert({id:key,ticket_id:id,sender_id:uid,body:body.trim(),reply_to_id:replyTo||null});if(r.error){const existing=await supabase.from('konsoliss_hub_support_messages').select('id').eq('id',key).eq('ticket_id',id).eq('sender_id',uid).maybeSingle();if(existing.error||!existing.data)throw r.error;}await ownerMatches(owner);},
 async createTicket(owner,subject,body,key){const uid=await ownerMatches(owner);if(!subject.trim()||!body.trim()||subject.length>160||body.length>4000||!uuid(key))throw Error('Invalid ticket');await sendKonsolissSupport(key,subject,body,uid);await ownerMatches(owner);}
};
