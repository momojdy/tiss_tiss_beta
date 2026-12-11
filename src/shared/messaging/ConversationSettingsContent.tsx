import React,{useState,type ReactNode} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,View,type ImageSourcePropType} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {conversationPalette,conversationPalette as p,darkConversationPalette} from './ConversationVisuals';
import type {SharedMediaKind,ConversationMediaItem} from './conversationSharing';

const paths={product:'M5 8h14l2 12H3zM8 9V6a4 4 0 0 1 8 0v3',media:'M3 5h15v14H3zM6 16l4-5 3 3 2-2 3 3M12 9h.1M7 2h14v14',pin:'m9 3 12 12-3 1-4-2-4 4-4-4 4-4-2-4zM8 16l-5 5',mute:'M18 8a6 6 0 0 0-10-4M6 8c0 7-3 8-3 9h14M10 21h4M3 3l18 18',bell:'M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9ZM10 21h4',chevron:'m9 6 6 6-6 6',search:'M19 19l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',video:'M3 5h13v14H3zM16 10l5-3v10l-5-3',file:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8',link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2m2 6a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2'} as const;
export function ConversationThinIcon({name,color=p.ink,size=23}:{name:keyof typeof paths;color?:string;size?:number}){
 return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessible={false}><Path d={paths[name]}/></Svg>;
}
export function ConversationActionRow({pinned,muted,onProducts,onMedia,onPin,onMute}:{pinned:boolean;muted:boolean;onProducts:()=>void;onMedia:()=>void;onPin:()=>void;onMute:()=>void}){
 const actions=[{key:'products',label:'Products',icon:'product',run:onProducts,selected:false},{key:'media',label:'Media',icon:'media',run:onMedia,selected:false},{key:'pin',label:pinned?'Unpin':'Pin chat',icon:'pin',run:onPin,selected:pinned},{key:'mute',label:muted?'Unmute':'Mute',icon:muted?'mute':'bell',run:onMute,selected:muted}] as const;
 return <View style={s.actionRow} testID="conversation-settings-actions">{actions.map(a=><Pressable key={a.key} testID={'conversation-action-'+a.key} accessibilityRole="button" accessibilityLabel={a.label} accessibilityState={{selected:a.selected}} onPress={a.run} style={s.action}><View style={[s.iconCircle,a.selected&&s.activeCircle]}><ConversationThinIcon name={a.icon} color={a.selected?p.accent:p.ink}/></View><Text style={[s.label,a.selected&&{color:p.accent}]}>{a.label}</Text></Pressable>)}</View>;
}
export function ConversationSettingsRow({title,onPress,destructive=false,value,disabled=false}:{title:string;onPress:()=>void;destructive?:boolean;value?:string;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={s.row}><Text style={[s.rowTitle,destructive&&{color:'#B33A45'},disabled&&{color:p.muted}]}>{title}</Text>{value?<Text style={s.caption}>{value}</Text>:null}<ConversationThinIcon name="chevron" color={p.muted} size={16}/></Pressable>;
}
const tabs=[['photo','Photos'],['video','Videos'],['file','Files'],['link','Links']] as const;
export type GalleryItem=ConversationMediaItem & {source?:ImageSourcePropType};
export function ConversationGallery({items,products=false,onSelect,renderThumbnail,preview=false,dark=false}:{dark?:boolean;items:readonly GalleryItem[];products?:boolean;onSelect:(item:GalleryItem)=>void;renderThumbnail?:(item:GalleryItem)=>ReactNode;preview?:boolean}){
 const s=dark?darkGalleryStyles:lightGalleryStyles;
 const p=dark?darkConversationPalette:conversationPalette;
 const [tab,setTab]=useState<SharedMediaKind>('photo');
 const kind=products?'product':tab;
 const visible=items.filter(item=>item.kind===kind);
 const grid=kind==='photo'||kind==='video';
 return <View style={s.gallery} testID={products?'conversation-shared-products':'conversation-shared-media'}>
 {!products?<View style={s.tabs}>{tabs.map(([key,label])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:tab===key}} testID={'conversation-media-'+key} onPress={()=>setTab(key)} style={[s.tab,tab===key&&s.activeTab]}><Text style={[s.tabLabel,tab===key&&{color:p.accent}]}>{label}</Text></Pressable>)}</View>:null}
 {preview?<Text style={s.hint}>Design preview · Only items shared in this conversation</Text>:null}
 {kind==='link'?<Text style={s.hint}>Wantiss links only</Text>:null}
 {!visible.length?<View style={s.empty}><ConversationThinIcon name={kind==='product'?'product':kind==='photo'?'media':kind==='file'?'file':kind==='video'?'video':'link'} size={34} color={p.muted}/><Text style={s.rowTitle}>No shared {kind==='product'?'products':tabs.find(x=>x[0]===kind)?.[1].toLowerCase()} yet</Text></View>:<View style={grid?s.grid:s.list}>{visible.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title} onPress={()=>onSelect(item)} style={grid?s.cell:s.item}>
 {grid?<View style={s.tile}>{renderThumbnail?renderThumbnail(item):item.source||item.image?<Image source={item.source??{uri:item.image!}} style={s.photo} resizeMode="cover"/>:<ConversationThinIcon name={kind==='video'?'video':'media'} color={p.muted} size={29}/>}</View>:<><View style={s.smallTile}>{item.image||item.source?<Image source={item.source??{uri:item.image!}} style={s.photo}/>:<ConversationThinIcon name={kind==='product'?'product':kind==='file'?'file':'link'} color={p.muted}/>}</View><View style={s.grow}><Text numberOfLines={2} style={s.rowTitle}>{item.title}</Text>{item.date?<Text style={s.caption}>{item.date}</Text>:null}</View><ConversationThinIcon name="chevron" color={p.muted} size={16}/></>}
 </Pressable>)}</View>}
 </View>;
}
const lightGalleryStyles=StyleSheet.create({actionRow:{flexDirection:'row',backgroundColor:'#FFF',paddingVertical:14,paddingHorizontal:10},action:{flex:1,alignItems:'center',gap:7,minHeight:64},iconCircle:{width:43,height:43,borderRadius:22,backgroundColor:'#F8F4F6',alignItems:'center',justifyContent:'center'},activeCircle:{backgroundColor:p.outgoing},label:{fontSize:11,color:p.ink,fontWeight:'400'},row:{backgroundColor:'#FFF',flexDirection:'row',alignItems:'center',gap:10,minHeight:50,paddingHorizontal:16,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},rowTitle:{flex:1,fontSize:14,lineHeight:20,color:p.ink,fontWeight:'400'},caption:{fontSize:11,color:p.muted,fontWeight:'400'},gallery:{backgroundColor:'#FFF',flexGrow:1},tabs:{flexDirection:'row',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#EDE5E9'},tab:{flex:1,minHeight:43,alignItems:'center',justifyContent:'center',borderBottomWidth:1,borderColor:'transparent'},activeTab:{borderColor:p.accent},tabLabel:{fontSize:13,color:p.muted,fontWeight:'400'},hint:{fontSize:11,color:p.muted,paddingHorizontal:14,paddingVertical:10},empty:{alignItems:'center',justifyContent:'center',paddingVertical:55,gap:12},grid:{flexDirection:'row',flexWrap:'wrap',padding:8},cell:{width:'33.333%',padding:2},tile:{aspectRatio:1,backgroundColor:'#F5F1F3',borderRadius:4,overflow:'hidden',alignItems:'center',justifyContent:'center'},photo:{width:'100%',height:'100%'},list:{paddingHorizontal:12},item:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#EDE5E9'},smallTile:{width:46,height:46,borderRadius:5,backgroundColor:'#F5F1F3',overflow:'hidden',alignItems:'center',justifyContent:'center'},grow:{flex:1,minWidth:0}});

const s=lightGalleryStyles;
const d=darkConversationPalette;
const darkGalleryStyles={...lightGalleryStyles,gallery:{...s.gallery,backgroundColor:d.canvas},tabs:{...s.tabs,borderColor:d.line},activeTab:{...s.activeTab,borderColor:d.accent},tabLabel:{...s.tabLabel,color:d.muted},hint:{...s.hint,color:d.muted},rowTitle:{...s.rowTitle,color:d.ink},caption:{...s.caption,color:d.muted},tile:{...s.tile,backgroundColor:d.incoming},smallTile:{...s.smallTile,backgroundColor:d.incoming},item:{...s.item,borderColor:d.line}};
