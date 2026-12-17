// Separate physical-products card adapter. Deploy only after test-mode verification.
// No provider call without explicitly approved configuration; no mobile subscription charges.
import Stripe from 'npm:stripe@23.2.0';
import {createClient} from 'npm:@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type, stripe-signature, x-general-worker-secret','Access-Control-Allow-Methods':'POST, OPTIONS'};
const json=(x:unknown,status=200)=>Response.json(x,{status,headers:cors});
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
type Context={id:string;customer_id:string;total_minor:number;currency:string;payment_state:string;attempt_ref:string|null};
type Expired=Context&{created_at:string};
type Refund={order_id:string;parent_id:string;total_minor:number;currency:string;intent_id:string};
const equal=(a:string,b:string)=>{const x=new TextEncoder().encode(a),y=new TextEncoder().encode(b);let d=x.length^y.length;for(let i=0;i<Math.max(x.length,y.length);i++)d|=(x[i]??0)^(y[i]??0);return d===0;};
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST')return json({error:'METHOD'},405);
 const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!anon||!key)return json({error:'NOT_AVAILABLE'},503);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 async function rpc<T>(n:string,args:Record<string,unknown>):Promise<T>{const{data,error}=await db.rpc(n,args);if(error)throw Error(n);return data as T;}
 const secret=Deno.env.get('GENERAL_STRIPE_SECRET_KEY'),pub=Deno.env.get('GENERAL_STRIPE_PUBLISHABLE_KEY'),webhook=Deno.env.get('GENERAL_STRIPE_WEBHOOK_SECRET');
 const enabled=Deno.env.get('GENERAL_STRIPE_APPROVED')==='true'&&!!secret&&!!pub&&!!webhook;
 const stripe=secret?new Stripe(secret,{apiVersion:'2026-11-18.endive' as Stripe.LatestApiVersion}):null;
 const valid=(pi:Stripe.PaymentIntent,p:Context)=>pi.metadata.wantiss_general_parent_id===p.id&&pi.metadata.wantiss_general_customer_id===p.customer_id&&pi.amount===p.total_minor&&pi.currency===p.currency.toLowerCase();
 async function intent(p:Context){
  if(!stripe)throw Error('UNAVAILABLE');
  if(!Number.isSafeInteger(p.total_minor)||p.total_minor<=0||p.currency!=='USD')throw Error('INVALID_AMOUNT');
  const pi=p.attempt_ref?await stripe.paymentIntents.retrieve(p.attempt_ref):await stripe.paymentIntents.create({amount:p.total_minor,currency:'usd',automatic_payment_methods:{enabled:true},metadata:{wantiss_general_parent_id:p.id,wantiss_general_customer_id:p.customer_id}},{idempotencyKey:'wantiss-general:'+p.id});
  if(!valid(pi,p))throw Error('MISMATCH');
  if(!p.attempt_ref)await rpc('wantiss_general_card_bind',{p_actor:p.customer_id,p_parent:p.id,p_intent:pi.id});
  return pi;
 }
 async function reconcile(pi:Stripe.PaymentIntent){
  const parent=pi.metadata.wantiss_general_parent_id;if(!uuid.test(parent??''))return;
  if(pi.status==='succeeded')await rpc('wantiss_general_card_paid',{p_parent:parent,p_intent:pi.id,p_amount:pi.amount_received,p_currency:pi.currency});
  else if(pi.status==='canceled')await rpc('wantiss_general_card_cancelled',{p_parent:parent,p_intent:pi.id});
 }
 try{
  const signature=req.headers.get('stripe-signature');
  if(signature){
   if(!stripe||!webhook)return json({error:'NOT_AVAILABLE'},503);
   const event=await stripe.webhooks.constructEventAsync(await req.text(),signature,webhook,undefined,Stripe.createSubtleCryptoProvider());
   if(event.type==='payment_intent.succeeded'||event.type==='payment_intent.canceled'){const id=(event.data.object as Stripe.PaymentIntent).id;await reconcile(await stripe.paymentIntents.retrieve(id));}
   if(event.type==='refund.created'||event.type==='refund.updated'){
    const refund=await stripe.refunds.retrieve((event.data.object as Stripe.Refund).id);
    const pi=typeof refund.payment_intent==='string'?refund.payment_intent:refund.payment_intent?.id;
    const order=refund.metadata?.wantiss_general_order_id;
    if(pi&&uuid.test(order??'')&&refund.status==='succeeded')await rpc('wantiss_general_card_refunded',{p_order:order,p_refund:refund.id,p_intent:pi,p_amount:refund.amount,p_currency:refund.currency});
    else if(pi&&refund.status==='succeeded'&&!order){const p=await stripe.paymentIntents.retrieve(pi);if(uuid.test(p.metadata.wantiss_general_parent_id??''))await rpc('wantiss_general_card_disputed',{p_parent:p.metadata.wantiss_general_parent_id,p_intent:p.id,p_reason:'Unmatched external refund'});}
   }
   if(event.type==='charge.dispute.created'){
    const d=event.data.object as Stripe.Dispute;const charge=await stripe.charges.retrieve(typeof d.charge==='string'?d.charge:d.charge.id);const id=typeof charge.payment_intent==='string'?charge.payment_intent:charge.payment_intent?.id;
    if(id){const pi=await stripe.paymentIntents.retrieve(id);if(uuid.test(pi.metadata.wantiss_general_parent_id??''))await rpc('wantiss_general_card_disputed',{p_parent:pi.metadata.wantiss_general_parent_id,p_intent:id,p_reason:'Provider dispute'});}
   }
   return json({received:true});
  }
  const body=await req.json();
  if(body.action==='worker'){
   const expected=Deno.env.get('GENERAL_COMMERCE_WORKER_SECRET'),provided=req.headers.get('x-general-worker-secret');
   if(!expected||expected.length<32||!provided||!equal(expected,provided))return json({error:'FORBIDDEN'},403);
   const result={expired:0,refunded:0,settled:0,renewed:0,acceptance_expired:0,needs_review:0};
   result.acceptance_expired=await rpc<number>('wantiss_general_expire_acceptance',{p_limit:20});
   for(const x of await rpc<{id:string}[]>('wantiss_general_settlement_queue',{p_limit:20})){try{await rpc('wantiss_general_settle_wallet',{p_order:x.id});result.settled++;}catch{result.needs_review++;}}
   try{const r=await rpc<{renewed:number;failed:number}>('wantiss_import_wallet_renewals',{p_limit:20});result.renewed=r.renewed;result.needs_review+=r.failed;}catch{result.needs_review++;}
   if(stripe){
    for(const p of await rpc<Expired[]>('wantiss_general_card_expiry_queue',{p_limit:20})){
     try{
      // Idempotency is not permanent. Never create an ambiguous old intent.
      if(!p.attempt_ref&&(!enabled||Date.now()-Date.parse(p.created_at)>20*3600000)){result.needs_review++;continue;}
      let pi=await intent(p);
      if(pi.status!=='succeeded'&&pi.status!=='canceled'&&pi.status!=='processing')pi=await stripe.paymentIntents.cancel(pi.id,{}, {idempotencyKey:'general-expire:'+p.id});
      await reconcile(pi);if(pi.status==='canceled')result.expired++;else if(pi.status!=='succeeded')result.needs_review++;
     }catch{result.needs_review++;}
    }
    for(const r of await rpc<Refund[]>('wantiss_general_card_refund_queue',{p_limit:20})){
     try{
      // Recover by immutable order metadata before trying a create; incomplete lookup is quarantined.
      const list=await stripe.refunds.list({payment_intent:r.intent_id,limit:100});
      const matches=list.data.filter(x=>x.metadata?.wantiss_general_order_id===r.order_id);
      if(list.has_more||matches.length>1){result.needs_review++;continue;}
      const refund=matches[0]??await stripe.refunds.create({payment_intent:r.intent_id,amount:r.total_minor,metadata:{wantiss_general_order_id:r.order_id}},{idempotencyKey:'general-refund:'+r.order_id});
      if(refund.amount!==r.total_minor||refund.currency!==r.currency.toLowerCase()){result.needs_review++;continue;}
      if(refund.status==='succeeded'){await rpc('wantiss_general_card_refunded',{p_order:r.order_id,p_refund:refund.id,p_intent:r.intent_id,p_amount:refund.amount,p_currency:refund.currency});result.refunded++;}
      else result.needs_review++;
     }catch{result.needs_review++;}
    }
   }
   return json(result);
  }
  const authorization=req.headers.get('Authorization');if(!authorization)return json({error:'UNAUTHORIZED'},401);
  const client=createClient(url,anon,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const{data:{user},error}=await client.auth.getUser();if(error||!user)return json({error:'UNAUTHORIZED'},401);
  if(body.action==='availability')return json({enabled,publishable_key:enabled?pub:null});
  if(body.action!=='start'||!uuid.test(body.parent_id??'')||!enabled||!stripe)return json({error:'NOT_AVAILABLE'},403);
  const context=await rpc<Context>('wantiss_general_card_context',{p_actor:user.id,p_parent:body.parent_id});
  if(context.payment_state!=='unpaid')return json({state:context.payment_state});
  const pi=await intent(context);
  if(pi.status==='succeeded'||pi.status==='canceled'){await reconcile(pi);return json({state:pi.status});}
  if(!pi.client_secret)return json({error:'NOT_AVAILABLE'},503);
  return json({state:pi.status,client_secret:pi.client_secret,publishable_key:pub});
 }catch{return json({error:'OPERATION_UNCONFIRMED'},503);}
});
