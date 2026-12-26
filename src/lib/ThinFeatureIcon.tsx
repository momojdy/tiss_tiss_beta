import React from 'react';
import Svg,{Path} from 'react-native-svg';
const people='M14 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3 20v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2M17 4a3 3 0 0 1 0 6m4 10v-2a5 5 0 0 0-3-4.6';
const shapes:Record<string,string>={
 'card-giftcard':'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C9 9 5 8 6 5c1-3 5-1 6 4Zm0 0c3 0 7-1 6-4-1-3-5-1-6 4Z',
 'directions-car':'M4 16V11l2-5h12l2 5v5M4 11h16M4 16h16M5 16v3m14-3v3M7 13.5h2m6 0h2',
 'shopping-bag':'M4 7h16l1 14H3zM8 7V6a4 4 0 0 1 8 0v1',
 'miscellaneous-services':'M10 3h4l.5 2.5 2 1.2 2.4-.8 2 3.5-1.9 1.7v2l1.9 1.7-2 3.5-2.4-.8-2 1.2L14 21h-4l-.5-2.5-2-1.2-2.4.8-2-3.5 1.9-1.7v-2L3.1 9.4l2-3.5 2.4.8 2-1.2zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
 language:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3a16 16 0 0 0 0 18m0-18a16 16 0 0 1 0 18',
 'people-outline':people,people,
 home:'M3 11 12 3l9 8M5 10v11h14V10m-9 11v-7h4v7',
 flight:'m22 2-7 20-4-9-9-4 20-7ZM11 13 22 2',
 hotel:'M3 5v15m18-9v9M3 16h18M6 9h5v5H6zm5 2h7a3 3 0 0 1 3 3v2',
 palette:'M12 3a9 9 0 1 0 0 18h1.5a2 2 0 0 0 1.4-3.4c-1.2-1.2-.3-3.1 1.4-3.1H18a3 3 0 0 0 3-3C21 7 17 3 12 3ZM7 10h.1M10 6.5h.1M15 6.5h.1M17.5 10h.1',
 'play-circle-filled':'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM10 8l6 4-6 4z',
 event:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-11 5h2m3 0h2',
 lightbulb:'M9 18h6m-5 3h4M9 15c0-2-4-3-4-7a7 7 0 0 1 14 0c0 4-4 5-4 7z',
 'account-balance-wallet':'M3 5h17v15H3zM3 6l14-3v2m0 6h5v5h-5a2.5 2.5 0 0 1 0-5Z',
 'local-offer':'M3 3h9l9 9-9 9-9-9zM7.5 7.5h.1',
 gavel:'m5 6 6 6m2-8 6 6M9 3l7 7-6 6-7-7zM13 13l8 8M3 21h8',
 'shopping-basket':'M3 10h18l-2 11H5zM7 10l5-7 5 7m-8 3v5m6-5v5',
 'more-horiz':'M4 12h.5m7.3 0h.5m7.2 0h.5',
};
export function ThinFeatureIcon({name,color,size=28}:{name:string;color:string;size?:number}){
 return <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Path d={shapes[name]??shapes['more-horiz']} fill="none" stroke={color} strokeWidth={1.15} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
}
