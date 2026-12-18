# Design system register

The General purchase and Home guards passed locally with 21 and 293 checks. The protected baselines still compare byte for byte after reversing the reviewed catalogue, search and managed copy changes. Grouped purchase review now uses each selected SKU’s own unit price and quantity. Tests also verify that live catalogue review disables sample payment actions and that live Favs keeps its existing header spacing. [Protected source replay](../../tests/restore-main-appearance.cjs)

The December 17 Profile Privacy header allows the title to wrap without changing the shared typography defaults. Mounted Chromium verified French dark at 320px and Simplified Chinese light. Moments uses the existing full-screen shell with an HTML video player on web. [Verified scope](../../handover/agent-2/evidence/dec17-privacy-moments-web.log)

## Addendum 01 · Feature identity

Palette configuration is sparse and mode-specific. An empty document inherits the original implementation in each surface. The same feature may already use different tokens by surface. Stayz, for example, uses red unread dots inside Stayz and blue badges in the shared Quick Menu. The runtime retains those defaults and applies published overrides at the relevant surface.

All keys below are relative to `features.<feature>.<light|dark>`. HEX suffixes such as `1B` are existing tint opacity, independent from the Quick Menu surface setting.

| Existing value or source token | Replacement key | Affected components |
| --- | --- | --- |
| Goodies `#FD802E`, Gatherz `#A36BE8`, Flyz `#4A67B0`, Wallet `#81C56C`, Frenzies `#B3DF4B`, Konsoliss `#DDB52B`, Woulib `#FEC509`, Stayz `#579BC7`, Glowz `#D49E2B` | `messageIndicator`, `notificationIndicator`, inherited through `primary` | Shared Quick Menu counts, general inbox badge, general notification icon and tint, home dock |
| Bidz `#005C57`, Arts & Lits `#00635E`, Rideza `#E34238`, Prezo `#C8101E`, Habita `#3B2F2F`, Services `#7046C7`; vendor origin defaults Streamz `#D54F65`, Dealz `#168C9A`, Globiz `#3A77B8`, Lutz `#7B62D6` | Same keys | Existing feature design colors used for recognized origins that previously had no dedicated shared badge color |
| General `#BF008E`; shared Quick Menu mixed/unknown `#BD279F`; Business Space aggregate default `#2D5BFF` light / `#4C73FF` dark | `messageIndicator`, `notificationIndicator` for known single origins; fixed fallback for mixed/unknown | General and Business Space navigation, individual badge counts |
| General notification icon color plus alpha `1B`; existing contextual feature color for the unread row dot | `notificationIndicator`, `unreadNotificationDot` | Main notification list |
| Goodies unread dot `#FD802E`; unread icon background `#FFF0E5` light / `#2B1B10` dark; read icon background `#F4F4F5` light / `#1E1E22` dark | `unreadNotificationDot`, `notificationIndicator` with tint alpha `1B` where published | Goodies notifications |
| Stayz `#D92D36` in both modes; read card borders `#F0E4DF` light / `#2A323D` dark | `unreadMessageDot`, `unreadNotificationDot`, `selectedIndicator`, `unselectedIndicator` | Stayz messages and notifications |
| Glowz `#C98283` light / `#D79A9B` dark; read dot remains transparent | `unreadNotificationDot` | Glowz notifications |
| Wallet header `#C2148A`; Wallet list `#1A2517` and `#DCE8D2` icon surfaces with `#ACC8A2` and `#1A2517` foreground | `notificationIndicator`, `unreadNotificationDot` | Wallet header and notification list, including feature origin from notification metadata |
| Business Space notification icons | `notificationIndicator` with tint alpha `18` | Existing feature icon tokens in `BusinessSpaceShared.tsx` |
| Business Space row accent `#2D5BFF` light / `#4C73FF` dark | `messageIndicator`, `unreadNotificationDot` | Vendor conversation counts and notification unread dots |
| General message hub selected `#BF008E`; unselected `#827783` | `selectedIndicator` and `accent`; `unselectedIndicator` and `secondary` | Main message and notification tabs |
| Existing white count text, with the legacy typography and positions | Foreground computed from the final indicator color | Numeric badges use white or black to maintain 4.5:1 text contrast |

### Quick Menu palette defaults

Each cell lists background, icon, text, and opacity. These source values also drive the initial color swatches in Admin. A published `accent` can style existing menu handles. The accent uses the existing handle token when absent.

| Surface | Light | Dark | Existing handle |
| --- | --- | --- | --- |
| Wantiss / Marketplace conversation | `#FFF6FC #BF008E #212121 0.94` | same | `#BF008E` |
| Goodies | `#FFE1C6 #71340D #71340D 0.94` | `#552812 #FFF1E5 #FFF1E5 0.94` | `#D69B71 / #B97446` |
| Gatherz | `#EEE2FF #392450 #392450 0.94` | `#261A3D #F3E8FF #F3E8FF 0.94` | `#BCA5D9 / #806B9E` |
| Arts & Lits | `#F4F0E8 #00635E #222522 1` | `#142021 #81C9C0 #F0E9DD 1` | Light or dark teal |
| Habita | `#F3E8D0 #3B2F2F #3B2F2F 0.96` | `#292020 #F3E8D0 #F3E8D0 0.96` | Light or dark ink |
| Konsoliss | `#FFFBD4 #A90E02 #2B1210 1` | `#241A18 #FF5B4A #FFFBD4 1` | Light or dark red accent |
| Bidz | `#F7F2EC #005C57 #005C57 1` | `#172B28 #B7DDD0 #B7DDD0 1` | Light or dark green |
| Rideza | `#FFFFFF #10151C #10151C 1` | `#1C242F #F3F5F8 #F3F5F8 1` | `#8E959D` |
| Services | `#FCFBFF #7046C7 #2B2056 1` | `#211A31 #B59AF6 #EEE9FA 1` | `#AA92D5` |

Keys are `menuBackground`, `menuIcon`, `menuText`, and `menuOpacity`. The preset translucency is inherited when only the color is overridden. The existing scrim, panel geometry, typography, thin strokes, actions, dismissal, and asymmetric floating triggers stay in the feature's existing renderer.

The Quick Menu summarizes known origins rather than comparing their final HEX values. A mixed set still uses `#BD279F` even if its features have identical configured colors. The home dock keeps its 850 ms notification-origin rotation and 420 ms dim / 420 ms brighten animation. Reduced motion freezes the dock on its first origin and keeps the dot visible. Static unread markers and count badges retain their UI behavior. Existing menu sheets with a scrolling content region now include the badge overhang in the scroll viewport to prevent clipped counts without moving the tiles.
