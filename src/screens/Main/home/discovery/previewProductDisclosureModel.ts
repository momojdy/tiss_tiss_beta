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
    {id: 'home', name: 'Alex · Sample', region: 'Metro Manila · Sample City', line: '12 Example Lane, Demo Residence', contact: '09•• ••• 1024'},
    {id: 'work', name: 'Jamie · Sample', region: 'Cebu · Sample District', line: '8 Illustration Avenue, Sample Office', contact: '09•• ••• 2048'},
    {id: 'family', name: 'Morgan · Sample', region: 'Davao · Sample District', line: '3 Preview Road, Demo Building', contact: '09•• ••• 3072'},
    {id: 'other', name: 'Taylor · Sample', region: 'Iloilo · Sample District', line: '21 Fictional Street, Sample House', contact: '09•• ••• 4096'},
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
