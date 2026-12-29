/** Retains approved game-card artwork positions and the eight home sections.
 * All displayed figures belong to the labelled, isolated founder flow preview.
 */
import React, {useRef, useState} from 'react';
import {Image, type ImageSourcePropType, Pressable, ScrollView, StyleSheet, Text, View, type NativeSyntheticEvent, type NativeScrollEvent, type LayoutChangeEvent} from 'react-native';
import {StatusBar} from 'expo-status-bar';
import {colors, sizes, tournamentTiers, type TournamentTierKey} from '../../theme/frenziesTheme';
import {fonts} from '../../theme/frenziesFonts';
import {assets, gameImageFit} from '../../theme/frenziesAssets';
import GradientBox from '../../components/frenzies/GradientBox';
import FrenziesHeader from '../../components/frenzies/FrenziesHeader';
import HeroBanner from '../../components/frenzies/HeroBanner';
import FrenziesDock, {type FrenziesTab} from '../../components/frenzies/FrenziesDock';
import ThinIcon from '../../components/frenzies/ThinIcon';
import {PreviewLabel} from '../../features/frenzies/flow/Ui';
import {useFrenziesTheme} from '../../features/frenzies/flow/useTheme';
import {TOURNAMENT_PLAYERS,tierFees,tierKeys,money} from '../../features/frenzies/flow/model';
const tx=(size:number,family:string,color:string=colors.textPrimary)=>({fontFamily:family,fontSize:size,lineHeight:size*1.21,color,includeFontPadding:false});
export type RankEntry={rank:number;name:string;wins:number;photoUrl?:string;isYou?:boolean;isTop?:boolean};
export type HomePreviewData={points:number;streak:number;shieldOwned:boolean;shieldActive:boolean;rankings:RankEntry[];tournaments:{key:TournamentTierKey;joined:number;active:number}[]};
export type HomeHandlers={onBack:()=>void;onPlayGame:(gameId:string)=>void;onOpenTier:(tier:TournamentTierKey)=>void;onGetPass:()=>void;onOpenRankings:()=>void;onOpenStreakShield:()=>void;onViewAll:()=>void;onCompete:()=>void;onTab:(tab:FrenziesTab)=>void;previewData:HomePreviewData};
function SectionHeader({title,link,onPress}:{title:string;link:string;onPress:()=>void}){
 const {colors}=useFrenziesTheme();
 return <View style={styles.sectionRow}><Text style={[tx(17,fonts.medium,colors.textPrimary),{marginLeft:18}]}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel={link} hitSlop={6} onPress={onPress} style={styles.sectionLink}><Text style={tx(13,fonts.regular,colors.textSecondary)}>{link}</Text><ThinIcon name="next" size={20} color={colors.textSecondary}/></Pressable></View>;
}
type GameCfg = {
  id: string;
  gameKey: string;
  image: ImageSourcePropType;
  fit: { width: number; height: number; resizeMode: 'cover' | 'contain'; radius: number };
  title: string;
  subtitle: string;
  duration: string;
  badgeBg: string;
  durBg: string;
  badgeLeft: number;
  durRight: number;
  titleTop: number;
  titleColor: string;
  subTop: number;
  subColor: string;
  textOpacity: number;
  btnLabel: string;
  btnTop: number;
  btnLeft: number;
  btnBg: string;
  btnText: string;
};

const rps = (id: string, edge: number, duration: string): GameCfg => ({
  id,
  gameKey: 'rps',
  image: assets.rps,
  fit: gameImageFit.rps,
  title: 'Rock Paper\nScissors',
  subtitle: 'Familiar player',
  duration,
  badgeBg: colors.gameCard.badgeRps,
  durBg: colors.gameCard.badgeRpsTime,
  badgeLeft: edge,
  durRight: edge,
  titleTop: 101.85,
  titleColor: colors.textDark,
  subTop: 138.05,
  subColor: colors.white,
  textOpacity: 0.85,
  btnLabel: 'Play',
  btnTop: 159,
  btnLeft: 12.5,
  btnBg: colors.gameCard.playBg,
  btnText: colors.gameCard.playText,
});

