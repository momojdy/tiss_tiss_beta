import Stripe from 'npm:stripe@23.2.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { serveWithSentry } from '../_shared/serveWithSentry.ts';

serveWithSentry('wallet-card-topup-webhook', async request => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const key = Deno.env.get('WALLET_STRIPE_API_KEY');
  const secret = Deno.env.get('WALLET_STRIPE_WEBHOOK_SECRET');
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const signature = request.headers.get('stripe-signature');
  if (!key || !secret || !url || !serviceKey) return new Response(null, { status: 503 });
  if (!signature) return new Response(null, { status: 400 });
  const stripe = new Stripe(key, { apiVersion: '2026-11-18.endive' as Stripe.LatestApiVersion });
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return new Response(null, { status: 400 });
  }
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.async_payment_failed':
    case 'checkout.session.expired': {
      const received = event.data.object;
      if (!received.metadata?.wallet_topup) break;
      const session = await stripe.checkout.sessions.retrieve(received.id, { expand: ['payment_intent.payment_method'] });
      const topupId = session.metadata?.wallet_topup;
      const intent = typeof session.payment_intent === 'object' ? session.payment_intent : null;
      const method = typeof intent?.payment_method === 'object' ? intent?.payment_method : null;
      const state = session.payment_status === 'paid' ? 'paid'
        : event.type === 'checkout.session.expired' ? 'expired'
        : event.type === 'checkout.session.async_payment_failed' ? 'failed' : null;
      if (!state) break;
      if (!topupId || (state === 'paid' && (intent?.status !== 'succeeded' ||
        intent.amount_received !== session.amount_total || intent.currency !== 'usd' || method?.type !== 'card'))) {
        return new Response(null, { status: 500 });
      }
      const { data, error } = await db.rpc('wallet_card_topup_record_provider_event', {
        p_id: topupId, p_session: session.id, p_payment: intent?.id ?? null,
        p_cents: session.amount_total, p_currency: session.currency, p_status: state,
      });
      if (error || data !== true) return new Response(null, { status: 500 });
      break;
    }
    case 'charge.refunded':
    case 'charge.dispute.created': {
      const object = event.data.object;
      const paymentId = typeof object.payment_intent === 'string' ? object.payment_intent : object.payment_intent?.id;
      if (!paymentId) break;
      const intent = await stripe.paymentIntents.retrieve(paymentId);
      if (!intent.metadata?.wallet_topup) break;
      const { data, error } = await db.rpc('wallet_card_topup_flag_review', { p_payment: paymentId });
      if (error || data !== true) return new Response(null, { status: 500 });
      break;
    }
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 500 });
  }
});
