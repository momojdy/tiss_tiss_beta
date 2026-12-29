"""Materialize the reviewed Frenzies implementation, preserving unrelated main work.
Run only in a clean checkout. The validation workflow commits generated files only
when tests, full typecheck, scoped lint, export and browser interaction pass.
"""
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
BASE = 'df692aaa3eb8f8441167ea950fa287b1b9c1b7b9'
SOURCE = '89fe737e8ab01dd481ed44f2609a94764e4f6642'
SCOPES = ['src/features/frenzies', 'src/components/frenzies', 'src/screens/Frenzies', 'src/theme/frenziesTheme.ts']
MARKER = ROOT / 'docs/frenzies/FLOW_PREVIEW.md'


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True)


def write(path, content):
    target = ROOT / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding='utf-8')


def replace(path, old, new):
    target = ROOT / path
    text = target.read_text(encoding='utf-8')
    if old not in text:
        raise RuntimeError(f'Expected source changed: {path}: {old[:90]}')
    target.write_text(text.replace(old, new), encoding='utf-8')


if MARKER.exists() and 'Connected flow revision: 32-preview-v1' in MARKER.read_text():
    print('Connected flow already materialized; validating current files without overwriting them.')
    raise SystemExit(0)
if git('status', '--porcelain').strip():
    raise RuntimeError('Use a clean checkout; no local work will be overwritten.')
changed = git('diff', '--name-only', BASE, 'HEAD', '--', *SCOPES).strip()
if changed:
    raise RuntimeError('Frenzies changed since review; reconcile before applying:\n' + changed)
git('fetch', '--no-tags', 'origin', SOURCE)
git('restore', '--source', SOURCE, '--', *SCOPES)

legacy = """import type {TournamentTierKey} from '../../../theme/frenziesTheme';
export type LegacyFrenziesProps={onBack?:()=>void;onPlayGame?:(gameId:string)=>void;onOpenTier?:(tier:TournamentTierKey)=>void;onGetPass?:()=>void;onOpenRankings?:()=>void;onOpenStreakShield?:()=>void;onDemoPress?:()=>void;onViewOnlinePlayers?:()=>void;onPlayRps?:()=>void;onChallengesPress?:()=>void;onGetShield?:()=>void;onCheckout?:(quantity:number,total:number)=>void;quantity?:number;total?:number};
"""
write('src/features/frenzies/flow/legacy.ts', legacy)
entries = {
    'FrenziesHomeScreen': "{name:'home'}",
    'FrenziesRpsLobbyScreen': "{name:'lobby',game:'rps'}",
    'FrenziesDemoScreen': "{name:'practice',game:'rps',mode:'demo'}",
    'FrenziesRpsGameScreen': "{name:'confirm',game:'rps',mode:'demo',opponent:'Computer',stake:0}",
    'FrenziesOnlinePlayersScreen': "{name:'players',game:'rps',mode:'demo'}",
    'FrenziesRankingScreen': "{name:'rankings'}",
    'FrenziesStreakShieldScreen': "{name:'shield'}",
    'FrenziesGetStreakShieldScreen': "{name:'shield'}",
    'FrenziesStreakShieldCheckoutScreen': "{name:'checkout',item:'shield'}",
}
for name, route in entries.items():
    write('src/screens/Frenzies/' + name + '.tsx', "import React from 'react';\nimport FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';\nimport type {LegacyFrenziesProps} from '../../features/frenzies/flow/legacy';\n/** Compatibility entry: one workspace owns every downstream route. */\nexport default function " + name + "({onBack}:LegacyFrenziesProps){return <FrenziesWorkspace onExit={onBack} initialRoute={" + route + "}/>;}\n")
write('src/screens/Frenzies/FrenziesChallengeInboxScreen.tsx', """import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
export type Challenge={id:string;name:string;game:string;createdAt:string;expiresIn:string};
// Compatibility only for the host's explicit DEV banner; not a real invitation.
export const DEMO_CHALLENGES:Challenge[]=[{id:'example-invite-0',name:'Maya (example)',game:'Rock Paper Scissors',createdAt:'Preview',expiresIn:'Example only'}];
export default function FrenziesChallengeInboxScreen({onBack}:{onBack?:()=>void;onAccept?:(c:Challenge)=>void;onDecline?:(c:Challenge)=>void}){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'inbox'}}/>;}
""")
write('src/screens/Frenzies/FrenziesChallengeStatusScreen.tsx', """import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
export default function FrenziesChallengeStatusScreen({onBack,ready=false}:{onBack?:()=>void;ready?:boolean;opponent?:string;game?:string}){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'challenge',id:'example-invite-0',game:'rps',mode:'demo'}} legacyReady={ready}/>;}
""")

