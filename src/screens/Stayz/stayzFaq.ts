export interface Faq {
  cat: 'Booking' | 'Payment' | 'Cancellation' | 'Your stay';
  q: string;
  a: string;
}

export const FAQ_CATEGORIES = ['Booking', 'Payment', 'Cancellation', 'Your stay'] as const;

export const FAQS: Faq[] = [
  { cat: 'Booking', q: 'What stay types can I book?', a: 'Hourly (1, 2, 3, 6 or 8 hours), day use, overnight and extended stays. Each property chooses which types it offers.' },
  { cat: 'Booking', q: 'What does Verified business mean?', a: 'The owner submitted property documents and a Wantiss admin approved them.' },
  { cat: 'Booking', q: 'What does Inspected by Stayz mean?', a: 'A Stayz property inspection has been recorded.' },
  { cat: 'Booking', q: 'What if the property does not accept my request?', a: 'If it is not accepted by check-in, it expires and the payment returns to your Wallet. You can also cancel a pending request for a full refund.' },
  { cat: 'Booking', q: 'Can I leave a special request?', a: 'Yes. Requests are subject to availability and are not guaranteed.' },
  { cat: 'Payment', q: 'Are taxes included in the price?', a: 'Final taxes and fees are itemized before you pay.' },
  { cat: 'Payment', q: 'Which payment methods are accepted?', a: 'Wantiss Wallet.' },
  { cat: 'Payment', q: 'Which currency are prices shown in?', a: 'Your wallet is charged in USD. Other display currencies are estimates.' },
  { cat: 'Payment', q: 'What is the deposit?', a: 'Some properties ask for a deposit. It is collected by the property at check-in and is not part of your online total.' },
  { cat: 'Payment', q: 'My Wallet balance is too low.', a: 'Top up your Wallet, then return to checkout.' },
  { cat: 'Cancellation', q: 'How does cancellation work?', a: 'Each property sets its own policy, shown before you book and on your booking. Free cancellation applies until the time the property defines.' },
  { cat: 'Cancellation', q: 'When do I get my refund?', a: 'Eligible refunds return to your Wantiss Wallet.' },
  { cat: 'Cancellation', q: 'What if I do not show up or leave early?', a: 'No-shows are not refunded. Leaving early is up to the property and is not refundable.' },
  { cat: 'Cancellation', q: 'Can I change my dates?', a: 'Send a change request from your booking. The property must approve it and you will see the price difference before you send.' },
  { cat: 'Your stay', q: 'When do I get my door code?', a: 'If the property uses a door code, it appears in your booking 2 hours before check-in. Otherwise, message the property for arrival instructions.' },
  { cat: 'Your stay', q: 'Can I check in early or check out late?', a: 'Hourly stays have strict start and end times. For other stays, check-in is from the time shown and check-out by the time shown.' },
  { cat: 'Your stay', q: 'Can I extend my stay?', a: 'If the property allows it, request an extension from your confirmed booking. It is subject to availability. Your Wallet is charged only when the property approves.' },
  { cat: 'Your stay', q: 'Who can write a review?', a: 'Guests who completed a stay can submit a rating, review and up to five photos.' },
];
