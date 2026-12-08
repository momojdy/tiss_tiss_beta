import {createContext,useContext} from 'react';
import type {PreviewShopMessagingBridge} from './previewShopNotificationPreferences';

/** Connect the preserved Home host to app-owned preview preferences. */
export const PreviewShopMessagingContext=createContext<PreviewShopMessagingBridge|undefined>(undefined);
export function usePreviewShopMessaging(){return useContext(PreviewShopMessagingContext);}