model = 'src/features/frenzies/flow/model.ts'
replace(model, 'ReadonlyArray<{id: GameId; name: string; duration: string; description: string}>', 'readonly {id: GameId; name: string; duration: string; description: string}[]')
replace(model, 'ReadonlyArray<{id:string; title:string; detail:string}>', 'readonly {id:string; title:string; detail:string}[]')
replace(model, 'const gross=stake*players, commission=', "const gross=stake*players; if(!Number.isSafeInteger(gross)) throw new Error('Preview amount is too large'); const commission=")
replace(model, 'export type PreviewTournament = {id:string; fee:number;', 'export type PreviewTournament = {id:string; game:GameId; fee:number;')
replace(model, "tournaments:tierFees.map((fee,i)=>({id:`example-tournament-${i}`,fee,joined:29-i*2,entered:false,status:'filling',votes:0,attempts:0,attemptDay:'',round:1})),", "tournaments:games.flatMap(game=>tierFees.map((fee,i)=>({id:`example-${game.id}-tournament-${i}`,game:game.id,fee,joined:29-i*2,entered:false,status:'filling' as const,votes:0,attempts:0,attemptDay:'',round:1}))),")
replace(model, 'if(s.holds[id]) return s;', "if(!id||!Number.isSafeInteger(amount)||amount<0)return issue(s,'Invalid preview stake.');\n  if(s.holds[id]) return {...s,notice:null};")
replace(model, 'return {...s,[field]:s[field]-amount,holds:{...s.holds,[id]:{amount,demo}},notice:null};', "if(amount===0)return {...s,notice:null};\n  return {...s,[field]:s[field]-amount,holds:{...s.holds,[id]:{amount,demo}},notice:null};")
replace(model, "tournaments.some(x=>x.fee===t.fee&&x.status==='filling')", "tournaments.some(x=>x.fee===t.fee&&x.game===t.game&&x.status==='filling')")
replace(model, "if(!t||t.status!=='playing'||a.match.round!==t.round)", "if(!t||!t.entered||t.game!==a.match.game||t.status!=='playing'||a.match.round!==t.round)")
replace(model, "m.round===t.round&&m.status==='playing'", "m.round===t.round&&m.status!=='complete'")
replace(model, 'if(s.matches.some(m=>m.id===a.match.id)) return s;', "if(s.matches.some(m=>m.id===a.match.id)) return s;\n    if(!a.match.id||!games.some(g=>g.id===a.match.game)||!Number.isSafeInteger(a.match.stake)||a.match.stake<0)return issue(s,'Invalid preview match.');")
replace(model, 'const settled:PreviewMatch=', "if(match.game==='rps'&&a.outcome!=='forfeit'&&(!a.player||!a.other||resultFor(a.player,a.other)!==a.outcome))return issue(s,'The example result must match both selected moves.');\n    const settled:PreviewMatch=")
replace(model, "status:(a.outcome==='tie'||a.outcome==='forfeit')&&match.stake>0?'decision':'complete'", "status:((a.outcome==='tie'||a.outcome==='forfeit')&&(match.stake>0||match.mode==='tournament'))?'decision':'complete'")
replace(model, "if(a.outcome==='tie'||(a.outcome==='forfeit'&&match.stake>0)) return next;", "if(settled.status==='decision') return next;")

workspace = 'src/features/frenzies/FrenziesWorkspace.tsx'
replace(workspace, "if(legacyReady)s.challenges[0].status='ready';", "if(legacyReady)s.challenges[0].status='ready';else if(initialRoute.name==='challenge')s.challenges[0].status='accepted';")
replace(workspace, "t=>t.fee===fee&&t.status==='filling'", "t=>t.fee===fee&&t.game==='rps'&&t.status==='filling'")
replace(workspace, 't=>t.fee===fee)', "t=>t.fee===fee&&t.game==='rps')")
replace(workspace, "m.mode==='tournament'&&state.tournaments", "m.mode==='tournament'&&m.game==='rps'&&state.tournaments")
replace(workspace, "key={`${route.name}-${route.id??''}-${route.game??''}`}", "key={`${route.name}-${route.id??''}-${route.game??''}-${route.mode??''}-${route.item??''}`}")

tournament = 'src/features/frenzies/flow/Tournaments.tsx'
replace(tournament, 'useState(Date.now())', 'useState(()=>Date.now())')
replace(tournament, 'state.tournaments.map(t=>', "state.tournaments.filter(t=>t.game===(route.game??'rps')).map(t=>")
replace(tournament, 'game:route.game', 'game:t.game')
replace(tournament, "game:t.game??'rps'", 'game:t.game')

