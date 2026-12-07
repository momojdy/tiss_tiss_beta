import type {ImageSourcePropType} from 'react-native';
import type {PreviewProduct, PreviewSort} from './previewTypes';

/** Deliberately local fixtures. Never send these identities to commerce or discovery APIs. */
const photos = {
  headphones: [require('../../../../assets/home-preview/headphones.jpg'), require('../../../../assets/home-preview/headphones-detail.jpg')],
  speaker: [require('../../../../assets/home-preview/speaker.jpg'), require('../../../../assets/home-preview/speaker-detail.jpg')],
  camera: [require('../../../../assets/home-preview/camera.jpg'), require('../../../../assets/home-preview/camera-detail.jpg')],
  watch: [require('../../../../assets/home-preview/watch.jpg'), require('../../../../assets/home-preview/watch-detail.jpg')],
  keyboard: [require('../../../../assets/home-preview/keyboard.jpg'), require('../../../../assets/home-preview/keyboard-detail.jpg')],
  mouse: [require('../../../../assets/home-preview/mouse.jpg'), require('../../../../assets/home-preview/mouse-detail.jpg')],
  sneakers: [require('../../../../assets/home-preview/sneakers.jpg'), require('../../../../assets/home-preview/sneakers-detail.jpg')],
  backpack: [require('../../../../assets/home-preview/backpack.jpg'), require('../../../../assets/home-preview/backpack-detail.jpg')],
  sunglasses: [require('../../../../assets/home-preview/sunglasses.jpg'), require('../../../../assets/home-preview/sunglasses-detail.jpg')],
  shirt: [require('../../../../assets/home-preview/shirt.jpg'), require('../../../../assets/home-preview/shirt-detail.jpg')],
  hat: [require('../../../../assets/home-preview/hat.jpg'), require('../../../../assets/home-preview/hat-detail.jpg')],
  handbag: [require('../../../../assets/home-preview/handbag.jpg'), require('../../../../assets/home-preview/handbag-detail.jpg')],
  chair: [require('../../../../assets/home-preview/chair.jpg'), require('../../../../assets/home-preview/chair-detail.jpg')],
  lamp: [require('../../../../assets/home-preview/lamp.jpg'), require('../../../../assets/home-preview/lamp-detail.jpg')],
  plant: [require('../../../../assets/home-preview/plant.jpg'), require('../../../../assets/home-preview/plant-detail.jpg')],
  pillow: [require('../../../../assets/home-preview/pillow.jpg'), require('../../../../assets/home-preview/pillow-detail.jpg')],
  sofa: [require('../../../../assets/home-preview/sofa.jpg'), require('../../../../assets/home-preview/sofa-detail.jpg')],
  livingRoom: [require('../../../../assets/home-preview/living-room.jpg'), require('../../../../assets/home-preview/living-room-detail.jpg')],
  candle: [require('../../../../assets/home-preview/candle.jpg'), require('../../../../assets/home-preview/candle-detail.jpg')],
  perfume: [require('../../../../assets/home-preview/perfume.jpg'), require('../../../../assets/home-preview/perfume-detail.jpg')],
  cosmetics: [require('../../../../assets/home-preview/cosmetics.jpg'), require('../../../../assets/home-preview/cosmetics-detail.jpg')],
  skincare: [require('../../../../assets/home-preview/skincare.jpg'), require('../../../../assets/home-preview/skincare-detail.jpg')],
  lotion: [require('../../../../assets/home-preview/lotion.jpg'), require('../../../../assets/home-preview/lotion-detail.jpg')],
  serum: [require('../../../../assets/home-preview/serum.jpg'), require('../../../../assets/home-preview/serum-detail.jpg')],
  coffee: [require('../../../../assets/home-preview/coffee.jpg'), require('../../../../assets/home-preview/coffee-detail.jpg')],
  mug: [require('../../../../assets/home-preview/mug.jpg'), require('../../../../assets/home-preview/mug-detail.jpg')],
  tea: [require('../../../../assets/home-preview/tea.jpg'), require('../../../../assets/home-preview/tea-detail.jpg')],
  knife: [require('../../../../assets/home-preview/knife.jpg'), require('../../../../assets/home-preview/knife-detail.jpg')],
  bottle: [require('../../../../assets/home-preview/bottle.jpg'), require('../../../../assets/home-preview/bottle-detail.jpg')],
  bowls: [require('../../../../assets/home-preview/bowls.jpg'), require('../../../../assets/home-preview/bowls-detail.jpg')],
  bicycle: [require('../../../../assets/home-preview/bicycle.jpg'), require('../../../../assets/home-preview/bicycle-detail.jpg')],
  tent: [require('../../../../assets/home-preview/tent.jpg'), require('../../../../assets/home-preview/tent-detail.jpg')],
  yoga: [require('../../../../assets/home-preview/yoga.jpg'), require('../../../../assets/home-preview/yoga-detail.jpg')],
  hiking: [require('../../../../assets/home-preview/hiking.jpg'), require('../../../../assets/home-preview/hiking-detail.jpg')],
  weights: [require('../../../../assets/home-preview/weights.jpg'), require('../../../../assets/home-preview/weights-detail.jpg')],
  travel: [require('../../../../assets/home-preview/travel.jpg'), require('../../../../assets/home-preview/travel-detail.jpg')],
  book: [require('../../../../assets/home-preview/book.jpg'), require('../../../../assets/home-preview/book-detail.jpg')],
  notebook: [require('../../../../assets/home-preview/notebook.jpg'), require('../../../../assets/home-preview/notebook-detail.jpg')],
  writing: [require('../../../../assets/home-preview/writing.jpg'), require('../../../../assets/home-preview/writing-detail.jpg')],
  desk: [require('../../../../assets/home-preview/desk.jpg'), require('../../../../assets/home-preview/desk-detail.jpg')],
  art: [require('../../../../assets/home-preview/art.jpg'), require('../../../../assets/home-preview/art-detail.jpg')],
  pencils: [require('../../../../assets/home-preview/pencils.jpg'), require('../../../../assets/home-preview/pencils-detail.jpg')],
  croissant: [require('../../../../assets/home-preview/croissant.jpg'), require('../../../../assets/home-preview/croissant-detail.jpg')],
  bread: [require('../../../../assets/home-preview/bread.jpg'), require('../../../../assets/home-preview/bread-detail.jpg')],
  fruit: [require('../../../../assets/home-preview/fruit.jpg'), require('../../../../assets/home-preview/fruit-detail.jpg')],
  chocolate: [require('../../../../assets/home-preview/chocolate.jpg'), require('../../../../assets/home-preview/chocolate-detail.jpg')],
  beans: [require('../../../../assets/home-preview/beans.jpg'), require('../../../../assets/home-preview/beans-detail.jpg')],
  watermelon: [require('../../../../assets/home-preview/watermelon.jpg'), require('../../../../assets/home-preview/watermelon-detail.jpg')],
} satisfies Record<string, readonly ImageSourcePropType[]>;

