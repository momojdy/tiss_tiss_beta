import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MaterialIcons as BaseMaterialIcons, MaterialCommunityIcons as BaseCommunityIcons } from '@expo/vector-icons';
// Preserve utility symbol meanings, sizes, colors and positions. Battle and hand artwork are untouched.
const circle='M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';
const shield='M12 3 20 6v6c0 5-8 9-8 9s-8-4-8-9V6Z';
// Start the check at an absolute point inside the closed shield.
const shieldCheck = shield + 'M8.5 11.5l2.5 2.5 4.8-5';
const fire='M12 3c1 5 6 5 6 11a6 6 0 0 1-12 0c0-3 2-5 3-7 0 3 1 4 2 4 2-2 2-5 1-8Z';
const game='M7 7h10c3 0 4 3 5 9 .5 4-2 5-5 1H7c-3 4-5.5 3-5-1C3 10 4 7 7 7ZM5 12h5m-2.5-2.5v5M16 11h.1m2 3h.1';
const trophy='M7 3h10v6a5 5 0 0 1-10 0ZM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 2v5m-5 2h10m-8-2h6';
const paths: Record<string,string>={
 'arrow-back-ios-new':'m15 4-8 8 8 8','chevron-right':'m9 5 7 7-7 7','arrow-forward':'M3 12h18m-7-7 7 7-7 7',
 'home-outline':'m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10',
 'contacts-outline':'M6 3h14v18H6ZM3 7h4m-4 5h4m-4 5h4M15 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm-6 8v-1a3.5 3.5 0 0 1 7 0v1',
 'wallet-outline':'M3 6h16v14H3V5l14-2v3m0 5h5v5h-5a2.5 2.5 0 0 1 0-5Zm1.5 2.5h.1',
 'tag-faces':circle+'M8 9h.1m7.8 0h.1M7.5 14a5 5 0 0 0 9 0',
 'lightning-bolt':'m13 2-9 12h7l-1 8 10-13h-7Z',fire,'local-fire-department':fire,
 'shield-check':shieldCheck,'shield-check-outline':shieldCheck,'shield-alert-outline':shield+'M12 8v5m0 3h.01',
 check:'m4 12 5 5L20 6',close:'m6 6 12 12M18 6 6 18',remove:'M5 12h14',
 'check-circle-outline':circle+'m7 12 3 3 7-7','alert-circle-outline':circle+'M12 7v6m0 4h.01','information-outline':circle+'M12 11v6m0-10h.01',
 'clock-outline':circle+'M12 6v6l4 2',schedule:circle+'M12 6v6l4 2',
 'timer-outline':'M12 22a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17ZM9 2h6m-3 0v3m6 2 2-2M12 8v6',
 'diamond-outline':'M6 4h12l4 6-10 12L2 10ZM2 10h20M6 4l6 18L18 4',
 person:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2',
 'account-group-outline':'M14 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM3 21v-2a6 6 0 0 1 12 0v2M17 4a3 3 0 0 1 0 6m1 4a5 5 0 0 1 4 5v2',
 'robot-outline':'M7 6h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM12 2v4M1 12v5m22-5v5M8 12h.1m7.8 0h.1M8 17h8',
 'gamepad-variant-outline':game,'sports-esports':game,
 'sword-cross':'m4 3 6 6-3 3-4-6Zm16 0-6 6 3 3 4-6ZM7 12l-4 4m11-7-5 5m8-2 4 4M10 9l5 5M4 14l6 6m10-6-6 6M6 18l-3 3m15-3 3 3',
 'trophy-outline':trophy,'emoji-events':trophy,
};
type CommonProps=React.ComponentProps<typeof BaseCommunityIcons>;
function Line({name,size=24,color='#15161B',style}:Pick<CommonProps,'name'|'size'|'color'|'style'>){
 return <Svg width={size} height={size} viewBox="0 0 24 24" style={style as StyleProp<ViewStyle>} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Path d={paths[name]} fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
}
export const MaterialCommunityIcons=Object.assign(function MaterialCommunityIcons(props:CommonProps){return paths[props.name]?<Line {...props}/>:<BaseCommunityIcons {...props}/>;},{glyphMap:BaseCommunityIcons.glyphMap});
export const MaterialIcons=Object.assign(function MaterialIcons(props:React.ComponentProps<typeof BaseMaterialIcons>){return paths[props.name]?<Line {...props} name={props.name as CommonProps['name']}/>:<BaseMaterialIcons {...props}/>;},{glyphMap:BaseMaterialIcons.glyphMap});
