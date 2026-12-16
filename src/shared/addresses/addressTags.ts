export const ADDRESS_FEATURE_TAGS = {
  general: {label: 'General', background: '#FCE4F1', ink: '#831060'},
  goodies: {label: 'Goodies', background: '#FD802E', ink: '#24170F'},
  prezo: {label: 'Prezo', background: '#C8101E', ink: '#FFFFFF'},
  wishlist: {label: 'Wishlist', background: '#FCE4F1', ink: '#831060'},
  woulib: {label: 'Woulib', background: '#FEC509', ink: '#111111'},
} as const;

export type AddressFeature = keyof typeof ADDRESS_FEATURE_TAGS;
