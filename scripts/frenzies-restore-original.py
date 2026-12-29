"""Founder-requested restoration, not a redesign. No database commands.
Rebuild originals from the pinned pre-redesign revision, changing only the text
adapter and utility icon strokes, plus retaining already-approved 32-player,
leaderboard-data and timer corrections. Unrelated work is never checked out.
"""
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
BASE = '77e991f4a7b386ca18e2de1a6dc293a0a0578309'
PREVIEW = 'f732972b339c8fe33ee6c0103ddf46e3929c5214'
NAMES = ['FrenziesHomeScreen', 'FrenziesRpsLobbyScreen', 'FrenziesDemoScreen', 'FrenziesRpsGameScreen', 'FrenziesOnlinePlayersScreen', 'FrenziesChallengeInboxScreen', 'FrenziesChallengeStatusScreen', 'FrenziesRankingScreen', 'FrenziesStreakShieldScreen', 'FrenziesGetStreakShieldScreen', 'FrenziesStreakShieldCheckoutScreen']
PATHS = ['src/screens/Frenzies/' + name + '.tsx' for name in NAMES] + ['src/components/frenzies/' + name + '.tsx' for name in ['FrenziesHeader', 'HeroBanner', 'GradientBox']]
MARKER = ROOT / 'docs/frenzies/ORIGINAL_DESIGN_RESTORED.json'

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True)

def original(path):
    archive = os.environ.get('FRENZIES_BASELINE_DIR')
    return (Path(archive)/path).read_text(encoding='utf-8') if archive else git('show', BASE+':'+path)

def write(path, text):
    target=ROOT/path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(text, encoding='utf-8')

def restored(path):
    text=original(path)
    prefix='../../components/frenzies/' if '/screens/' in path else './'
    def rn(m):
        return 'import { '+', '.join(n.strip() for n in m.group(1).split(',') if n.strip()!='Text')+" } from 'react-native';"
    if re.search(r'import\s*\{[^}]*\bText\b[^}]*\}\s*from [\'"]react-native[\'"]', text):
        text=re.sub(r'import\s*\{([^}]*)\}\s*from [\'"]react-native[\'"];',rn,text)
        text="import { FrenziesText as Text } from '"+prefix+"FrenziesText';\n"+text
    def icons(m):
        names=[n.strip() for n in m.group(1).split(',')]
        thin=[n for n in names if n in ('MaterialIcons','MaterialCommunityIcons')]
        keep=[n for n in names if n not in thin]
        parts=["import { "+', '.join(keep)+" } from '@expo/vector-icons';"] if keep else []
        if thin:parts.append("import { "+', '.join(thin)+" } from '"+prefix+"FrenziesLineIcon';")
        return '\n'.join(parts)
    text=re.sub(r"import\s*\{([^}]*)\}\s*from '@expo/vector-icons';",icons,text)
    if path.endswith('FrenziesHomeScreen.tsx'):
        text=text.replace('capacity: 24','capacity: 32')
        for before,after in [('$24','$32'),('$120','$160'),('$480','$640'),('$1,200','$1,600'),('$2,400','$3,200'),('$12,000','$16,000')]:
            text=text.replace("pool: '"+before+"'","pool: '"+after+"'")
        text=re.sub(r'      const testRows = .*?      const leaderboardRows = testRows;', '      const leaderboardRows = rows;',text,flags=re.S)
    if path.endswith('FrenziesRpsLobbyScreen.tsx'):
        text=text.replace('16-player','32-player').replace('16 players','32 players')
        text=text.replace("{ marginTop: 3 }]}>4</Text></View>","{ marginTop: 3 }]}>5</Text></View>")
    if path.endswith('FrenziesRpsGameScreen.tsx'):
        text=text.replace("`0:${String(seconds).padStart(2, '0')}`","`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`")
    return text