type PhotoKey = keyof typeof photos;
type Seed = readonly [photo: PhotoKey, title: string, price: number, subtitle: string, description: string, material: string, size: string, choices: readonly string[]];
type Group = {category: string; seller: string; color: string; option: string; context: PhotoKey; items: readonly Seed[]};

const groups: readonly Group[] = [
  {category: 'Home & Living', seller: 'Sora Home Studio', color: '#EEE5DC', option: 'Finish', context: 'livingRoom', items: [
    ['chair', 'Soft-form dining chair', 2490, 'A softer seat at the table', 'A rounded upholstered seat with warm timber legs, made for slow breakfasts and long conversations. The clean silhouette sits comfortably in compact dining corners.', 'Woven upholstery · timber', '48 × 52 × 82 cm', ['Oat', 'Pebble', 'Warm grey']],
    ['lamp', 'The everyday task lamp', 790, 'A little light for your corner', 'A simple angled shade brings focused light to a reading nook or work surface. Pair it with a warm bulb and keep the rest of your desk uncluttered.', 'Powder-coated metal', '38 cm high', ['Charcoal', 'Cream', 'Sage']],
    ['plant', 'Little green desk companion', 349, 'An easy refresh for small spaces', 'A sculptural little plant in a smooth pastel pot. Place it by a bright window or use it as the finishing touch on an open shelf.', 'Live plant · ceramic pot', '12 cm pot', ['Mint pot', 'Sand pot', 'White pot']],
    ['pillow', 'Cloud-soft cushion insert', 399, 'Make room for a softer landing', 'A plump cushion insert that brings shape back to your favorite cover. Layer two on the sofa or add one to a reading chair for a relaxed finish.', 'Cotton shell · fiber filling', '45 × 45 cm', ['Standard', 'Extra full']],
    ['sofa', 'Sunday two-seat sofa', 12990, 'Your new favorite place to pause', 'Generous cushions and a quiet neutral palette make this sofa an easy centerpiece. Its compact two-seat shape leaves room for a side table and your favorite lamp.', 'Textured fabric · timber frame', '168 × 82 × 78 cm', ['Biscuit', 'Cloud', 'Moss']],
    ['livingRoom', 'Round oak coffee table', 3290, 'A natural center for the room', 'Warm wood and rounded edges keep the living room feeling open. The generous top has room for a book, a tray and the everyday objects you reach for.', 'Oak veneer · engineered wood', '80 cm diameter', ['Natural oak', 'Walnut']],
  ]},
  {category: 'Tech', seller: 'Circuit & Co.', color: '#F3E7B7', option: 'Color', context: 'desk', items: [
    ['headphones', 'Studio wireless headphones', 1490, 'Your soundtrack, all day', 'Soft ear cushions and a foldable shape make these headphones a desk-to-weekend companion. A simple control layout keeps your music close at hand.', 'ABS · padded ear cups', 'Over-ear', ['Midnight', 'Sand', 'Plum']],
    ['speaker', 'Room-filling bookshelf speaker', 2490, 'A small speaker with presence', 'A compact speaker for a favorite shelf, desk or listening corner. The understated face and warm finish fit into the room without taking it over.', 'Wood cabinet · fabric grille', '24 × 16 × 18 cm', ['Graphite', 'Walnut']],
    ['camera', 'Compact everyday camera', 6990, 'Keep the little moments', 'A compact camera-shaped companion for everyday photography. A shoulder strap and simple control layout complete the ready-to-go set.', 'Composite body · glass lens', 'Camera + strap', ['Black', 'Silver']],
    ['watch', 'Round-face everyday smartwatch', 1890, 'A clean look for your wrist', 'A round display and soft interchangeable strap keep the look simple. Choose a light or dark finish to pair with your everyday wardrobe.', 'Silicone strap · alloy case', '40 mm face', ['Cloud', 'Graphite', 'Rose']],
    ['keyboard', 'Slim wireless desk keyboard', 1290, 'A calmer workspace starts here', 'A low-profile keyboard with a compact footprint for focused work. The clean layout leaves more room for your notebook, coffee and creative tools.', 'ABS keycaps · aluminum base', 'Compact layout', ['White', 'Charcoal']],
    ['mouse', 'Pebble wireless mouse', 690, 'Comfort in the details', 'A rounded wireless mouse for a lighter everyday desk setup. Its low profile slips easily into a sleeve alongside your laptop.', 'Matte polymer shell', '11 × 6 × 3 cm', ['Oat', 'Graphite', 'Lavender']],
  ]},
  {category: 'Style', seller: 'Everyday Edit', color: '#F2E4E1', option: 'Size', context: 'backpack', items: [
    ['sneakers', 'Everyday running sneakers', 1890, 'A bright step into the weekend', 'A sporty everyday silhouette with a cushioned sole and lightweight upper. Wear them with relaxed trousers or your favorite weekend basics.', 'Mesh upper · rubber sole', 'EU 36–43', ['36', '37', '38', '39', '40', '41', '42', '43']],
    ['backpack', 'Clean-lines commuter backpack', 990, 'Carry less, fit more', 'A simple everyday backpack with a roomy main compartment and an easy-access front pocket. Its quiet shape works for commutes, classes and short trips.', 'Woven polyester', '18 L', ['Standard', 'Large']],
    ['sunglasses', 'Weekend round sunglasses', 590, 'An easy finishing touch', 'Slim metal arms and softly rounded lenses bring a light touch to everyday outfits. Includes a soft pouch for keeping them close on the go.', 'Metal frame · tinted lenses', 'One size', ['One size']],
    ['shirt', 'The classic cotton tee', 349, 'The piece you reach for again', 'A straightforward crew-neck tee with an easy fit and a soft feel. Wear it on its own or layer it under an open overshirt.', 'Cotton jersey', 'Relaxed fit', ['XS', 'S', 'M', 'L', 'XL']],
    ['hat', 'Washed cotton weekend cap', 299, 'Made for unplanned afternoons', 'A gently washed cap with an adjustable back strap and curved brim. The worn-in finish pairs easily with whatever the day brings.', 'Cotton twill', 'Adjustable', ['Adjustable']],
    ['handbag', 'Quilted day-to-evening bag', 1590, 'A little texture, a lot of character', 'A compact quilted shoulder bag with a chain-style strap. The small profile keeps everyday essentials close without adding bulk.', 'Quilted finish', '22 × 15 × 8 cm', ['Small', 'Medium']],
  ]},
  {category: 'Self-care', seller: 'Quiet Ritual', color: '#ECE4F0', option: 'Edition', context: 'candle', items: [
    ['candle', 'Evening glow scented candle', 490, 'A softer end to your day', 'A warm candle for a bedside table or a quiet corner. Choose a gentle fragrance and take a few minutes to slow down.', 'Wax blend · glass jar', '180 g', ['Amber', 'Fresh linen', 'Cedar']],
    ['perfume', 'Signature floral fragrance', 1290, 'Your finishing note', 'A fragrance selection with a floral character and a polished glass bottle. Choose a compact size for your bag or a full-size bottle for the dresser.', 'Fragrance · glass bottle', '30 or 50 ml', ['30 ml', '50 ml']],
    ['cosmetics', 'The daily care edit', 890, 'A thoughtful little routine', 'A coordinated set for an easy morning and evening ritual. Keep the essentials together in one place and choose the format that suits your shelf.', 'Assorted care products', 'Three-piece set', ['Daily', 'Travel']],
    ['skincare', 'Golden botanical face oil', 590, 'A small moment of care', 'An amber dropper bottle for a measured everyday routine.', 'Botanical oil blend', '30 ml', ['Original', 'Unscented']],
    ['lotion', 'Daily hand-care duo', 450, 'Keep a little care nearby', 'Two compact tubes sized for a bedside table and an everyday bag. A simple care duo makes a thoughtful small gift.', 'Hand cream', '2 × 50 ml', ['Citrus', 'Soft floral', 'Unscented']],
    ['serum', 'Lightweight daily face cream', 620, 'A fresh addition to the shelf', 'A compact daily-care tube with a clean, minimal format. Select your preferred size and keep the rest of the routine simple.', 'Face cream', '50 ml', ['50 ml', '100 ml']],
  ]},
  {category: 'Kitchen', seller: 'Table & Co.', color: '#E9EEE5', option: 'Set', context: 'coffee', items: [
    ['coffee', 'Slow-morning pour-over set', 1190, 'Make the first cup a ritual', 'A glass brewer and simple accessories for your morning coffee corner. The open design lets you take your time with each cup.', 'Borosilicate glass · metal', '600 ml brewer', ['Starter', 'Complete']],
    ['mug', 'The everyday ceramic mug', 249, 'Your daily cup, beautifully simple', 'A smooth ceramic mug with a comfortable handle and quiet white finish. Keep one at the desk and another ready for a guest.', 'Glazed ceramic', '350 ml', ['Single', 'Pair', 'Set of 4']],
    ['tea', 'Tea-time cup and saucer', 390, 'A little pause in the afternoon', 'An easy cup-and-saucer pairing for tea, coffee and something sweet. A simple silhouette makes it feel at home on any table.', 'Glazed stoneware', '250 ml cup', ['Single', 'Pair']],
    ['knife', 'Wood-handle kitchen knife set', 1490, 'Everyday prep, neatly covered', 'A coordinated set of kitchen knives with warm handles and a storage sleeve. Choose a starter set or the full preparation collection.', 'Stainless steel · wood', 'Starter or six-piece set', ['Starter trio', 'Six-piece set']],
    ['bottle', 'Everyday insulated bottle', 490, 'Bring your own little refresh', 'A reusable bottle with a clean shape and easy-carry lid. Keep it on your desk, in your bag or alongside your weekend essentials.', 'Stainless steel', '500 ml', ['500 ml', '750 ml']],
    ['bowls', 'Everyday salad bowl', 590, 'Room for something colorful', 'A generous serving bowl for salads, grains and shared sides. Its broad shape makes everyday meals easy to bring to the table.', 'Glazed ceramic', '24 cm diameter', ['Single bowl', 'Pair']],
  ]},
  {category: 'Outdoors', seller: 'Daytrip Supply', color: '#E5EBE6', option: 'Size', context: 'hiking', items: [
    ['bicycle', 'City ride bicycle', 8990, 'Take the scenic way home', 'A pared-back city bicycle silhouette for everyday rides. Choose a frame size.', 'Steel frame · rubber tires', '700c wheels', ['Small', 'Medium', 'Large']],
    ['tent', 'Weekend camp shelter', 2490, 'A small home under the sky', 'A compact camping shelter for a slow weekend outdoors. The set includes a ground sheet and carry bag for tidy packing.', 'Coated polyester', 'Two or three people', ['2-person', '3-person']],
    ['yoga', 'Everyday stretch mat', 690, 'A little space just for you', 'A simple mat for stretching, movement and quiet floor exercises. Roll it up with the included carry strap when the day moves on.', 'TPE foam', '183 × 61 cm', ['4 mm', '6 mm']],
    ['hiking', 'Trail-ready daypack', 1290, 'Pack for a longer way round', 'A roomy daypack for a water bottle, extra layer and the small things that make a walk better. An adjustable fit keeps the load close.', 'Woven nylon', '24 L', ['24 L', '32 L']],
    ['weights', 'Everyday dumbbell pair', 890, 'Build your own movement corner', 'A compact pair of dumbbells for a simple home movement setup. Choose the weight that suits your routine and available space.', 'Metal · textured grip', 'Pair', ['2 kg', '4 kg', '6 kg']],
    ['travel', 'Road-trip camping bundle', 3490, 'A weekend worth packing for', 'A weekend bundle inspired by open roads and unhurried stops. Select a compact set for two or a larger shared set.', 'Mixed camping accessories', 'Two-person or family bundle', ['Duo', 'Family']],
  ]},
  {category: 'Stationery', seller: 'Paper Practice', color: '#F2EADD', option: 'Format', context: 'desk', items: [
    ['book', 'A little poetry for your shelf', 390, 'Make a little room for reading', 'A paperback poetry selection for a quiet morning or the journey home. The compact format fits easily into an everyday bag.', 'Printed paperback', 'Pocket paperback', ['Paperback']],
    ['notebook', 'The open-page notebook', 249, 'For the ideas worth keeping', 'A clean notebook with space for plans, lists and small sketches. Choose the page style that suits the way you think.', 'Paper · card cover', 'A5 · 160 pages', ['Lined', 'Dotted', 'Blank']],
    ['writing', 'Classic fountain pen', 590, 'Give everyday notes a little care', 'A classic pen with a smooth barrel and refillable format. Pair it with a favorite notebook and make your next page count.', 'Metal nib · resin barrel', 'Standard cartridge', ['Fine', 'Medium']],
    ['desk', 'Light oak writing desk', 3990, 'Clear a little space to create', 'A warm wooden work surface with a simple, open profile. Style it with only what you need for a calmer start to the day.', 'Oak veneer · timber', '100 × 50 × 74 cm', ['100 cm', '120 cm']],
    ['art', 'Color-play painting set', 490, 'Make something just because', 'A starter assortment of paints and brushes for relaxed creative afternoons. Choose a compact palette or a wider color selection.', 'Water-based paints · brushes', 'Palette and brush set', ['12 colors', '24 colors']],
    ['pencils', 'Everyday colored pencils', 190, 'A little color goes a long way', 'A coordinated pencil set for sketches, notes and small creative projects. The slim format is easy to keep in a desk drawer or bag.', 'Wood · colored core', '12 or 24 pencils', ['12 colors', '24 colors']],
  ]},
  {category: 'Pantry', seller: 'Morning Market', color: '#F1E3CF', option: 'Pack', context: 'coffee', items: [
    ['croissant', 'Golden morning croissants', 240, 'The best reason to pause', 'Flaky croissants from a neighborhood bakery selection. Pick a small breakfast pack or a box to share at the table.', 'Wheat · butter · dairy', 'Breakfast box', ['Box of 2', 'Box of 4', 'Box of 6']],
    ['bread', 'Rustic seeded bread loaf', 190, 'A good loaf for every day', 'A hearty loaf with a textured crust and seeded finish. Enjoy it toasted, alongside a meal or as the start of an easy sandwich.', 'Wheat · mixed seeds', '600 g loaf', ['Whole', 'Sliced']],
    ['fruit', 'The colorful fruit basket', 490, 'Something fresh for the table', 'A seasonal fruit selection with a bright mix of colors and textures. Choose a compact basket or a larger one to share.', 'Seasonal mixed fruit', '2 kg basket', ['Small basket', 'Family basket']],
    ['chocolate', 'Dark chocolate sharing pieces', 290, 'A small treat, thoughtfully chosen', 'A selection of dark chocolate pieces for baking, gifting or keeping close to your afternoon coffee. Choose a simple pouch or a gift box.', 'Cocoa · sugar', '150 g', ['Pouch', 'Gift box']],
    ['beans', 'Everyday medium-roast coffee', 390, 'Your morning starts here', 'A medium-roast coffee selection with a warm, balanced character. Choose whole beans or a grind for your preferred brewing method.', 'Roasted coffee beans', '250 g', ['Whole beans', 'Filter grind', 'Espresso grind']],
    ['watermelon', 'Fresh weekend watermelon', 160, 'A bright addition to the fridge', 'A fresh-fruit pick for sunny afternoons and shared tables. Choose a whole fruit or a prepared pack for your next gathering.', 'Fresh watermelon', 'Seasonal size', ['Whole fruit', 'Prepared pack']],
  ]},
];

