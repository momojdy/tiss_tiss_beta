import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import Stripe from 'npm:stripe@18.5.0';

const stripe = new Stripe('sk_test_local_signature_verification_only');
const secret = randomBytes(32).toString('hex');
const cryptoProvider = Stripe.createSubtleCryptoProvider();
const event = {
  id: 'evt_wantiss_signature_fixture',
  type: 'customer.created',
  object: 'event',
  data: { object: {} },
  livemode: false,
};
const body = JSON.stringify(event);
const signature = (bytes: string, at = Math.floor(Date.now() / 1000), key = secret) =>
  't=' + at + ',v1=' + createHmac('sha256', key).update(at + '.' + bytes).digest('hex');
const verify = (bytes: string, header: string) =>
  stripe.webhooks.constructEventAsync(bytes, header, secret, undefined, cryptoProvider);

Deno.test('Stripe verifies the original bytes with the current signature', async () => {
  assert.deepEqual(await verify(body, signature(body)), event);
});

for (const [name, request] of Object.entries({
  'absent signature': () => verify(body, ''),
  'changed bytes': () => verify(body + ' ', signature(body)),
  'different key': () => verify(body, signature(body, undefined, randomBytes(32).toString('hex'))),
  'expired signature': () => verify(body, signature(body, Math.floor(Date.now() / 1000) - 600)),
})) {
  Deno.test('Stripe rejects the ' + name, async () => {
    await assert.rejects(request, (error: { type?: string }) =>
      error.type === 'StripeSignatureVerificationError');
  });
}