matches = 'src/features/frenzies/flow/Matches.tsx'
replace(matches, "useState(match.status!=='playing')", 'useState(!!match.outcome)')
replace(matches, "(match.status==='playing'?'choosing':'finished')", "(match.status==='playing'?'choosing':match.outcome?'finished':'blocked')")
replace(matches, 'const deadline=useRef(Date.now()+90000);', 'const [initialDeadline]=useState(()=>Date.now()+90000);const deadline=useRef(initialDeadline);')
replace(matches, "useEffect(()=>{active.current=true;return()=>{active.current=false;timers.current.forEach(clearTimeout);};},[]);", "useEffect(()=>{active.current=true;const pending=timers.current;return()=>{active.current=false;pending.forEach(clearTimeout);};},[]);")
replace(matches, '<Copy heading>Both timed out again</Copy>', '<Copy heading>Match paused for a rule decision</Copy>')
replace(matches, 'No settlement is performed. The special-case funds policy needs your decision.', 'No settlement is performed. The interruption or timeout policy needs your decision.')
replace(matches, "onPress={()=>go({name:'decisions',id:'rps-format'})}/></Panel>", "onPress={()=>{dispatch({type:'pause',id:match.id});go({name:'decisions',id:'rps-format'});}}/></Panel>")
replace(matches, "onPress={()=>go({name:'decisions',id:'live-policy'})}/><Button title=\"Return to lobby\"", "onPress={()=>{dispatch({type:'pause',id:match.id});go({name:'decisions',id:'live-policy'});}}/><Button title=\"Return to lobby\"")
replace(matches, "match.mode==='tournament'?go({name:'bracket',id:match.tournamentId,game:match.game,mode:'tournament'},true):go({name:'confirm',game:match.game,mode:match.mode,opponent:match.opponent,stake:match.stake},true);", "if(match.mode==='tournament'){go({name:'bracket',id:match.tournamentId,game:match.game,mode:'tournament'},true);}else{go({name:'confirm',game:match.game,mode:match.mode,opponent:match.opponent,stake:match.stake},true);}")
replace(matches, '<Copy muted>Static artwork placeholder - original hand animation assets pending.</Copy>', "<Copy muted>{match.game==='rps'?'Static artwork placeholder - original hand animation assets pending.':'Approved artwork. Gameplay controls are a flow placeholder.'}</Copy>")

social = 'src/features/frenzies/flow/Social.tsx'
replace(social, 'const you=useRef({y:0,height:0});const viewport=useRef(280);const offset=useRef(0);', 'const [you,setYou]=useState({y:0,height:0});const [viewport,setViewport]=useState(280);const [offset,setOffset]=useState(0);')
replace(social, 'const [visible,setVisible]=useState(false);', '')
replace(social, 'const check=()=>setVisible(you.current.y+you.current.height>offset.current&&you.current.y<offset.current+viewport.current);', 'const visible=you.height>0&&you.y+you.height>offset&&you.y<offset+viewport;')
replace(social, 'onChange={v=>{setSearch(v);setVisible(false);}}', 'onChange={v=>{setSearch(v);setYou({y:0,height:0});}}')
replace(social, 'onLayout={e=>{viewport.current=e.nativeEvent.layout.height;check();}}', 'onLayout={e=>setViewport(e.nativeEvent.layout.height)}')
replace(social, 'onScroll={e=>{offset.current=e.nativeEvent.contentOffset.y;check();}}', 'onScroll={e=>setOffset(e.nativeEvent.contentOffset.y)}')
replace(social, 'onLayout={p.isYou?e=>{you.current=e.nativeEvent.layout;check();}:undefined}', 'onLayout={p.isYou?e=>setYou(e.nativeEvent.layout):undefined}')
replace(social, 'you.current.y-80', 'you.y-80')
replace('src/features/frenzies/flow/context.tsx', 'import React,{createContext,useContext}', 'import {createContext,useContext}')
replace('src/components/frenzies/HeroBanner.tsx', 'fonts.bold', 'fonts.medium')
replace('src/components/frenzies/ThinIcon.tsx', 'Path,Circle,Rect', 'Path,Circle')
replace('src/components/frenzies/FrenziesDock.tsx', 'Array<{name:FrenziesTab;icon?:ThinIconName}>', '{name:FrenziesTab;icon?:ThinIconName}[]')
replace('src/components/frenzies/GradientBox.tsx', 'StyleSheet, View,', 'StyleSheet,')
standalone = 'src/features/frenzies/FrenziesStandaloneEntry.tsx'
replace(standalone, 'import FrenziesHomeScreen from', 'import FrenziesEntry from')
replace(standalone, 'typeof FrenziesHomeScreen', 'typeof FrenziesEntry')
replace(standalone, '<FrenziesHomeScreen ', '<FrenziesEntry ')

