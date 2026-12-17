import Svg, { Path } from 'react-native-svg';

const shapes = {
  home: 'M3 10.7 10.8 4a1.8 1.8 0 0 1 2.4 0l7.8 6.7M5.1 9v9.2A1.8 1.8 0 0 0 6.9 20h10.2a1.8 1.8 0 0 0 1.8-1.8V9M9.6 20v-5.8h4.8V20',
  contacts: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5-.5a2.5 2.5 0 1 0-1.2-4.7M2.5 19v-1.5c0-2.2 2.9-3.8 6.5-3.8s6.5 1.6 6.5 3.8V19Zm15.5 0h3.5v-1.5c0-1.7-1.8-3-4.2-3.5',
  insights: 'm1.8 17.6 4.3-6.9 3 3.5 3.9-6.3 1.5 2.3M17.3 10.3l4.9-7.7M19.6 16.1a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm-1 2.5 3.7 3.7',
  'arrow-collapse-up': 'M2 3h20M5 12.6l7-7 7 7M12 5.6V22',
  'arrow-collapse-down': 'M2 21h20M5 11.4l7 7 7-7M12 18.4V2',
  'send-money': 'M3 9.5 21 3l-6.5 18-3.2-7.8L3 9.5Zm8.3 3.7L21 3',
  'request-money': 'M12 3v12m-4-4 4 4 4-4M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  'water-outline': 'M12 5.3c-1 1.2-5 6-5 8.9a5 5 0 0 0 10 0c0-2.9-4-7.7-5-8.9Z',
  account: 'M10 3h4l.5 2.2 1.7.9 2-.7 2 3.5-1.7 1.5v1.9l1.7 1.5-2 3.5-2-.7-1.7.9-.5 2.2h-4l-.5-2.2-1.7-.9-2 .7-2-3.5 1.7-1.5v-1.9L3.8 9l2-3.5 2 .7 1.7-.9L10 3Zm2 11.5a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2',
  lock: 'M6 11V8a6 6 0 1 1 12 0v3M5 11h14a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z',
  shield: 'M12 2c2.9 2.2 5.6 3.2 8 4v6c0 4.4-3.4 7.8-8 10-4.6-2.2-8-5.6-8-10V6c2.4-.8 5.1-1.8 8-4Z',
  'credit-card': 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20',
  clock: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-15v5l3.5 2',
  'trash-2': 'M4 6h16m-3 0-1 15H8L7 6m2 0V3h6v3m-5 4v7m4-7v7',
  'help-circle': 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20ZM9 9a3 3 0 1 1 4.5 2.6c-1 .6-1.5 1.1-1.5 2.4m0 3h.01',
  'file-text': 'M6 2h8l4 4v16H6V2Zm8 0v5h4m-9 5h6m-6 4h6',
  'chevron-right': 'm9 5 7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  x: 'm6 6 12 12M18 6 6 18',
  'arrow-right': 'M4 12h15m-6-6 6 6-6 6',
  flag: 'M5 22V3c4-3 8 3 14 0v11c-6 3-10-3-14 0',
  bank: 'm2 9 10-6 10 6H2Zm2 12h16M6 11v7m6-7v7m6-7v7M3 18h18',
  mobile: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm3 17h2',
  wallet: 'M20 8V6a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H5a3 3 0 0 1-3-3V7m19 6h-5a2 2 0 0 0 0 4h5m-5-2h.01',
  info: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-11v6m0-10h.01',
  link: 'M10 13.5a4 4 0 0 0 5.65 0l4-4a4 4 0 0 0-5.65-5.65L12 5.8m0 12.4-2 1.95a4 4 0 0 1-5.65-5.65l4-4a4 4 0 0 1 5.65 0',
  scan: 'M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3M7 12h10',
  sliders: 'M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m9 2v4M6 16v4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm6-2 4 4',
  check: 'm5 12 4 4L19 6',
  circle: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z',
  'check-circle': 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm-4-10 3 3 5-6',
  square: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z',
  'check-square': 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm3 9 3 3 5-6',
} as const;

export function WalletNavIcon({ name, color, size = 23 }: { name: keyof typeof shapes; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={shapes[name]} stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
