import React from 'react';
import {PaletteQuickMenu} from '../../shared/featurePalette/PaletteQuickMenu';
import {useFeaturePalette} from '../../shared/featurePalette/useFeaturePalette';
import {useInboxPalette} from '../../shared/inbox/useInboxPalette';
import type {QuickMenuAction,QuickMenuInbox} from '../../shared/quickMenu/menuContract';
import {sans,type Palette} from './design';

type Props={inline?:boolean;visible:boolean;close:()=>void;onAction:(action:QuickMenuAction)=>void;p:Palette;dark:boolean;reducedMotion:boolean;inbox:QuickMenuInbox};

export default function ArtsLitsQuickMenu(props:Props) {
 const palette=useFeaturePalette('artslits',props.dark);
 const inbox=useInboxPalette(props.inbox,props.dark);
 return <PaletteQuickMenu {...props} p={{...props.p,fontFamily:sans}} palette={palette} inbox={inbox}/>;
}
