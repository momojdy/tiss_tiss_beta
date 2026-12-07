/** Design fixtures only; estimates never modify the existing preview cart. */
export type DemoDiscount = 'none' | 'voucher' | 'multi';
export function disclosureQuote(price: number, original: number | undefined, quantity: number, choice: DemoDiscount) {
  const unit = Math.max(0, Math.round(price * 100));
  const count = Math.min(99, Math.max(1, Math.floor(quantity)));
  const subtotal = unit * count;
  const before = Math.max(unit, Math.round((original ?? price) * 100)) * count;
  const voucher = Math.min(5000, subtotal);
  const multi = count >= 2 ? Math.round(subtotal * 0.05) : 0;
  const applied = choice === 'voucher' ? voucher : choice === 'multi' ? multi : 0;
  return {before, subtotal, markdown: before - subtotal, voucher, multi, applied, estimate: subtotal - applied, saving: before - subtotal + applied, count};
}
export type DemoAddress = {id: string; name: string; region: string; line: string; contact: string};
export type DemoDelivery = {addresses: DemoAddress[]; selectedId: string | null};
export const DEMO_DELIVERY: DemoDelivery = {
  selectedId: 'home',
  addresses: [
    {id: 'home', name: 'Alex', region: 'Metro Manila', line: '12 Example Lane', contact: '09•• ••• 1024'},
    {id: 'work', name: 'Jamie', region: 'Cebu', line: '8 Illustration Avenue', contact: '09•• ••• 2048'},
    {id: 'family', name: 'Morgan', region: 'Davao', line: '3 Example Road', contact: '09•• ••• 3072'},
    {id: 'other', name: 'Taylor', region: 'Iloilo', line: '21 Example Street', contact: '09•• ••• 4096'},
  ],
};
export const chosenDemoAddress = (state: DemoDelivery) => state.addresses.find(row => row.id === state.selectedId) ?? null;
// Fixed, illustrative January 15 dispatch-date baseline; no live ETA or carrier quote.
export const DEMO_SHIPPING_ORIGIN = 'Metro Manila';
export function demoShipping(address: DemoAddress | null) {
  if (!address) return {fee: 0, days: 'Choose an address', dateRange: null};
  if (/Manila/i.test(address.region)) return {fee: 0, days: '2–5 days', dateRange: 'Jan 17 – Jan 20'};
  if (/Cebu/i.test(address.region)) return {fee: 65, days: '4–6 days', dateRange: 'Jan 19 – Jan 21'};
  return {fee: 85, days: '5–8 days', dateRange: 'Jan 20 – Jan 23'};
}
export function removeDemoAddress(state: DemoDelivery, id: string): DemoDelivery {
  const addresses = state.addresses.filter(row => row.id !== id);
  return {addresses, selectedId: state.selectedId === id ? addresses[0]?.id ?? null : state.selectedId};
}
export function saveDemoAddress(state: DemoDelivery, row: DemoAddress): DemoDelivery {
  const cleaned = {...row, name: row.name.trim(), region: row.region.trim(), line: row.line.trim(), contact: row.contact.trim()};
  if (!cleaned.name || !cleaned.region || !cleaned.line) return state;
  const exists = state.addresses.some(address => address.id === cleaned.id);
  return {addresses: exists ? state.addresses.map(address => address.id === cleaned.id ? cleaned : address) : [...state.addresses, cleaned],
    selectedId: exists ? state.selectedId ?? cleaned.id : cleaned.id};
}


// Design-only shop feedback, separate from the current item's customer ratings.
export const SHOP_FEEDBACK_TAGS = ['Repeat buyers', 'Great quality', 'Fast delivery'] as const;
export type ShopFeedbackTag = typeof SHOP_FEEDBACK_TAGS[number];
export const SHOP_FEEDBACK: readonly {id: string; name: string; rating: number; body: string; tags: readonly ShopFeedbackTag[]}[] = [
  {id: 'shop-1', name: 'l**8', rating: 5, body: 'I have ordered here before. Everything was well packed and arrived quickly.', tags: ['Repeat buyers', 'Fast delivery']},
  {id: 'shop-2', name: 'm**2', rating: 5, body: 'Very good quality. I would order from this shop again.', tags: ['Great quality']},
  {id: 'shop-3', name: 'c**6', rating: 5, body: 'Another good purchase. Happy with the quality.', tags: ['Repeat buyers', 'Great quality']},
  {id: 'shop-4', name: 'r**4', rating: 4, body: 'My order was dispatched promptly and arrived in good condition.', tags: ['Fast delivery']},
];
export function shopFeedbackForTag(tag: ShopFeedbackTag | null) {
  return tag ? SHOP_FEEDBACK.filter(row => row.tags.includes(tag)) : SHOP_FEEDBACK;
}
export const INITIAL_BUYER_QUESTION = {question: 'Does it look like the pictures?', answer: 'It looks like the product photos.'};
