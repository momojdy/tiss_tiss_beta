import React,{useState} from 'react';
import {Image,Pressable,ScrollView,StyleSheet,Text,TextInput,View,ActivityIndicator} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import type {ConversationContact} from './conversationContacts';
export function ContactCard({contact}:{contact:ConversationContact}){
 return <View style={s.row}>{contact.avatar?<Image source={{uri:contact.avatar}} style={s.avatar}/>:<View style={s.avatar}><Text style={s.initial}>{contact.name.charAt(0).toUpperCase()}</Text></View>}<View style={s.grow}><Text numberOfLines={1} style={s.name}>{contact.name}</Text><Text style={s.caption}>Wantiss contact card</Text></View><Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="#827783" strokeWidth={1.25} strokeLinecap="round"><Path d="m9 6 6 6-6 6"/></Svg></View>;
}
export function ConversationContactPicker({friends,loading=false,error='',onRetry,onSelect,disabled=false}:{friends:readonly ConversationContact[];loading?:boolean;error?:string;onRetry?:()=>void;onSelect:(id:string)=>void;disabled?:boolean}){
 const [query,setQuery]=useState('');
 const filtered=friends.filter(friend=>friend.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 return <View style={s.picker} testID="wantiss-contact-card-picker"><TextInput value={query} onChangeText={setQuery} accessibilityLabel="Search Wantiss friends" placeholder="Search Wantiss friends" placeholderTextColor="#827783" style={s.search}/>
 <Text style={s.caption}>Only your accepted Wantiss friends can be shared.</Text>
 {loading?<ActivityIndicator color="#BF008E"/>:error?<View style={s.empty}><Text style={s.caption}>{error}</Text>{onRetry?<Pressable onPress={onRetry}><Text style={s.initial}>Try again</Text></Pressable>:null}</View>:<ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.list}>{filtered.length?filtered.map(friend=><Pressable key={friend.id} accessibilityRole="button" accessibilityLabel={'Share '+friend.name} disabled={disabled} onPress={()=>onSelect(friend.id)}><ContactCard contact={friend}/></Pressable>):<View style={s.empty}><Text style={s.caption}>{query.trim()?'No matching friends':'No Wantiss friends yet'}</Text></View>}</ScrollView>}</View>;
}
const s=StyleSheet.create({picker:{flex:1,minHeight:120,paddingHorizontal:14,gap:10},search:{height:36,borderRadius:7,backgroundColor:'#F6F0F3',paddingHorizontal:12,color:'#302631',fontSize:13},caption:{color:'#827783',fontSize:11,lineHeight:16,fontWeight:'400'},list:{paddingBottom:8},row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#EDE5E9'},avatar:{width:37,height:37,borderRadius:18.5,backgroundColor:'#FBE8EF',justifyContent:'center',alignItems:'center'},initial:{fontSize:14,color:'#BF008E',fontWeight:'500'},name:{fontSize:14,color:'#302631',fontWeight:'400'},grow:{flex:1,minWidth:0},empty:{alignItems:'center',paddingVertical:28,gap:8}});