sql = """-- Mirror of already-applied ledger entry; no new migration or execution here.
LOCK TABLE public.frenzies_tournaments, public.frenzies_tournament_entries, public.frenzies_tournament_matches IN SHARE ROW EXCLUSIVE MODE;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.frenzies_player_stats, public.frenzies_tournaments, public.frenzies_tournament_entries, public.frenzies_tournament_matches FROM PUBLIC, anon, authenticated;
REVOKE SELECT ON TABLE public.frenzies_player_stats, public.frenzies_tournaments, public.frenzies_tournament_entries, public.frenzies_tournament_matches FROM anon;
REVOKE EXECUTE ON FUNCTION public.frenzies_record_match_result(uuid,boolean), public.frenzies_resolve_match(boolean), public.frenzies_offer_streak_shield(uuid), public.frenzies_buy_streak_shield(), public.frenzies_activate_streak_shield(), public.frenzies_activate_streak_shield(uuid), public.frenzies_join_tournament(text), public.frenzies_ensure_open_tournament(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.frenzies_record_match_result(uuid,boolean), public.frenzies_resolve_match(boolean), public.frenzies_offer_streak_shield(uuid), public.frenzies_buy_streak_shield(), public.frenzies_activate_streak_shield(), public.frenzies_activate_streak_shield(uuid), public.frenzies_join_tournament(text), public.frenzies_ensure_open_tournament(text) TO service_role;
ALTER TABLE public.frenzies_tournaments ALTER COLUMN capacity SET DEFAULT 32;
UPDATE public.frenzies_tournaments t SET capacity=32, updated_at=now()
WHERE t.status='open' AND t.capacity<>32
AND NOT EXISTS (SELECT 1 FROM public.frenzies_tournament_entries e WHERE e.tournament_id=t.id)
AND NOT EXISTS (SELECT 1 FROM public.frenzies_tournament_matches m WHERE m.tournament_id=t.id);
COMMENT ON FUNCTION public.frenzies_record_match_result(uuid,boolean) IS 'Legacy unsafe outcome interface: client execution revoked for Frenzies flow review. Replace with authoritative match-ID settlement before release.';
COMMENT ON FUNCTION public.frenzies_join_tournament(text) IS 'Legacy registration without financial verification: client execution revoked. Preview is memory-only; paid release requires an atomic authorized entry/ledger contract.';
"""
for version in ('20261229114152', '20261229115311'):
    write('supabase/migrations/' + version + '_frenzies_32_player_preview_safety_gate.sql', sql)