export const PREVIEW_CATEGORIES: string[] = groups.map(group => group.category);

// Interleave categories so the first screen feels like a broad, considered selection.
export const PREVIEW_PRODUCTS: readonly PreviewProduct[] = Array.from({length: 6}, (_, itemIndex) =>
  groups.map((group, groupIndex): PreviewProduct => {
    const [photo, title, price, subtitle, description, material, size, choices] = group.items[itemIndex];
    const index = itemIndex * groups.length + groupIndex;
    const id = `preview-${String(index + 1).padStart(3, '0')}`;
    const media = [...photos[photo]];
    if (index % 3 === 0 && photo !== group.context) media.push(photos[group.context][0]);
    const isLocal = group.category === 'Pantry' || (groupIndex === 0 && itemIndex % 2 === 0) || (groupIndex === 6 && itemIndex % 2 === 1);
    return {
      id, title, category: group.category, subtitle, description, price,
      originalPrice: index % 3 === 0 ? Math.round(price * 1.18 / 10) * 10 : undefined,
      currency: 'PHP', images: media, imageRatio: [0.88, 1.12, 0.94, 1.22, 0.82, 1.04][index % 6], color: group.color,
      sellerId: `preview-seller-${groupIndex + 1}`, sellerName: group.seller,
      sourceLabel: group.category === 'Pantry' ? 'Goodies' : `${group.category} · selected finds`,
      rating: [4.8, 4.9, 4.7, 4.6, 4.9, 4.8][index % 6], reviewCount: 37 + ((index * 73) % 540),
      soldLabel: `${80 + ((index * 127) % 1800)} sample picks`,
      delivery: isLocal ? 'Local delivery · 1–2 days' : 'Delivery · 3–5 days',
      tags: [isLocal ? 'From a local collection' : 'Thoughtful everyday finds', index % 3 === 0 ? 'Special price' : 'Made for your everyday', group.category],
      specs: [{label: 'Collection', value: group.category}, {label: 'Material / contents', value: material}, {label: 'Size / format', value: size}, {label: 'Seller', value: group.seller}],
      options: [{id: 'choice', label: group.option, values: choices}, ...(group.category === 'Style' && choices.length > 1 ? [{id: 'color', label: 'Color', values: ['Original', 'Neutral', 'Dark']}] : [])],
      live: index % 6 === 0 ? {id: `preview-live-${index + 1}`, title: `A closer look · ${title}`, host: group.seller, poster: photos[photo][0]} : undefined,
      isNew: index % 4 === 1 || index > 39, isLocal,
    };
  })).flat();

