# Shared component inventory

## Addendum 01

| Surface | Source | Coverage |
| --- | --- | --- |
| Palette contract and refresh | [contract](../../src/shared/featurePalette/contract.ts), [client](../../src/shared/featurePalette/useFeaturePalette.ts) | General, Marketplace, Business Space, Wallet, Goodies, Stayz, Bidz, Glowz, Arts & Lits, Gatherz, Prezo, Woulib, Flyz, Frenzies, Konsoliss, Habita, Services, Rideza, Streamz, Dealz, Globiz, Lutz |
| Existing animated dot | [UnreadDot](../../src/shared/featurePalette/UnreadDot.tsx), [home dock](../../src/screens/Main/home/BottomNav.tsx) | Origin rotation, reduced motion, original count display and pulse |
| Shared inbox summary | [unread reader](../../src/shared/inbox/useUnreadSummary.ts), [mode resolver](../../src/shared/inbox/useInboxPalette.ts) | Feature-origin badges with unchanged auth, routing, or unread-query ownership |
| Main inbox | [hub](../../src/screens/Main/mainMessageHubScreen.tsx), [messages and chat](../../src/screens/Main/mainMessagesScreen.tsx), [notifications](../../src/screens/Main/mainNotificationsScreen.tsx) | Row indicators, selected and unselected tabs, and conversation-specific popup |
| Feature communication | [Goodies](../../src/features/Goodies/screens/Browse.tsx), [Stayz messages](../../src/screens/Stayz/stayzMessagesScreen.tsx), [Stayz notifications](../../src/screens/Stayz/stayzNotificationsScreen.tsx), [Glowz](../../src/screens/Glowz/GlowzNotificationsScreen.tsx), [Wallet](../../src/screens/Wallet/WalletNotificationsScreen.tsx) | Feature-local readable/unread states and retained legacy colors |
| Business Space | [communications](../../src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx), [shared header](../../src/screens/businessSpace/BusinessSpaceShared.tsx) | Vendor conversation and notification rows and aggregate badges |
| Native Quick Menus | [Arts & Lits shared renderer](../../src/shared/featurePalette/PaletteQuickMenu.tsx), [Goodies](../../src/features/Goodies/GoodiesQuickMenu.tsx), [Gatherz](../../src/features/gatherz/GatherzQuickMenu.tsx), [Habita](../../src/screens/Habita/HabitaQuickMenu.tsx), [Konsoliss](../../src/screens/Konsoliss/KonsolissQuickMenuView.tsx), [Bidz](../../src/screens/Bidz/BidzHomeScreen.tsx), [Rideza](../../src/screens/Rideza/RidezaHomeScreen.tsx), [Services](../../src/screens/Services/ServicesHomeScreen.tsx) | Existing popup color slots without changing feature navigation |
| Shared conversation Quick Menu | [consumer renderer](../../src/screens/Main/home/discovery/PreviewChatQuickMenu.tsx) | Marketplace and known conversation origins |
| Admin Feature Color Palette | `tiss-admin/src/features/admin/screens/content/FeaturePaletteEditor.tsx` | Actual Goodies, Konsoliss and shared Arts & Lits popup renderers and real unread dot. Other features reuse the shared popup renderer with their color values. |

The audit found feature-local Wantiss Quick Menu popups on Goodies, Gatherz, Arts & Lits, Habita, Konsoliss, Bidz, Rideza and Services. A feature without a dedicated popup can still supply an origin to the shared inbox and conversation popup. Flyz’s existing More destinations and feature-specific secondary menus keep their current routes.

Streamz, Dealz, Globiz and Lutz already have Business Space feature identities. Their color configurability does not change consumer entry availability.