const GAMES: GameCfg[] = [
  rps('rps-1', 6, '2min'),
  {
    id: 'lls',
    gameKey: 'lls',
    image: assets.lls,
    fit: gameImageFit.lls,
    title: 'Load Lock Ship',
    subtitle: 'Race to load your cargo\nand ship it',
    duration: '4min',
    badgeBg: colors.gameCard.badgeRps,
    durBg: colors.gameCard.badgeRpsTime,
    badgeLeft: 6,
    durRight: 6,
    titleTop: 103.4,
    titleColor: colors.white,
    subTop: 123.6,
    subColor: colors.white,
    textOpacity: 1,
    btnLabel: 'Challenge',
    btnTop: 157,
    btnLeft: 12.375,
    btnBg: colors.gameCard.challengeBg,
    btnText: colors.gameCard.challengeText,
  },
  {
    id: 'korido',
    gameKey: 'korido',
    image: assets.korido,
    fit: gameImageFit.korido,
    title: 'Koridò',
    subtitle: 'Avoid the barricades',
    duration: '7min',
    badgeBg: colors.gameCard.badgeKorido,
    durBg: colors.gameCard.badgeKoridoTime,
    badgeLeft: 4,
    durRight: 4,
    titleTop: 116.4,
    titleColor: colors.black,
    subTop: 135.55,
    subColor: colors.black,
    textOpacity: 0.85,
    btnLabel: 'Play',
    btnTop: 159,
    btnLeft: 12.5,
    btnBg: colors.gameCard.playBg,
    btnText: colors.gameCard.playText,
  },
];