/** Independent sample offers for the SAME intentionally cloned demo item.
 * This is a local fixture, not automated marketplace product matching. */
const DEMO_OTHER_MERCHANTS: readonly (readonly [string, string])[] = [
  ['Harbor Home Finds', 'Daily Living Market'],
  ['Sound & Circuit', 'Digital Nook'],
  ['Everyday Outfitters', 'Bright Street Style'],
  ['Calm Corner Studio', 'The Home Edit Shop'],
  ['Beauty Counter Co.', 'Glow Market'],
  ['Daily Pantry Finds', 'Neighborhood Pantry'],
  ['Active Corner', 'Outdoor Supply Co.'],
  ['Paper & Art House', 'Creative Desk Market'],
];

/** 48 Home listings remain unchanged; 96 additional seller-owned demo offers. */
export const PREVIEW_ALTERNATIVE_OFFERS: readonly PreviewProduct[] = PREVIEW_PRODUCTS.flatMap(product => {
  const group = Math.max(0, PREVIEW_CATEGORIES.indexOf(product.category));
  const sellerType = product.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return [0, 1].map(index => {
    const price = Math.max(1, Math.round(product.price * (index === 0 ? 0.94 : 1.08)));
    return {
      ...product,
      id: `${product.id}-seller-${index + 2}`,
      sellerId: `preview-demo-merchant-${sellerType}-${index + 2}`,
      sellerName: DEMO_OTHER_MERCHANTS[group][index],
      price,
      originalPrice: product.originalPrice === undefined ? undefined : Math.max(price + 1, product.originalPrice),
      sourceLabel: 'Other seller',
      rating: Math.max(1, Math.min(5, product.rating + (index === 0 ? -0.1 : 0.1))),
      reviewCount: Math.max(1, product.reviewCount + (index === 0 ? 29 : -11)),
      soldLabel: `${(index + 1) * 63 + product.reviewCount} sample picks`,
      live: undefined,
    };
  });
});
const PREVIEW_ALL_LISTINGS: readonly PreviewProduct[] = [...PREVIEW_PRODUCTS, ...PREVIEW_ALTERNATIVE_OFFERS];

