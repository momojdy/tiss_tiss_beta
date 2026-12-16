import Svg, { Path } from 'react-native-svg';

const shapes = {
  home: 'M3 10.5 12 3l9 7.5M5.5 9v11h4.1v-6h4.8v6h4.1V9',
  contacts: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.5-.5a2.5 2.5 0 1 0-1.2-4.7M2.5 19v-1.5c0-2.2 2.9-3.8 6.5-3.8s6.5 1.6 6.5 3.8V19Zm15.5 0h3.5v-1.5c0-1.7-1.8-3-4.2-3.5',
  insights: 'm3 15 4.5-5.5 3.5 2.8 5.5-6.3m2.5 2.5L16.5 6 14 6.5M16 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm2.2-.8 2.2 2.2',
  account: 'M10 3h4l.5 2.2 1.7.9 2-.7 2 3.5-1.7 1.5v1.9l1.7 1.5-2 3.5-2-.7-1.7.9-.5 2.2h-4l-.5-2.2-1.7-.9-2 .7-2-3.5 1.7-1.5v-1.9L3.8 9l2-3.5 2 .7 1.7-.9L10 3Zm2 11.5a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4Z',
} as const;

export function WalletNavIcon({ name, color }: { name: keyof typeof shapes; color: string }) {
  return (
    <Svg width={23} height={23} viewBox="0 0 24 24" accessible={false}>
      <Path d={shapes[name]} stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
