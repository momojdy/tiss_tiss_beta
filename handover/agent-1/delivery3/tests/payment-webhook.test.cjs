const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');

const consumer = process.env.WANTISS_CONSUMER_ROOT;
const ts = require(path.join(consumer, 'node_modules/typescript'));
const functions = path.join(consumer, 'supabase/functions');
function load(relativeFile, bindings) {
  const source = readFileSync(path.join(functions, relativeFile), 'utf8');
  const transformed = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(transformed, {
    exports: module.exports, module, Request, Response, Error, ...bindings,
  }, { filename: relativeFile });
  return module.exports;
}

function setup({ capturedTerms, storedTerms, concurrentIntent, invalidSignature } = {}) {
  const payment = {
    id: 'synthetic-wallet-row', amount: '600.00', currency: 'DOP',
    stripe_payment_intent_id: null, money_request_id: 'synthetic-request', ...storedTerms,
  };
  const captured = {
    id: 'pi_fixture', status: 'succeeded', currency: 'dop', amount_received: 60000, ...capturedTerms,
  };
  const calls = [];
  let handler;
  const stripe = {
    webhooks: { constructEventAsync: async () => {
      if (invalidSignature) throw new Error('Synthetic signature rejected');
      return {
        type: 'payment_intent.succeeded', id: 'evt_synthetic',
        data: { object: { id: 'pi_fixture', metadata: { money_request_id: 'synthetic-request' } } },
      };
    }},
    checkout: { sessions: { list: async args => {
      assert.equal(args.payment_intent, 'pi_fixture');
      return { data: [{ id: 'cs_fixture' }] };
    }}},
    paymentIntents: { retrieve: async () => captured },
  };
  class Stripe {
    static createSubtleCryptoProvider() { return {}; }
    constructor() { return stripe; }
  }
  function from(table) {
    assert.equal(table, 'wallet_payments');
    let update, guarded = false;
    const query = {
      select() { return query; },
      eq() { return query; },
      is(column, value) {
        assert.equal(column, 'stripe_payment_intent_id');
        assert.equal(value, null);
        guarded = true;
        return query;
      },
      update(values) { update = values; return query; },
      async maybeSingle() {
        if (!update) return { data: { ...payment }, error: null };
        assert.ok(guarded, 'Binding must compare against null in the database query.');
        calls.push('binding');
        if (concurrentIntent) {
          payment.stripe_payment_intent_id = concurrentIntent;
          return { data: null, error: null };
        }
        payment.stripe_payment_intent_id = update.stripe_payment_intent_id;
        return { data: { stripe_payment_intent_id: payment.stripe_payment_intent_id }, error: null };
      },
    };
    return query;
  }
  const stub = {
    from,
    async rpc(name, args) {
      assert.equal(name, 'settle_card_money_request');
      assert.equal(args.p_wallet_payment_id, payment.id);
      assert.equal(args.p_stripe_payment_intent_id, payment.stripe_payment_intent_id);
      calls.push('settle');
      return { data: true, error: null };
    },
  };
  load('rapid-api/index.ts', {
    Deno: { env: { get: () => 'synthetic' } },
    console: { log() {}, error() {} },
    require(name) {
      if (name === 'npm:stripe@18.5.0') return Stripe;
      if (name.startsWith('https://esm.sh/')) return { createClient: () => stub };
      if (name === '../_shared/serveWithSentry.ts') return { serveWithSentry: (_, fn) => { handler = fn; } };
      if (name === './goodiesStripeState.ts') return load('rapid-api/goodiesStripeState.ts');
      if (name === '../_shared/moneyRequestPaymentVerification.ts') return load('_shared/moneyRequestPaymentVerification.ts');
      throw Error('Unexpected dependency ' + name);
    },
  });
  return {
    calls,
    invoke: () => handler(new Request('http://127.0.0.1/synthetic', {
      method: 'POST', headers: { 'Stripe-Signature': 'synthetic' }, body: '{}',
    })),
  };
}

test('matching captured amount binds then settles and replay keeps the existing binding', async () => {
  const h = setup();
  assert.equal((await h.invoke()).status, 200);
  assert.equal((await h.invoke()).status, 200);
  assert.deepEqual(h.calls, ['binding','settle','settle']);
});
test('the same concurrent binding can settle without a second update', async () => {
  const h = setup({ concurrentIntent: 'pi_fixture' });
  assert.equal((await h.invoke()).status, 200);
  assert.deepEqual(h.calls,['binding','settle']);
});
test('a different concurrent binding is preserved and cannot settle', async () => {
  const h = setup({ concurrentIntent: 'pi_different' });
  assert.ok((await h.invoke()).status >= 400);
  assert.deepEqual(h.calls,['binding']);
});
for (const [name, options] of [
  ['declared amount equals expected but captured amount is short', { capturedTerms:{amount:60000,amount_received:59999} }],
  ['captured amount is excessive', { capturedTerms:{amount_received:60001} }],
  ['captured currency differs', { capturedTerms:{currency:'usd'} }],
  ['capture uses fractional minor units', { capturedTerms:{amount_received:59999.5} }],
  ['canonical retrieval has a different intent', { capturedTerms:{id:'pi_different'} }],
  ['payment already belongs to a different intent', { storedTerms:{stripe_payment_intent_id:'pi_different'} }],
  ['stored terms exceed allowed fraction precision', { storedTerms:{amount:'600.001'} }],
  ['synthetic signed-event check rejects an invalid signature', { invalidSignature:true }],
]) {
  test(name + ' without payment writes', async () => {
    const h = setup(options);
    const response = await h.invoke();
    assert.equal((await response.json()).settled, undefined);
    assert.deepEqual(h.calls, []);
  });
}
for (const currency of ['USD','HTG','DOP','CAD','PHP']) {
  test('exact two-decimal captured terms work in ' + currency, async () => {
    const h = setup({ storedTerms:{amount:'10.07',currency},capturedTerms:{currency:currency.toLowerCase(),amount_received:1007} });
    assert.equal((await h.invoke()).status, 200);
    assert.deepEqual(h.calls, ['binding','settle']);
  });
}