/** Merchant-only illustrative collection editions. Home and offer comparison
 * retain their original identities, photos and counts. */
export const PREVIEW_STOREFRONT_EDITIONS: readonly PreviewProduct[] = PREVIEW_ALL_LISTINGS.map(product => ({
  ...product, id: product.id + '-store-edition',
  title: product.title + ' · Shop edition',
  subtitle: 'Sample collection edition',
  description: product.description + ' This is an illustrative shop collection edition.',
  images: product.images.length > 1 ? [product.images[1], ...product.images] : product.images,
  tags: [...product.tags, 'Shop edition'], isNew: true, live: undefined,
  soldLabel: '0 sample picks',
}));
export function selectPreviewStoreProducts(sellerId: string): PreviewProduct[] {
  if (!sellerId) return [];
  return [...selectPreviewProducts({sellerId}), ...PREVIEW_STOREFRONT_EDITIONS.filter(product => product.sellerId === sellerId)];
}

export function getPreviewBaseProductId(id: string): string {
  return id.replace(/-seller-[23]$/, '');
}

/** Original seller plus two independently priced/saved/cart-scoped demo offers. */
export function getPreviewSellerOffers(id: string): PreviewProduct[] {
  const originalId = getPreviewBaseProductId(id);
  const original = PREVIEW_PRODUCTS.find(product => product.id === originalId);
  if (!original) {const edition = PREVIEW_STOREFRONT_EDITIONS.find(item => item.id === id); return edition ? [edition] : [];}
  return [original, ...PREVIEW_ALTERNATIVE_OFFERS.filter(offer => getPreviewBaseProductId(offer.id) === originalId)];
}

