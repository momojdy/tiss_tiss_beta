'use strict';
// Executable server-side reference, NOT an API, database adapter, or deployed function.
// Every context value must be loaded from trusted records inside a DB transaction.
const { randomBytes, createHash, timingSafeEqual } = require('node:crypto');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TTL = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;
function requireRule(ok, code) { if (!ok) throw new Error(code); }
const id = value => typeof value === 'string' && UUID.test(value);
const integer = value => Number.isSafeInteger(value) && value >= 0;
function actor(ctx) {
  requireRule(ctx.actor?.sessionVerified === true && ctx.actor?.anonymous === false && id(ctx.actor.userId), 'AUTH_REQUIRED');
  requireRule(integer(ctx.now), 'INVALID_CLOCK');
  return ctx.actor.userId;
}
function pointRules(ctx) {
  const { listing, point, business, feature, market } = ctx;
  requireRule(id(listing?.id) && id(point?.id) && id(business?.id), 'INVALID_SOURCE');
  requireRule(business.verification === 'verified' && business.isLive === true && feature?.businessId === business.id && feature?.feature === 'general' && feature?.status === 'active', 'MERCHANT_UNAVAILABLE');
  requireRule(listing.businessId === business.id && listing.published === true && listing.pickupEnabled === true && point.businessId === business.id && point.status === 'active' && point.approved === true, 'PICKUP_UNAVAILABLE');
  requireRule(Array.isArray(point.listingIds) && point.listingIds.includes(listing.id) && typeof market === 'string' && listing.market === market && point.market === market && business.market === market, 'MARKET_OR_LISTING_MISMATCH');
  requireRule(integer(point.version) && integer(listing.version) && integer(point.feeMinor) && /^[A-Z]{3}$/.test(point.currency) && point.currency === listing.currency, 'INVALID_CONFIGURATION');
}
function configure(ctx) {
  const userId = actor(ctx); const m = ctx.membership;
  requireRule(id(ctx.business?.id) && ctx.business.verification === 'verified' && ctx.business.isLive === true && ctx.feature?.businessId === ctx.business.id && ctx.feature?.feature === 'general' && ctx.feature?.status === 'active', 'MERCHANT_UNAVAILABLE');
  requireRule(m?.active === true && m.userId === userId && m.businessId === ctx.business.id && ['owner','admin'].includes(m.role) && m.canConfigure === true, 'CONFIG_FORBIDDEN');
  // Config stays pending until separately approved by platform moderation.
  return { businessId:ctx.business.id, status:'pending' };
}
function quote(ctx, quantity) {
  actor(ctx); pointRules(ctx);
  requireRule(integer(quantity) && quantity > 0 && quantity <= 99 && integer(ctx.listing.available) && ctx.listing.available >= quantity && integer(ctx.point.capacity) && ctx.point.capacity >= quantity, 'UNAVAILABLE_QUANTITY');
  return Object.freeze({ buyerId: ctx.actor.userId, listingId: ctx.listing.id, businessId: ctx.business.id, pointId: ctx.point.id, pointVersion: ctx.point.version, listingVersion: ctx.listing.version, market: ctx.market, quantity, feeMinor: ctx.point.feeMinor, currency: ctx.point.currency, expiresAt: ctx.now + TTL });
}
function validateQuote(ctx, savedQuote, quantity) {
  const current = quote(ctx, quantity);
  requireRule(integer(savedQuote?.expiresAt) && savedQuote.expiresAt > ctx.now, 'QUOTE_EXPIRED');
  // savedQuote comes from server storage, never from the request body.
  for (const key of Object.keys(current)) if (key !== 'expiresAt') requireRule(current[key] === savedQuote[key], 'QUOTE_CHANGED');
  return current;
}
function orderRules(ctx) {
  actor(ctx); pointRules(ctx);
  const { order, listing, point, business } = ctx;
  requireRule(id(order?.id) && id(order?.buyerId) && order.method === 'pickup' && order.businessId === business.id && order.listingId === listing.id && order.pointId === point.id && order.market === ctx.market && order.currency === point.currency, 'ORDER_MISMATCH');
  // Prepaid-only provisional policy; never trust a client payment flag.
  requireRule(order.paymentStatus === 'paid' && !order.disputed && !order.refunded && !order.cancelled && integer(order.pickupDeadline) && order.pickupDeadline > ctx.now && integer(order.revision), 'ORDER_INELIGIBLE');
}
function staff(ctx) {
  const userId = actor(ctx); const m = ctx.membership;
  requireRule(m?.active === true && m.userId === userId && m.businessId === ctx.business.id && ['owner','admin','staff'].includes(m.role) && m.canHandover === true && Array.isArray(m.pointIds) && m.pointIds.includes(ctx.point.id), 'STAFF_FORBIDDEN');
}
function buyer(ctx) { requireRule(actor(ctx) === ctx.order?.buyerId, 'BUYER_FORBIDDEN'); }
function ready(ctx) {
  orderRules(ctx); staff(ctx);
  requireRule(ctx.order.status === 'reserved' || ctx.order.status === 'preparing', 'BAD_TRANSITION');
  return { status: 'ready', readyAt: ctx.now, revision: ctx.order.revision + 1 };
}
function digest(order, rawToken) {
  return createHash('sha256').update(JSON.stringify([order.id, order.buyerId, order.businessId, order.pointId, order.revision, rawToken])).digest('hex');
}
function issue(ctx) {
  orderRules(ctx); buyer(ctx);
  requireRule(ctx.order.status === 'ready', 'NOT_READY');
  const rawToken = randomBytes(32).toString('base64url');
  return { rawToken, credential: { orderId: ctx.order.id, revision: ctx.order.revision, digest: digest(ctx.order, rawToken), expiresAt: Math.min(ctx.now + TTL, ctx.order.pickupDeadline), usedAt: null, attempts: 0 } };
}
function redeem(ctx, rawToken) {
  orderRules(ctx); staff(ctx);
  requireRule(ctx.order.status === 'ready', 'NOT_READY');
  const c = ctx.credential;
  requireRule(c?.orderId === ctx.order.id && c.revision === ctx.order.revision && c.usedAt === null && integer(c.expiresAt) && c.expiresAt > ctx.now && integer(c.attempts) && c.attempts < MAX_ATTEMPTS && /^[0-9a-f]{64}$/.test(c.digest), 'CREDENTIAL_UNAVAILABLE');
  const valid = typeof rawToken === 'string' && /^[A-Za-z0-9_-]{43}$/.test(rawToken) && timingSafeEqual(Buffer.from(c.digest,'hex'), Buffer.from(digest(ctx.order,rawToken),'hex'));
  // Persist the failed attempt atomically; do not roll it back with an exception.
  if (!valid) return { accepted:false, attempts:c.attempts+1 };
  return { accepted:true, usedAt:ctx.now, status:'collected', collectedBy:ctx.actor.userId, revision:ctx.order.revision+1 };
}
module.exports = {configure,quote,validateQuote,ready,issue,redeem,TTL,MAX_ATTEMPTS};