write('docs/frenzies/FLOW_PREVIEW.md', """# Frenzies - founder flow review

Connected flow revision: 32-preview-v1

Founder authorization: implement directly with removable placeholders; 32 players replaces
both 16 and 24. Five elimination rounds, 31 matches, unanimous 32/32 early-start vote,
five-minute window, maximum two attempts per tournament per day.

## Safety and scope

All preview gameplay, funds, subscriptions, rankings, contacts and tournament operations
are memory-only and labelled as examples. No real account, Wallet, reward, notification,
provider or competitive-result writes occur. Closing the workspace resets its examples.
Only the existing feature appearance setting persists. Removing labels does not make
this a production service: authoritative adapters and approved rules are still required.

The existing artwork, eight home sections, green/lime identity and compact game cards
are retained. Inter Regular/Medium and 1.5-unit thin functional icon strokes replace
heavy text/icons. Only the orange central Battle icon remains prominent and animated.
Reduced motion and the existing manual feature dark-mode preference are respected.
No new fonts, random artwork, geometric hands, CSS hands or emoji arena hands were added.

## Connected route / action map

- home: View all -> games; three unique cards -> selected lobby; See more -> rankings;
  Shield -> shield; Compete -> tournaments; tier -> chosen instance; Pass -> pass.
- dock: Home / Contacts / Battle / Preview Wallet / Profile are actionable.
- games: RPS, Load Lock Ship and Korido each retain their own game identity.
- lobby: Demo -> practice; Live -> challenges; Tournament -> game-scoped instances.
- practice: virtual refill, computer confirmation, opponents, open Demo challenges, history.
- players: search/filter -> selected opponent -> stake form -> confirmation.
- live: find player, create open challenge, own inbox, open challenge confirmation.
- create: valid example stake -> direct review or open challenge; insufficient funds -> wallet.
- inbox: pending/all filtering -> exact invitation, never a substituted hardcoded opponent.
- challenge: accept/decline, simulated readiness, Open match -> confirmation; seven-day
  open-expiry refunds the simulated hold once; completed records -> history.
- confirm: both participants, mode, stake, gross pool, 10% fee and net payout -> match.
- match: locked choices, correct 1:30 timer, 3/2/1 reveal, result popup, replay confirmation,
  correct mode return, interrupted-match guard and 60-second multiplayer timeout example.
- history / matchDetail: twenty example records plus session results, search and mode/game filters.
- tournaments / tournament: game-scoped tiers, join once, optional Pass ticket, fill32,
  new same-tier instance, example schedule (no countdown while filling), no-show and rounds.
- vote: YES/Not now/expiry; simulated other votes; all32 required; two attempts per example day.
- bracket: 31 expandable match positions, five playable preview rounds, champion or elimination.
- rankings: search, smart pinned personal row only out of view, jump/profile and rules.
- shield: single $0.25 example offer at four wins, checkout, included Pass Shield, activation.
- pass: $3.99 example purchase, benefits, ticket/Shield redemption, explicit unapproved discount.
- checkout / receipt: clearly fake methods, failure/retry/success, no provider request or double charge.
- wallet: separate available/locked example money, Demo credits, spendable points and lifetime points.
- profile: activity, rewards, feature appearance, confirmed reset and outstanding decisions.
- battle: game selection, incoming challenges, tournaments and history.
- decisions: explicit business-rule boundaries, not broken navigation or invented terms.

There are 26 route states, not 26 newly mandatory full-screen files. The eleven legacy
entry files are compatibility adapters to one workspace. Repeated game selection and
redundant Shield sales/package pages are removed from the active journey. Back buttons
and Android back share the internal stack. The outermost back retains the Wantiss caller.

## Removable examples and unresolved requirements

The model owns twenty contacts, twenty history rows, game-specific tournaments, example
rankings and four-win streak. USD balances, ten starting/refill Demo credits, schedules,
UTC example reset boundary, test outcomes and payment methods are fixtures only.
The approved game thumbnail is a static animation placeholder. Final RPS hand movement
requires the original transparent APNG/MOV/frame assets and visual approval. LLS/Korido
outcome buttons illustrate navigation, not completed gameplay.

Paid ties/forfeits and interrupted matches remain unsettled rather than guessing rules.
Founder decisions: RPS match length and ties; rematch acceptance/disconnect; Live min/max,
currency/rounding/cancel cutoff; Demo economy/reward eligibility; scheduling/grace/advance;
presence timeout/reset timezone; unused/protected-win/monthly Shield behavior; Pass discount,
renewal/expiry; ranking metric, repeated streak rewards and redemption; LLS/Korido mechanics;
paid jurisdictions, eligibility and provider approval. Extra $50/$100/$500 tiers remain previews.

## Backend containment already applied

Two identical deployed ledger entries (20261229114152 and 20261229115311) are mirrored,
not reapplied or rewritten. They set six empty open tournaments/default capacity to32,
revoke excessive client table writes/TRUNCATE and unsafe self-reported-result/unpaid-entry/
Shield helper execution. Authenticated reads and RLS remain. No real Wallet funds changed.
This is containment, not a completed secure multiplayer or financial backend.

## Validation

Source/reducer tests, full application typecheck, scoped lint, web export and interaction
checks are required. The workflow uses pipefail so errors cannot hide behind tee. Refer
to the actual run/evidence, not commit messages, for acceptance. Native-device performance,
iOS/Android visual acceptance, full localization, Tiss Admin/CMS publication integration,
real multiplayer and paid settlement remain separate production work. No production-ready
claim is made for the placeholder preview.
""")
readme = ROOT / 'README.md'
note = '\n\n## Frenzies 32-player connected preview - December 29, 2026\n\nFounder-authorized, labelled, memory-only flow review: 26 connected route states, three game lobbies, 32 players/five rounds/31 matches, 32/32 voting, lightweight Inter text, thin surrounding icons and preserved Battle. Real payments and outcome/reward writes remain disabled. See [flow map, removable fixtures and decision boundaries](docs/frenzies/FLOW_PREVIEW.md). Source tests, full typecheck, scoped lint, web export and browser verification are required by the integration workflow. Native-device and production Admin/CMS/multiplayer/payment acceptance are not certified.\n'
readme.write_text(readme.read_text(encoding='utf-8') + note, encoding='utf-8')
print('Materialized connected Frenzies flow. Validation must pass before committing.')