function GameCard({ g, onPlay }: { g: GameCfg; onPlay: (gameId: string) => void }) {
  const {colors} = useFrenziesTheme();
  return (
    <View style={[styles.gameCard, g.gameKey === 'korido' && styles.koridoGameCard]}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: g.fit.width,
          height: g.fit.height,
          borderRadius: g.fit.radius,
          overflow: 'hidden',
        }}
      >
        <Image source={g.image} style={{ width: '100%', height: '100%' }} resizeMode={g.fit.resizeMode} />
      </View>
      <View style={[styles.badge, { left: g.badgeLeft, backgroundColor: g.badgeBg }]}>
        <Text style={tx(10, fonts.medium)}>PvP</Text>
      </View>
      <View style={[styles.badge, styles.durBadge, { right: g.durRight, backgroundColor: g.durBg }]}>
        <ThinIcon name="clock" size={11} color={colors.textPrimary} />
        <Text style={[tx(8, fonts.regular), { paddingTop: 2, paddingRight: 2, paddingBottom: 1 }]}>{g.duration}</Text>
      </View>
      <Text style={[tx(15, fonts.medium, g.titleColor), { position: 'absolute', left: 4, top: g.titleTop, opacity: g.textOpacity }]}>{g.title}</Text>
      <Text style={[tx(11.5, fonts.regular, g.subColor), { position: 'absolute', left: 4, top: g.subTop, opacity: g.textOpacity }]}>{g.subtitle}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Play ${g.title.replace(/\n/g, " ")}`} hitSlop={{top:6,bottom:6}} onPress={() => onPlay(g.gameKey)} style={[styles.gameBtn, { top: g.btnTop, left: g.btnLeft, backgroundColor: g.btnBg }]}>
        <Text style={tx(16, fonts.medium, g.btnText)}>{g.btnLabel}</Text>
      </Pressable>
    </View>
  );
}


function StreakCard({data,onOpen}:{data:HomePreviewData;onOpen:()=>void}){
 const streak=Math.max(0,data.streak),remaining=Math.max(0,5-streak);
 return <View style={{paddingHorizontal:18,paddingTop:20}}><GradientBox gradient={colors.streak.gradient} style={{borderRadius:20,minHeight:150,padding:15,gap:12}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:11}}><View style={styles.flameBadge}><ThinIcon name="fire" size={20} color={colors.textPrimary}/></View><View style={{flex:1,gap:4}}><Text style={tx(16,fonts.medium)}>{streak} win streak</Text><Text style={tx(11.5,fonts.regular)}>{remaining?`${remaining} more win${remaining===1?'':'s'} to earn 100 Frenzies Points`:'Example milestone reached'}</Text></View></View>
  <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${Math.min(streak/5,1)*100}%`}]}/></View>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}><ThinIcon name="shield" size={19}/><Text style={[tx(11,fonts.regular),{flex:1}]}>{data.shieldActive?'Example Shield selected':data.shieldOwned?'Example Shield ready':'Protect your winning streak'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Streak Shield" hitSlop={6} onPress={onOpen} style={styles.shieldPill}><Text style={tx(11,fonts.medium)}>Streak Shield</Text></Pressable></View>
 </GradientBox></View>;
}
function RankRow({entry}:{entry:RankEntry}){
 const {colors}=useFrenziesTheme(),r=colors.rankings;
 return <><Text style={[tx(13,fonts.medium,entry.isTop?r.rankTop:r.rankMuted),{width:24,textAlign:'center'}]}>{entry.rank}</Text><View style={{width:37,height:37,borderRadius:19,borderWidth:entry.isYou?1.5:0,borderColor:r.youRing,alignItems:'center',justifyContent:'center'}}><View style={{width:30,height:30,borderRadius:15,overflow:'hidden',backgroundColor:r.avatarBg,alignItems:'center',justifyContent:'center'}}>{entry.photoUrl?<Image source={{uri:entry.photoUrl}} style={{width:30,height:30}}/>:<ThinIcon name="profile" size={17} color={r.avatarText}/>}</View></View><Text numberOfLines={1} style={[tx(13,fonts.medium,r.text),{flex:1}]}>{entry.name}</Text><View style={{flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:8,paddingVertical:4,borderRadius:16,backgroundColor:r.flamePillBg}}><ThinIcon name="fire" size={13} color={r.flamePillText}/><Text style={tx(11.5,fonts.medium,r.flamePillText)}>{entry.wins}</Text></View></>;
}
function RankingsCard({entries}:{entries:RankEntry[]}){
 const {colors}=useFrenziesTheme(),r=colors.rankings;const own=entries.find(e=>e.isYou);const list=useRef<ScrollView>(null);
 const [layout,setLayout]=useState({y:0,height:0,viewport:198,offset:0});
 const pinned=!!own&&layout.height>0&&(layout.y+layout.height<=layout.offset||layout.y>=layout.offset+layout.viewport);
 const onScroll=(event:NativeSyntheticEvent<NativeScrollEvent>)=>{const offset=event.nativeEvent.contentOffset.y;setLayout(old=>({...old,offset}));};
 const measureYou=(event:LayoutChangeEvent)=>{const {y,height}=event.nativeEvent.layout;setLayout(old=>({...old,y,height}));};
 return <View style={{marginHorizontal:10,marginTop:13,height:200,borderWidth:0.5,borderColor:r.cardBorder,borderRadius:20,overflow:'hidden',backgroundColor:r.cardBg}}>
  <ScrollView ref={list} nestedScrollEnabled showsVerticalScrollIndicator onLayout={e=>{const viewport=e.nativeEvent.layout.height;setLayout(old=>({...old,viewport}));}} onScroll={onScroll} scrollEventThrottle={64} contentContainerStyle={{paddingHorizontal:14,paddingVertical:4}}>{entries.map((entry,i)=><View key={entry.rank} onLayout={entry.isYou?measureYou:undefined} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:i===entries.length-1?0:0.5,borderBottomColor:r.rowBorder,backgroundColor:entry.isYou?r.youTint:'transparent'}}><RankRow entry={entry}/></View>)}{!entries.length&&<Text style={[tx(13,fonts.regular,colors.textSecondary),{padding:20}]}>Be the first to climb the leaderboard.</Text>}</ScrollView>
  {pinned&&own&&<Pressable accessibilityRole="button" accessibilityLabel="Jump to your ranking" onPress={()=>list.current?.scrollTo({y:Math.max(0,layout.y-60),animated:true})} style={{position:'absolute',left:0,right:0,bottom:0,flexDirection:'row',gap:10,alignItems:'center',padding:12,backgroundColor:r.cardBg,borderTopWidth:0.5,borderTopColor:r.cardBorder}}><RankRow entry={own}/></Pressable>}
 </View>;
}
function TournamentCard({tier,index,data,onOpen}:{tier:TournamentTierKey;index:number;data:HomePreviewData;onOpen:(tier:TournamentTierKey)=>void}){
 const th=tournamentTiers[tier],row=data.tournaments.find(t=>t.key===tier),fee=tierFees[index];const joined=Math.min(TOURNAMENT_PLAYERS,Math.max(0,row?.joined??0)),active=row?.active??0;
 return <Pressable accessibilityRole="button" accessibilityLabel={`Open ${money(fee)} tournament`} onPress={()=>onOpen(tier)} style={({pressed})=>({marginLeft:index===0?18:15,opacity:pressed?0.7:1})}><GradientBox gradient={th.gradient} style={{width:150,minHeight:170,borderRadius:20,overflow:'hidden',padding:10,gap:3}}>
  <Text style={tx(14,fonts.medium,th.text)}>{tier==='ultimate'?'ULTIMATE':'Entry fee'}</Text><Text style={tx(16,fonts.medium,th.text)}>{money(fee)}</Text><Text style={[tx(14,fonts.regular,th.text),{marginTop:8}]}>Prize pool</Text><Text style={tx(15,fonts.medium,th.text)}>{money(fee*TOURNAMENT_PLAYERS)}</Text>
  <View style={{minHeight:19,marginTop:4}}>{active>0&&<Text style={tx(11,fonts.regular,th.text)}>{active} {active===1?'match':'matches'} in progress</Text>}</View><Text style={tx(11.5,fonts.medium,th.text)}>{joined}/{TOURNAMENT_PLAYERS} joined</Text><View style={{height:6,borderRadius:5,backgroundColor:th.track,overflow:'hidden',marginTop:3}}><View style={{height:6,width:`${joined/TOURNAMENT_PLAYERS*100}%`,backgroundColor:th.text,borderRadius:5}}/></View>
  <View pointerEvents="none" style={{position:'absolute',top:0,right:0,width:60,height:60,borderBottomLeftRadius:32,backgroundColor:colors.white,opacity:th.shapeOpacity}}/>
 </GradientBox></Pressable>;
}
function PassCard({onOpen}:{onOpen:()=>void}){
 const {colors}=useFrenziesTheme(),p=colors.pass;
 return <View style={{paddingHorizontal:18,paddingTop:20}}><View style={{borderRadius:20,borderWidth:0.5,borderColor:p.border,backgroundColor:p.bg,padding:16,gap:12}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}><View style={{flexDirection:'row',gap:8,alignItems:'center'}}><ThinIcon name="diamond" size={16} color={colors.textPrimary}/><Text style={tx(14.5,fonts.medium,colors.textPrimary)}>Frenzies Pass</Text></View><Text style={tx(14,fonts.medium,colors.textPrimary)}>$3.99<Text style={tx(11,fonts.regular,colors.textSecondary)}> /mo</Text></Text></View>
  <View style={{flexDirection:'row',flexWrap:'wrap'}}>{['1 free $1 tournament ticket','1 tournament discount','1 Streak Shield','20 Frenzies Points'].map(b=><Text key={b} style={[tx(11.5,fonts.regular,colors.textSecondary),{width:'50%',paddingRight:10,marginBottom:8}]}>{b}</Text>)}</View><Pressable accessibilityRole="button" accessibilityLabel="Get Frenzies Pass" onPress={onOpen} style={({pressed})=>({minHeight:44,borderRadius:12,padding:12,alignItems:'center',backgroundColor:p.cta,opacity:pressed?0.7:1})}><Text style={tx(13,fonts.medium,p.ctaText)}>Get Frenzies Pass</Text></Pressable>
 </View></View>;
}
export function FrenziesHomeScreen({previewData,onBack,onPlayGame,onOpenTier,onGetPass,onOpenRankings,onOpenStreakShield,onViewAll,onCompete,onTab}:HomeHandlers){
 const {colors,dark}=useFrenziesTheme();
 return <View testID="frenzies-flow-home" style={{flex:1,backgroundColor:colors.pageBg}}><StatusBar style={dark?'light':'dark'}/><FrenziesHeader points={previewData.points} onBack={onBack}/><PreviewLabel/><ScrollView showsVerticalScrollIndicator contentContainerStyle={{paddingBottom:116}}><HeroBanner/>
  <View style={{paddingTop:18}}><SectionHeader title="Play now" link="View all" onPress={onViewAll}/></View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingRight:18}}>{GAMES.map(g=><GameCard key={g.id} g={g} onPlay={onPlayGame}/>)}</ScrollView>
  <StreakCard data={previewData} onOpen={onOpenStreakShield}/><View style={{paddingTop:18}}><SectionHeader title="Rankings" link="See more" onPress={onOpenRankings}/></View><RankingsCard entries={previewData.rankings}/><View style={{paddingTop:18}}><SectionHeader title="Tournaments" link="Compete" onPress={onCompete}/></View><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginTop:8}} contentContainerStyle={{paddingRight:18}}>{tierKeys.map((tier,index)=><TournamentCard key={tier} tier={tier} index={index} data={previewData} onOpen={onOpenTier}/>)}</ScrollView><PassCard onOpen={onGetPass}/>
 </ScrollView><FrenziesDock active="Home" onSelect={onTab}/></View>;
}
const styles=StyleSheet.create({
 sectionRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},sectionLink:{flexDirection:'row',alignItems:'center',marginRight:12,minHeight:44},
 gameCard:{width:sizes.gameCard.width,height:sizes.gameCard.height,marginLeft:sizes.gameCard.gap,marginTop:10,backgroundColor:colors.white,borderRadius:20},koridoGameCard:{borderWidth:0.5,borderColor:colors.rankings.cardBorder,borderRadius:20},
 badge:{position:'absolute',top:6,width:30,height:15,borderRadius:5,alignItems:'center',justifyContent:'center'},durBadge:{flexDirection:'row',justifyContent:'flex-start'},gameBtn:{position:'absolute',width:125,height:30,borderRadius:8,alignItems:'center',justifyContent:'center',opacity:0.9},
 flameBadge:{width:34,height:34,borderRadius:11,backgroundColor:colors.streak.flameBadgeBg,alignItems:'center',justifyContent:'center'},progressTrack:{height:10,borderRadius:4,backgroundColor:colors.streak.progressTrack,overflow:'hidden'},progressFill:{height:'100%',borderRadius:4,backgroundColor:colors.streak.progressFill},shieldPill:{minWidth:100,minHeight:32,paddingHorizontal:10,borderRadius:18,backgroundColor:colors.streak.shieldPill,alignItems:'center',justifyContent:'center'},
});
