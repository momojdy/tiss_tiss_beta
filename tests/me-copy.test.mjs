import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { translateMe } from '../src/components/me/meCopy.ts';
import { translateMain } from '../src/lib/mainLanguageCopy.ts';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const labels = ["Wallet","Address","Basic","Total Savings","Member Center","Exclusive Benefits & Rewards","Redeem Card","Get Your Rewards","Tap to claim today's deals, limited time!","Ends in","Claim Now","Express","Favorites","Followed Shops","Footprints","My Orders","View All","To Pay","To Ship","To Receive","To Review","Refund / Support","Wantiss Farm","Earn Points","Check-in Rewards","Play & Win","Subscriptions","Coupon Center","Extra Coupon","For Digital Products"];

test('Me page uses account language for cards, feed, identity and order actions', () => {
  for (const locale of ['fr', 'ht', 'es', 'zh-Hans', 'en']) {
    for (const label of labels) {
      const translated = translateMe(label, locale);
      assert.ok(translated.trim());
      if (locale === 'en') assert.equal(translated, label);
      else assert.notEqual(translated, label, locale + ' ' + label);
    }
    for (const label of ['Settings','Member','My Wantiss ID','For You','My Reviews','My Favorites']) {
      if (locale !== 'en') assert.notEqual(translateMain(label, locale), label);
    }
  }
  assert.equal(translateMe('Footprints','ht'), 'Sa m te gade');
  assert.equal(translateMe('Highshop','fr'), 'Highshop');
});

test('Me cards subscribe to changes and leave profile and countdown values intact', () => {
  for (const card of ['SavingsCard','PromoBanner','QuickLinksRow','OrdersCard','ServicesRow','CouponCenter']) {
    const source = read('src/components/me/Me' + card + '.tsx');
    assert.match(source, /useMeCopy\(\)/);
    assert.doesNotMatch(source, /<Text\b[^>]*>\s*[A-Za-z]|\{(?:item|i)\.label\}<\/Text>/);
  }
  const page = read('src/screens/Main/mainMeScreen.tsx');
  assert.match(page, /\{t\(feedTitle\(activeTab\)\)\}/);
  assert.equal(page.split('{fullName}').length - 1, 2);
  assert.match(read('src/components/me/MePromoBanner.tsx'), /\{format\(remaining\)\}/);
});
