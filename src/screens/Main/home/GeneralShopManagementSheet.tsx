import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {useReducedMotion} from '../../../shared/featurePalette/UnreadDot';
import {organizeFollowedShops,readShopFollowGroups,type ShopDirectoryRow,type ShopFollowGroup,type ShopOrganizationAction} from '../../../lib/generalFavs';
import {colors as baseColors} from './discovery/PreviewPrimitives';
import {FollowingPanel} from './discovery/PreviewFollowingActionsSheet';
import {F_INTER} from './homeConstants';

type Props={marketId:string;shop?:ShopDirectoryRow;ids:string[];onClose:()=>void;onSimilar:()=>void;onSpecial:()=>void;onFollow:()=>void;onUnfollow:()=>void;onOrganized:(close:boolean)=>void;onWritingChange:(writing:boolean)=>void};
type Icon=React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export function GeneralShopManagementSheet({marketId,shop,ids,onClose,onSimilar,onSpecial,onFollow,onUnfollow,onOrganized,onWritingChange}:Props){
 const {styles:s,colors:c}=useCommerceTheme(styles,baseColors);
 const reducedMotion=useReducedMotion();
 const [view,setView]=useState<'actions'|'groups'|'note'>(shop?'actions':'groups');
 const [groups,setGroups]=useState<ShopFollowGroup[]>([]),[groupStatus,setGroupStatus]=useState<'loading'|'error'|'ready'>('loading'),[revision,reload]=useState(0);
 const [currentGroup,setCurrentGroup]=useState({id:shop?.group_id??null,name:shop?.group_name??null});
 const [groupChoice,setGroupChoice]=useState<string|null|undefined>(shop?shop.group_id??null:undefined);
 const [creating,setCreating]=useState(false),[groupName,setGroupName]=useState(''),[note,setNote]=useState(shop?.shop_note??''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const writing=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  if(view!=='groups')return;
  const controller=new AbortController();setGroupStatus('loading');
  readShopFollowGroups(marketId,controller.signal).then(rows=>{if(!controller.signal.aborted){setGroups(rows);setGroupStatus('ready');}}).catch(()=>{if(!controller.signal.aborted)setGroupStatus('error');});
  return()=>controller.abort();
 },[marketId,view,revision]);
 const close=()=>{if(!writing.current)onClose();};
 const back=()=>{if(writing.current)return;setError('');setCreating(false);setGroupName('');setGroupChoice(shop?currentGroup.id:undefined);setNote(shop?.shop_note??'');if(shop)setView('actions');else close();};
 const save=async(action:ShopOrganizationAction,group:string|null=null,value:string|null=null)=>{
  if(writing.current)return;writing.current=true;onWritingChange(true);setBusy(true);setError('');
  try{
   await organizeFollowedShops(marketId,action==='delete_group'?[]:ids,action,group,value);
   if(!alive.current)return;
   if(action==='delete_group'){setGroupChoice(old=>old===group?null:old);setCurrentGroup(old=>old.id===group?{id:null,name:null}:old);reload(old=>old+1);onOrganized(false);}
   else onOrganized(true);
  }catch(err){if(alive.current){const msg=err&&typeof err==='object'&&'message' in err?String(err.message):'';setError(msg.includes('GENERAL_SHOP_GROUP_LIMIT')?'You can create up to 50 groups. Delete a group to create another.':msg.includes('GENERAL_FOLLOW_REQUIRED')?'Follow the shop again before organizing it.':'Could not save your changes. Try again.');}}
  finally{writing.current=false;onWritingChange(false);if(alive.current)setBusy(false);}
 };
 const action=(id:string,label:string,icon:Icon,onPress:()=>void,detail?:string,tint:string=c.ink)=><Pressable testID={'favs-shop-action-'+id} accessibilityRole="button" disabled={busy} onPress={onPress} style={s.action}><MaterialCommunityIcons name={icon} size={25} color={tint}/><View style={s.grow}><Text style={[s.actionText,{color:tint}]}>{label}</Text>{detail?<Text numberOfLines={1} style={s.secondary}>{detail}</Text>:null}</View>{id==='group'||id==='note'||id==='similar'?<MaterialCommunityIcons name="chevron-right" size={19} color={c.muted}/>:null}</Pressable>;
 const button=(label:string,fn:()=>void,disabled=false,secondary=false)=><Pressable accessibilityRole="button" disabled={disabled||busy} onPress={fn} style={[secondary?s.cancel:s.save,(disabled||busy)&&{opacity:.5}]}>{busy&&!secondary?<ActivityIndicator color="#fff"/>:<Text style={secondary?s.cancelText:s.saveText}>{label}</Text>}</Pressable>;
 const title=view==='actions'?'Manage shop':view==='groups'?'Set group':'Shop note';
 return <FollowingPanel inline title={title} onClose={close} reducedMotion={reducedMotion} testID={view==='actions'?'favs-shop-management':view==='groups'?'favs-shop-groups':'favs-shop-note'}>
  <ScrollView bounces={false} keyboardShouldPersistTaps="handled" style={s.scroll} contentContainerStyle={s.content}>
   {shop?<Text numberOfLines={2} style={s.shopName}>{shop.name}</Text>:<Text style={s.shopName}>{ids.length} selected {ids.length===1?'shop':'shops'}</Text>}
   {view==='actions'&&shop?<>
    {shop.available?action('similar','Find similar shops','magnify',onSimilar):null}
    {shop.followed_at?<>
     {action('group','Set group','account-group-outline',()=>setView('groups'),currentGroup.name??undefined)}
     {action('special',shop.special?'Remove special follow':'Special follow',shop.special?'heart-circle':'heart-circle-outline',onSpecial,undefined,shop.special?c.accent:c.ink)}
     {action('unfollow','Unfollow','heart-minus-outline',onUnfollow,undefined,c.accent)}
     {action('note','Shop note','pencil-outline',()=>setView('note'),shop.shop_note??undefined)}
    </>:action('follow','Follow shop','heart-plus-outline',onFollow)}
   </>:null}
   {view==='groups'?<>
    {groupStatus==='loading'?<ActivityIndicator color={c.accent} style={{padding:20}}/>:groupStatus==='error'?button('Retry loading groups',()=>reload(v=>v+1),false,true):<>
     <Pressable accessibilityRole="radio" disabled={busy} accessibilityState={{selected:!creating&&groupChoice===null}} onPress={()=>{setCreating(false);setGroupChoice(null);}} style={s.action}><MaterialCommunityIcons name={!creating&&groupChoice===null?'radiobox-marked':'radiobox-blank'} size={23} color={c.accent}/><Text style={[s.actionText,s.grow]}>No group</Text></Pressable>
     {groups.map(group=><View key={group.id} style={s.groupRow}><Pressable accessibilityRole="radio" disabled={busy} accessibilityState={{selected:!creating&&groupChoice===group.id}} onPress={()=>{setCreating(false);setGroupChoice(group.id);}} style={s.groupSelect}><MaterialCommunityIcons name={!creating&&groupChoice===group.id?'radiobox-marked':'radiobox-blank'} size={23} color={c.accent}/><View style={s.grow}><Text style={s.actionText} numberOfLines={1}>{group.name}</Text><Text style={s.secondary}>{group.shop_count} {group.shop_count===1?'shop':'shops'}</Text></View></Pressable><Pressable accessibilityRole="button" accessibilityLabel={'Delete '+group.name+' group'} disabled={busy} style={s.delete} onPress={()=>Alert.alert('Delete group?',group.name+' will be removed. Shops remain followed and their notes are kept.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void save('delete_group',group.id)}])}><MaterialCommunityIcons name="trash-can-outline" color={c.muted} size={20}/></Pressable></View>)}
     {action('create','Create a group','plus-circle-outline',()=>{setCreating(true);setGroupChoice(undefined);})}
     {creating?<TextInput autoFocus accessibilityLabel="Group name" placeholder="Group name" placeholderTextColor={c.muted} maxLength={40} editable={!busy} value={groupName} onChangeText={setGroupName} style={s.input}/>:null}
    </>}
   </>:null}
   {view==='note'?<><Text style={s.secondary}>Only you can see this note.</Text><TextInput accessibilityLabel="Private shop note" value={note} onChangeText={setNote} maxLength={160} editable={!busy} multiline placeholder="Add a note" placeholderTextColor={c.muted} style={[s.input,s.note]}/><Text style={[s.secondary,{textAlign:'right'}]}>{note.length}/160</Text></>:null}
   {error?<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>:null}
  </ScrollView>
  <View style={s.footer}>
   {view==='groups'?button('Set group',()=>void save(creating?'create_assign':'assign',creating?null:groupChoice??null,creating?groupName:null),groupStatus!=='ready'||(creating?!groupName.trim():groupChoice===undefined)):null}
   {view==='note'?button('Save note',()=>void save('note',null,note)):null}
   {button(view==='actions'||!shop?'Cancel':'Back',view==='actions'||!shop?close:back,false,true)}
  </View>
 </FollowingPanel>;
}

const styles=StyleSheet.create({
 scroll:{maxHeight:390},content:{paddingHorizontal:20,paddingBottom:12},
 shopName:{fontFamily:F_INTER,fontSize:14,fontWeight:'400',color:baseColors.muted,paddingVertical:12},
 action:{minHeight:62,flexDirection:'row',alignItems:'center',gap:14,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:baseColors.line,paddingVertical:10},
 grow:{flex:1,minWidth:0},actionText:{fontFamily:F_INTER,fontSize:15,fontWeight:'400',color:baseColors.ink},secondary:{fontFamily:F_INTER,fontSize:12,fontWeight:'400',lineHeight:18,color:baseColors.muted},
 groupRow:{flexDirection:'row',alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:baseColors.line},groupSelect:{flex:1,minHeight:54,flexDirection:'row',alignItems:'center',gap:12,paddingVertical:6},delete:{padding:12},
 input:{backgroundColor:baseColors.soft,borderRadius:10,minHeight:48,paddingHorizontal:13,paddingVertical:12,fontFamily:F_INTER,fontSize:15,fontWeight:'400',color:baseColors.ink,marginTop:10},
 note:{minHeight:110,textAlignVertical:'top'},error:{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:baseColors.accent,paddingTop:12},
 footer:{paddingHorizontal:20,paddingTop:12,gap:9},save:{backgroundColor:baseColors.accent,minHeight:48,borderRadius:10,alignItems:'center',justifyContent:'center'},saveText:{fontFamily:F_INTER,fontSize:15,fontWeight:'400',color:'#fff'},cancel:{backgroundColor:baseColors.soft,minHeight:48,borderRadius:10,alignItems:'center',justifyContent:'center'},cancelText:{fontFamily:F_INTER,fontSize:15,fontWeight:'400',color:baseColors.ink}
});
