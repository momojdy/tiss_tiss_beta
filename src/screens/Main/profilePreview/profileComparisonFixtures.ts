import { IDENTITY, PRIVACY, type Post } from './profilePreviewModel';

// Shared by both views in the explicit development preview.
export const sampleMember = {
  identity: { ...IDENTITY, nickname: 'momo_jdy', bio: 'Coffee stops, weekend finds, and little projects.' },
  wantissId: '10248375',
  avatar: require('../../../assets/home-preview/avatars/group-06.jpg'),
  followers: 24,
  following: 18,
  likes: 86,
  recognition: { granted: 2, received: 1 },
};

export const samplePrivacy = { ...PRIVACY, moments: 'Public' as const };

export const samplePosts: Post[] = [
  { id: 'work-coffee', photo: 10, title: 'My weekend coffee guide', private: false, liked: false, saved: false, reacted: false,
    signature: 'M100 285 L140 177 L198 251 L255 146 L269 266 L315 231 L344 205 L371 210 L376 240 L346 262 L323 250 L343 219 L407 224 L445 207 L465 222 L444 261 L426 246 L451 228 L501 214 L550 230 L568 211 L597 221 L581 251 L556 250 L569 224 L646 215 M251 310 L368 291 L552 278 L701 284' },
  { id: 'work-living-room', photo: 11, title: 'A cozy corner at home', private: false, liked: false, saved: false, reacted: false },
  { id: 'work-draft', photo: 5, title: 'Desk makeover draft', private: true, liked: false, saved: false, reacted: false },
  { id: 'liked-book', photo: 7, title: 'A book to read next', private: false, liked: true, saved: false, reacted: false },
  { id: 'liked-plant', photo: 2, title: 'Plants for small spaces', private: false, liked: true, saved: true, reacted: false },
  { id: 'saved-speaker', photo: 4, title: 'A speaker for the living room', private: false, liked: false, saved: true, reacted: false },
  { id: 'reacted-shoes', photo: 9, title: 'Love these red sneakers', private: false, liked: false, saved: false, reacted: true },
  { id: 'reacted-camera', photo: 3, title: 'This camera looks fun', private: false, liked: false, saved: false, reacted: true },
];

export const sampleMoments = [
  { id: 'coffee', photo: 10, caption: 'First coffee of the weekend.', day: 'Today', private: false },
  { id: 'croissant', photo: 6, caption: 'Fresh croissants at the market.', day: 'Today', private: false },
  { id: 'plant', photo: 2, caption: 'Found a new plant for the window.', day: 'Yesterday', private: false },
  { id: 'camera', photo: 3, caption: 'Taking the camera out again.', day: 'Yesterday', private: false },
  { id: 'book', photo: 7, caption: 'Quiet evening with a good book.', day: 'Friday', private: false },
  { id: 'lamp', photo: 5, caption: 'Warm light for a rainy day.', day: 'Thursday', private: false },
  { id: 'private', photo: 11, caption: 'Private living room ideas', day: 'Thursday', private: true },
];

export const sampleWishes = [
  { id: 'croissants', photo: 6, name: 'Box of butter croissants', detail: 'Goodies · $12.00' },
  { id: 'coffee-beans', photo: 10, name: 'Weekend coffee beans', detail: 'Goodies · $15.00' },
];

export const sampleGifts = {
  granted: [
    { id: 'coffee-gift', photo: 10, name: 'Coffee sampler', detail: 'Delivered to Tika' },
    { id: 'croissant-gift', photo: 6, name: 'Sunday pastry box', detail: 'Delivered to Alex' },
  ],
  received: [{ id: 'book-gift', photo: 7, name: 'A weekend read', detail: 'Delivered from Tika' }],
};
