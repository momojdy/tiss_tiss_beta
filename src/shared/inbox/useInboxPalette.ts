import {useMainAppearance} from '../appearance/useAppearance';
import {aggregateIndicator,MIXED_QUICK_MENU_COLOR} from '../featurePalette/contract';
import {usePaletteDocument} from '../featurePalette/useFeaturePalette';
import type {QuickMenuInbox} from '../quickMenu/menuContract';

export function useInboxPalette<T extends Pick<QuickMenuInbox, 'notificationOrigins' | 'messageOrigins'> & Partial<QuickMenuInbox>>(inbox: T, dark?: boolean) {
  const palette = usePaletteDocument();
  const main=useMainAppearance();
  const mode=(dark??main.dark)?'dark':'light';
  const notificationColor = inbox.notificationOrigins
    ? aggregateIndicator(palette, inbox.notificationOrigins, mode, 'notificationIndicator')
    : inbox.notificationColor ?? MIXED_QUICK_MENU_COLOR;
  const messageColor = inbox.messageOrigins
    ? aggregateIndicator(palette, inbox.messageOrigins, mode, 'messageIndicator')
    : inbox.messageColor ?? MIXED_QUICK_MENU_COLOR;
  return {...inbox, notificationColor, messageColor};
}
