const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const query = 'Synthetic API rice';
const merchantName = 'Synthetic API merchant';
const migrationDirectory = path.resolve(__dirname, '../supabase/migrations');

// Only the discovery responses are fixtures. Auth, market preference, product
// catalogue and checkout continue to use real isolated services.
module.exports = async function install({ pg, base, actors, report }) {
  assert.equal(new URL(base).hostname, '127.0.0.1');
  const { customer, superAdmin, vendor } = actors;
  for (const file of ['20261204182451_wantiss_shopping_market_catalogue.sql', '20261204192250_wantiss_customer_shopping_preference.sql']) {
    pg(fs.readFileSync(path.join(migrationDirectory, file), 'utf8'));
  }
  const marketId = pg("select market_id from public.wantiss_shopping_markets where country_code = 'HT'");
  pg(`insert into public.wantiss_shopping_preferences(user_id, market_id) values ('${customer.id}', '${marketId}'); notify pgrst,'reload schema'`);
  const order = report.confirmedOrderIds.pickup;
  const product = JSON.parse(pg(`select json_build_object('id', p.id, 'business', p.business_id, 'storeId', o.store_id, 'scheduleId', s.id)
    from public.goodies_orders o join public.goodies_products p on p.id::text = o.items->0->>'id'
    join public.goodies_store_schedules s on s.store_id = o.store_id where o.id = '${order}'`));
  const approved = await superAdmin.sdk.rpc('goodies_admin_review_product', { p_product_id: product.id, p_status: 'approved', p_note: null });
  assert.equal(approved.error, null);
  const available = await vendor.sdk.rpc('goodies_vendor_set_product_availability', { p_business: product.business, p_id: product.id, p_available: true });
  assert.equal(available.error, null);

  const contextRevision = randomBytes(32).toString('hex');
  const sourceRevision = randomBytes(32).toString('hex');
  const productRef = { feature: 'goodies', kind: 'product', sourceId: product.id };
  const merchantRef = { feature: 'goodies', kind: 'merchant', sourceId: product.scheduleId };
  const rpcPrefix = '/rest/v1/rpc/';
  const endpoints = new Set([
    'wantiss_discovery_context_v1', 'wantiss_discovery_feed_v1', 'wantiss_discovery_search_v1',
    'wantiss_goodies_discovery_route_v1', 'wantiss_goodies_search_route_v1',
  ]);
  const requests = [];
  let rejectProduct = false;
  return {
    query,
    card: 'home-goodies-product-' + product.id,
    merchantCard: 'home-goodies-merchant-' + product.scheduleId,
    rejectProduct: () => { rejectProduct = true; },
    requests,
    async respond({ url, method, headers, body }) {
      if (!url.pathname.startsWith(rpcPrefix)) return;
      const name = url.pathname.slice(rpcPrefix.length);
      if (method !== 'POST' || !endpoints.has(name)) return;
      const user = await fetch(base + '/auth/v1/user', { headers, signal: AbortSignal.timeout(5000) });
      if (!user.ok || (await user.json()).id !== customer.id) return Response.json({}, { status: 403 });
      const args = JSON.parse(body);
      if (args.p_market !== marketId) return Response.json({}, { status: 403 });
      requests.push(name);
      const serverTime = new Date().toISOString();
      const validUntil = new Date(Date.now() + 60_000).toISOString();
      if (name === 'wantiss_discovery_context_v1') return Response.json({ v: 1, marketId, contextRevision, serverTime, validUntil });
      if (name.endsWith('_route_v1')) {
        const ref = args.p_kind === 'product' ? productRef : merchantRef;
        const denied = rejectProduct && ref === productRef;
        if (denied) rejectProduct = false;
        if (denied || args.p_context !== contextRevision || args.p_id !== ref.sourceId || args.p_kind !== ref.kind || args.p_source_revision !== sourceRevision) {
          return Response.json({ code: 'UNAVAILABLE', retryable: false, requestId: 'census-discovery-route' });
        }
        return Response.json({ v: 1, kind: ref.kind, sourceId: ref.sourceId, storeId: product.storeId, sourceRevision, contextRevision });
      }
      const request = args.p_request;
      if (request?.contextRevision !== contextRevision) return Response.json({}, { status: 400 });
      const search = name === 'wantiss_discovery_search_v1';
      const rows = [{ ref: productRef, title: query }, { ref: merchantRef, title: merchantName }];
      const entries = rows.filter(({ ref, title }) => !search ||
        (title.toLowerCase().includes(String(request.query).toLowerCase()) && (!request.kind || request.kind === ref.kind))
      ).map(({ ref, title }) => ({
        type: 'listing', entryId: JSON.stringify([ref.feature, ref.kind, ref.sourceId]),
        listing: {
          ref, sourceRevision, title, categoryIds: ['goodies:groceries'],
          merchant: { publicId: product.storeId, displayName: merchantName }, media: [],
          ...(ref.kind === 'product' ? { price: { kind: 'exact', amount: { minor: '1000', currency: 'USD', exponent: 2 }, unit: 'item', observedAt: serverTime, indicative: false } } : {}),
          availability: 'available', marketIds: [marketId], sourceUpdatedAt: serverTime, observedAt: serverTime, validUntil, target: { type: 'listing', ref },
        },
      }));
      const page = { v: 1, requestId: 'census-discovery-page', contextRevision, serverTime, validUntil, entries, nextCursor: null, hasMore: false };
      return Response.json(search ? { ...page, surface: 'search', feature: 'goodies' } : { ...page, channel: 'forYou', generation: contextRevision, coverage: 'complete' });
    },
  };
};