export function getPreviewProduct(id: string): PreviewProduct | undefined {
  return PREVIEW_ALL_LISTINGS.find(product => product.id === id) ?? PREVIEW_STOREFRONT_EDITIONS.find(product => product.id === id);
}

export type PreviewCatalogFilters = {
  query?: string; category?: string; sellerId?: string; sort?: PreviewSort;
  /** Omit to include all products; an empty supplied list correctly returns no favorites. */
  favorites?: readonly string[]; liveOnly?: boolean; newOnly?: boolean; localOnly?: boolean;
};

export function selectPreviewProducts({query, category, sellerId, sort = 'recommended', favorites, liveOnly, newOnly, localOnly}: PreviewCatalogFilters = {}): PreviewProduct[] {
  const normalizedCategory = category?.trim().toLowerCase();
  const filterCategory = normalizedCategory && !['all', 'all finds', 'all categories'].includes(normalizedCategory);
  const terms = query?.toLowerCase().trim().split(/\s+/).filter(Boolean) ?? [];
  const saved = favorites === undefined ? undefined : new Set(favorites);
  // Saved offers remain visible in Favs, even when the saved seller is not
  // one of the 48 main Home suppliers. Public Home/search stay on base items.
  const source = favorites !== undefined ? [...PREVIEW_ALL_LISTINGS, ...PREVIEW_STOREFRONT_EDITIONS] : sellerId?.startsWith('preview-demo-merchant-') ? PREVIEW_ALTERNATIVE_OFFERS : PREVIEW_PRODUCTS;
  const result = source.filter(product => {
    if (filterCategory && product.category.toLowerCase() !== normalizedCategory) return false;
    if (sellerId && product.sellerId !== sellerId) return false;
    if (saved && !saved.has(product.id)) return false;
    if (liveOnly && !product.live || newOnly && !product.isNew || localOnly && !product.isLocal) return false;
    const text = [product.title, product.subtitle, product.category, product.sellerName, product.description,
      ...product.tags, ...product.options.flatMap(option => option.values)].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
  if (sort === 'priceLow') result.sort((a, b) => a.price - b.price || a.id.localeCompare(b.id));
  if (sort === 'priceHigh') result.sort((a, b) => b.price - a.price || a.id.localeCompare(b.id));
  if (sort === 'rating') result.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  return result;
}
