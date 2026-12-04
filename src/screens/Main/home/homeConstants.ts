import { Easing } from 'react-native';
import type React from 'react';
import type { MaterialIcons } from '@expo/vector-icons';

export const MAGENTA='#BF008E',PINK_BG='#FBE8EF',GOLD='#DAAE67',LAVENDER='#A789B1',BLACK87='rgba(0,0,0,0.87)',ALTERNATE='#F6E4E8';

export const F_MONT_ITALIC='System',F_INTER='System',F_INTER_TIGHT='System';

export type MI=React.ComponentProps<typeof MaterialIcons>['name'];

export const EASE_OUT=Easing.bezier(0,0,0.2,1),EASE_OUT_CUBIC=Easing.bezier(.215,.61,.355,1),EASE_IN_OUT_CUBIC=Easing.bezier(.645,.045,.355,1),EASE_IN_CUBIC=Easing.bezier(.55,.055,.675,.19);

export const pick=<T,>(arr:T[])=>Math.floor(Math.random()*arr.length);

export const COLUMNS=5,DRAG_SENSITIVITY=850,ROW_H=78,INDICATOR_H=10,TEASER_H=156,COLLAPSED_H=ROW_H+INDICATOR_H,EXPANDED_CONTENT_H=ROW_H*3,EXPANDED_H=EXPANDED_CONTENT_H+INDICATOR_H;

export const BASE='https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/';