TYPOGRAPHY="""import type { TextStyle } from 'react-native';
import { fonts } from './frenziesFonts';
/** Reduce large typography only; existing small body/metadata text stays readable. */
export function compactFrenziesSize(size: number): number {
  return !Number.isFinite(size) || size <= 14 ? size : 14 + (size - 14) * 0.5;
}
/** No colors, alignment, padding, dimensions, artwork or other-feature changes. */
export function compactFrenziesTypography(style: TextStyle): TextStyle {
  const result: TextStyle = {};
  if (typeof style.fontSize === 'number' && Number.isFinite(style.fontSize)) {
    result.fontSize = compactFrenziesSize(style.fontSize);
    if (typeof style.lineHeight === 'number' && style.fontSize > 0 && result.fontSize !== style.fontSize) {
      result.lineHeight = Math.round(style.lineHeight * result.fontSize / style.fontSize * 2) / 2;
    }
  }
  if (style.fontFamily === fonts.bold || style.fontFamily === fonts.semibold) result.fontFamily = fonts.medium;
  if (style.fontWeight === 'bold' || Number(style.fontWeight) >= 600) result.fontWeight = '500';
  return result;
}
"""
TEXT="""import React, { forwardRef } from 'react';
import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';
import { compactFrenziesTypography } from '../../theme/frenziesTypography';
/** Only typography changes; the original JSX, text content and layout are retained. */
export const FrenziesText = forwardRef<React.ElementRef<typeof NativeText>, TextProps>(
  function FrenziesText({ style, ...props }, ref) {
    return <NativeText ref={ref} {...props} style={[style, compactFrenziesTypography(StyleSheet.flatten(style) ?? {})]} />;
  }
);
"""
ICONS="""import React from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MaterialIcons as BaseMaterialIcons, MaterialCommunityIcons as BaseCommunityIcons } from '@expo/vector-icons';
// Preserve utility symbol meanings, sizes, colors and positions. Battle and hand artwork are untouched.
const circle='M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z';
const shield='M12 3 20 6v6c0 5-8 9-8 9s-8-4-8-9V6Z';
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
 'shield-check':shield+'m8 11 3 3 5-5','shield-check-outline':shield+'m8 11 3 3 5-5','shield-alert-outline':shield+'M12 8v5m0 3h.01',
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
"""

def main():
    if '--check' in sys.argv:
        for path in PATHS:
            if (ROOT/path).read_text(encoding='utf-8')!=restored(path):raise RuntimeError('Original-layout contract changed: '+path)
        print('11 original screens and 3 shared components match the pinned restoration contract.')
        return
    if MARKER.exists():
        print('Already restored; no screen is regenerated.')
        return
    if not os.environ.get('FRENZIES_BASELINE_DIR'):
        if git('status','--porcelain').strip():raise RuntimeError('Checkout must be clean.')
        changed=git('diff','--name-only',PREVIEW,'HEAD','--',*PATHS).strip()
        if changed:raise RuntimeError('Concurrent Frenzies changes need inspection: '+changed)
    for path in PATHS:write(path,restored(path))
    write('src/theme/frenziesTypography.ts',TYPOGRAPHY)
    write('src/components/frenzies/FrenziesText.tsx',TEXT)
    write('src/components/frenzies/FrenziesLineIcon.tsx',ICONS)
    app=ROOT/'App.tsx';text=app.read_text(encoding='utf-8')
    needle="Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'),"
    medium="Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf')"
    if medium not in text:
        if needle not in text:raise RuntimeError('Application font loader changed; inspect before editing.')
        app.write_text(text.replace(needle,needle+' '+medium+',',1),encoding='utf-8')
    write('scripts/frenzies-finalize-flow.py','"""Retired: the founder rejected the replacement Frenzies page designs."""\nraise SystemExit("Do not reinstall the rejected workspace. Preserve the original page layouts.")\n')
    write('docs/frenzies/ORIGINAL_DESIGN_RESTORED.json',json.dumps({'baseline':BASE,'screens':NAMES,'files':{p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in PATHS},'tournamentCapacity':32,'backendSafetyReverted':False,'replacementWorkspaceMountedByOriginalScreens':False,'nativeDeviceVerified':False},indent=2)+'\n')
    readme=ROOT/'README.md'
    readme.write_text(readme.read_text(encoding='utf-8')+'\n\n## Frenzies original pages restored - December 30, 2026\n\nThe founder rejected the replacement page designs. All eleven pre-redesign Frenzies screens, original header, hero, cards, spacing, colors, borders and artwork are restored from `77e991f`. Visual changes are limited to smaller large text, Inter Medium replacing heavy headings, and thin utility symbols in their original positions. The original central Battle icon and animation are unchanged; small body labels are not reduced. The 32-player/five-round decision, correct 1:30 timer and real leaderboard source are retained. No backend safety restriction or financial gate is reverted. The original screens no longer mount the replacement workspace, whose earlier 26-route preview acceptance is now historical. Existing unfinished controls remain unfinished; they must be connected later without redesign. Restoration validation includes pinned-source checks, full typecheck, lint, web export and original-screen browser screenshots; native-device verification is not claimed. See `docs/frenzies/ORIGINAL_DESIGN_RESTORED.json`.\n',encoding='utf-8')
    preview=ROOT/'docs/frenzies/FLOW_PREVIEW.md'
    if preview.exists():preview.write_text('> SUPERSEDED: the founder rejected the replacement page designs. Original pages are restored. This is the historical rejected preview, not the current UI.\n\n'+preview.read_text(encoding='utf-8'),encoding='utf-8')
    print('Original pages restored. No layout, backend or unrelated feature rewrite.')

if __name__=='__main__':main()
