import {isPreviewMapPoint, type PreviewMapPoint} from './previewAddressMapModel';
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
export type AddressFeature = 'general' | 'goodies' | 'woulib';
export type AddressPurpose = 'home' | 'work' | 'other';
export type DemoAddress = {
  id: string; name: string; region: string; line: string; contact: string;
  purpose?: AddressPurpose; features?: readonly AddressFeature[]; source?: 'saved' | 'history';
  /** Local canvas position only; must never be treated as latitude/longitude. */
  mapPin?: PreviewMapPoint;
};
export type DemoDelivery = {
  addresses: DemoAddress[]; selectedId: string | null; defaultId?: string | null;
  method?: 'delivery' | 'pickup'; pickupPointId?: string | null;
};
// Match the established Me > Addresses Goodies badge and Woulib's brand yellow.
export const ADDRESS_FEATURE_TAGS = {
  general: {label: 'General', background: '#FCE4F1', ink: '#831060'},
  goodies: {label: 'Goodies', background: '#FD802E', ink: '#FFFFFF'},
  woulib: {label: 'Woulib', background: '#FEC509', ink: '#111111'},
} as const;
export function isDeliveryAddress(row: DemoAddress): boolean {
  if (row.source === 'history') return false;
  const features = row.features ?? ['general'];
  return features.includes('general') ||
    ((features.includes('goodies') || features.includes('woulib')) && (row.purpose === 'home' || row.purpose === 'work'));
}
export function visibleDemoAddresses(state: DemoDelivery) {
  const unique = new Map<string, DemoAddress>();
  for (const row of state.addresses) if (isDeliveryAddress(row) && !unique.has(row.id)) unique.set(row.id, row);
  const rows = Array.from(unique.values());
  const preferred = state.defaultId ?? null;
  return [...rows.filter(row => row.id === preferred), ...rows.filter(row => row.id !== preferred)];
}
export function setDemoDefault(state: DemoDelivery, id: string): DemoDelivery {
  return visibleDemoAddresses(state).some(row => row.id === id) ? {...state, defaultId: id} : state;
}
export function selectDemoAddress(state: DemoDelivery, id: string): DemoDelivery {
  return visibleDemoAddresses(state).some(row => row.id === id)
    ? {...state, selectedId: id, method: 'delivery', pickupPointId: null} : state;
}
export const DEMO_DELIVERY: DemoDelivery = {
  selectedId: 'home', defaultId: 'home', method: 'delivery', pickupPointId: null,
  addresses: [
    {id: 'home', name: 'Alex', region: 'Metro Manila', line: '12 Example Lane', contact: '09•• ••• 1024', purpose: 'home', features: ['general', 'goodies', 'woulib'], source: 'saved'},
    {id: 'work', name: 'Jamie', region: 'Cebu', line: '8 Illustration Avenue', contact: '09•• ••• 2048', purpose: 'work', features: ['woulib'], source: 'saved'},
    {id: 'family', name: 'Morgan', region: 'Davao', line: '3 Example Road', contact: '09•• ••• 3072', purpose: 'other', features: ['general', 'goodies'], source: 'saved'},
    {id: 'other', name: 'Taylor', region: 'Iloilo', line: '21 Example Street', contact: '09•• ••• 4096', features: ['general'], source: 'saved'},
    {id:'ride-history', name:'Alex', region:'Metro Manila', line:'Airport trip', contact:'', features:['woulib'], source:'history'},
    {id:'food-history', name:'Alex', region:'Metro Manila', line:'Temporary food delivery', contact:'', features:['goodies'], source:'history'},
    {id:'unmarked-cross-feature', name:'Alex', region:'Cebu', line:'One-time destination', contact:'', features:['goodies'], source:'saved'},
  ],
};
export const chosenDemoAddress = (state: DemoDelivery) => visibleDemoAddresses(state).find(row => row.id === state.selectedId) ?? null;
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
  const next = visibleDemoAddresses({...state, addresses})[0]?.id ?? null;
  return {...state, addresses, selectedId: state.selectedId === id ? next : state.selectedId,
    defaultId: state.defaultId === id ? next : state.defaultId};
}
export function saveDemoAddress(state: DemoDelivery, row: DemoAddress): DemoDelivery {
  const cleaned = {...row, name: row.name.trim(), region: row.region.trim(), line: row.line.trim(), contact: row.contact.trim(), mapPin: isPreviewMapPoint(row.mapPin) ? {x:row.mapPin.x,y:row.mapPin.y} : undefined};
  if (!cleaned.name || !cleaned.region || !cleaned.line) return state;
  const exists = state.addresses.some(address => address.id === cleaned.id);
  // Saving through General explicitly creates a reusable address; never import trip history.
  if (exists && !isDeliveryAddress(state.addresses.find(address => address.id === cleaned.id)!)) return state;
  const saved: DemoAddress = {...cleaned, source: 'saved', features: exists ? (state.addresses.find(address => address.id === cleaned.id)?.features ?? ['general']) : ['general']};
  const addresses = exists ? state.addresses.map(address => address.id === saved.id ? saved : address) : [...state.addresses, saved];
  const next = {...state, addresses};
  const visible = visibleDemoAddresses(next);
  const selection = exists ? state.selectedId ?? saved.id : saved.id;
  return {...next, defaultId: visible.some(address => address.id === state.defaultId) ? state.defaultId : visible[0]?.id ?? null,
    selectedId: visible.some(address => address.id === selection) ? selection : visible[0]?.id ?? null};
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


// Explicit design fixture: only the named listing AND seller can offer collection.
// No preview ID, fee or point can authorize fulfillment or enter a real order.
export type DemoPickupPoint = {id: string; sellerId: string; productId: string; name: string; line: string; region: string; hours: string; fee: number; ready: string};
type PickupProduct = {id: string; sellerId: string};
const PICKUP_LISTINGS = [
  {productId:'preview-001', sellerId:'preview-seller-1'},
  {productId:'preview-002', sellerId:'preview-seller-2'},
  {productId:'preview-003', sellerId:'preview-seller-3'},
  {productId:'preview-010', sellerId:'preview-seller-2'},
  {productId:'preview-011', sellerId:'preview-seller-3'},
] as const;
export function demoPickupPoints(product: PickupProduct): DemoPickupPoint[] {
  if (!PICKUP_LISTINGS.some(row => row.productId === product.id && row.sellerId === product.sellerId)) return [];
  return [
    {id: product.id + ':' + product.sellerId + ':counter', sellerId: product.sellerId, productId: product.id, name:'Shop collection counter', line:'Example Retail Center, Ground floor', region:'Metro Manila', hours:'Mon–Sat · 10:00–18:00', fee:0, ready:'Usually ready in 1–2 days'},
    {id: product.id + ':' + product.sellerId + ':desk', sellerId: product.sellerId, productId: product.id, name:'Collection desk', line:'Example Trade Center, Unit 2', region:'Quezon City', hours:'Mon–Fri · 09:00–17:00', fee:0, ready:'Usually ready in 2–3 days'},
  ];
}
export function chosenDemoPickup(state: DemoDelivery, product: PickupProduct) {
  if (state.method !== 'pickup') return null;
  return demoPickupPoints(product).find(point => point.id === state.pickupPointId) ?? null;
}
export function selectDemoPickup(state: DemoDelivery, product: PickupProduct, id: string): DemoDelivery {
  return demoPickupPoints(product).some(point => point.id === id) ? {...state, method:'pickup', pickupPointId:id} : state;
}

export function chooseDemoDelivery(state: DemoDelivery): DemoDelivery {
  return {...state, method: 'delivery', pickupPointId: null};
}
export function canConfirmDemoDelivery(state: DemoDelivery, product: PickupProduct): boolean {
  return state.method === 'pickup' ? !!chosenDemoPickup(state, product) : !!chosenDemoAddress(state);
}

/** Shared address book, listing-specific collection choice. Never carry a point to another merchant. */
export function deliveryForDemoProduct(book: DemoDelivery, product: PickupProduct, pointId: string | null | undefined): DemoDelivery {
  const delivery = chooseDemoDelivery(book);
  return pointId ? selectDemoPickup(delivery, product, pointId) : delivery;
}
