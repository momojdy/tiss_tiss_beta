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
} as const;

export function WalletNavIcon({ name, color, size = 23 }: { name: keyof typeof shapes; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Path d={shapes[name]} stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
