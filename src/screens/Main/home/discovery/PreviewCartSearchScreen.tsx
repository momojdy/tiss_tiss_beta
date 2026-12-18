import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useEffect,useRef,useState} from 'react';
import {Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PREVIEW_CATEGORIES,PREVIEW_PRODUCTS,selectPreviewProducts} from './previewCatalog';
import {colors,PreviewImage} from './PreviewPrimitives';
import {CartAction,CartButton,CartHeader,CartIcon,CartIconButton,CartSheet,CartText,cartUI as lightCartUI} from './PreviewCartControls';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import type {PreviewProduct} from './previewTypes';

/** Cart-origin search only. The Home search and its approved layout are unchanged.
 * Picture selection is a local catalogue reference, not image recognition.
 * Voice entry uses the device keyboard's own dictation, not a recording service. */
export function PreviewCartSearchScreen({history,onSearch,onBack,catalogue}:{history:readonly string[];onSearch:(query:string)=>void;onBack:()=>void;
 catalogue?:{products:readonly PreviewProduct[];cover:(id:string,style:React.ComponentProps<typeof PreviewImage>['style'])=>React.ReactNode}}){
 const {styles:s,colors}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const insets=useSafeAreaInsets();
 const input=useRef<TextInput>(null);
 const [query,setQuery]=useState('');
 const [loading,setLoading]=useState(true);
 const [mode,setMode]=useState<'picture'|'voice'|null>(null);
 const [hidden,setHidden]=useState(false);
 const [voiceDraft,setVoiceDraft]=useState('');
 const trimmed=query.trim();
 const categories=catalogue?[...new Set(catalogue.products.map(product=>product.category))]:PREVIEW_CATEGORIES;
 const products=catalogue?.products??PREVIEW_PRODUCTS;
 const suggestions=trimmed?[...new Set([...categories,...products.map(product=>product.title)])].filter(value=>value.toLowerCase().includes(trimmed.toLowerCase())).slice(0,8):[];
 const discovery=products.slice(0,16);
 const photo=(product:PreviewProduct,style:React.ComponentProps<typeof PreviewImage>['style'])=>
  catalogue?catalogue.cover(product.id,style):<PreviewImage source={product.images[0]} style={style}/>;
 useEffect(()=>{const timer=setTimeout(()=>setLoading(false),240);return()=>clearTimeout(timer);},[]);
 const dismiss=()=>{Keyboard.dismiss();setMode(null);};
 usePreviewOverlayBack(()=>{if(!mode)return false;dismiss();return true;});
 const submit=(value:string)=>{const next=value.trim().slice(0,120);if(!next){input.current?.focus();return;}setQuery(next);dismiss();onSearch(next);};
 return <View style={u.screen} testID="preview-cart-search-screen">
  <KeyboardAvoidingView style={u.flex} behavior={Platform.OS==='ios'?'padding':undefined}>
   <View style={s.header}>
    <CartIconButton name="back" label="Back" onPress={()=>{Keyboard.dismiss();onBack();}} size={20}/>
    <View style={s.field}><TextInput ref={input} testID="preview-cart-search-input" value={query} onChangeText={setQuery} autoFocus returnKeyType="search" onSubmitEditing={()=>submit(query)} maxLength={120} placeholder="Search products" placeholderTextColor={colors.muted} accessibilityLabel="Search products" style={s.input}/>
     {query?<CartIconButton name="close" label="Clear search" size={14} onPress={()=>setQuery('')}/>:null}
     <CartIconButton name="camera" label="Search by picture" size={17} testID="preview-cart-picture-search" disabled={!discovery.length} onPress={()=>{Keyboard.dismiss();setMode('picture');}}/>
    </View>
    <CartButton label="Search" onPress={()=>submit(query)}/>
   </View>
   <ScrollView style={u.flex} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
    {trimmed?<><Pressable accessibilityRole="button" onPress={()=>submit(query)} style={s.suggestion}><CartIcon name="search" color={colors.muted} size={16}/><View style={u.flex}><CartText>Search for “{trimmed}”</CartText>{!catalogue?<CartText style={u.hint}>{selectPreviewProducts({query:trimmed}).length} results</CartText>:null}</View><CartIcon name="next" size={13}/></Pressable>{suggestions.map(value=><Pressable key={value} accessibilityRole="button" onPress={()=>submit(value)} style={s.suggestion}><CartIcon name="search" size={15} color={colors.muted}/><CartText style={{flex:1}} lines={2}>{value}</CartText><CartIcon name="next" size={13}/></Pressable>)}</>:<>
     {history.length>0?<><CartText>Recent searches</CartText><View style={s.chips}>{history.slice(0,8).map(value=><Pressable key={value} accessibilityRole="button" onPress={()=>submit(value)} style={s.chip}><CartText style={u.hint} lines={1}>{value}</CartText></Pressable>)}</View></>:null}
     <CartText>Categories</CartText><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>{categories.filter(value=>!/^all/i.test(value)).map(value=><Pressable key={value} accessibilityRole="button" onPress={()=>submit(value)} style={s.chip}><CartText style={u.hint}>{value}</CartText></Pressable>)}</ScrollView>
     <View style={u.between}><CartText>Discover</CartText><CartAction label={hidden?'Show':'Hide'} onPress={()=>setHidden(value=>!value)}/></View>
     {!hidden?<View style={s.grid}>{loading&&!catalogue?discovery.slice(0,8).map(product=><View key={product.id} style={[s.tile,{minHeight:64}]}><View style={s.placeholder}/><View style={[s.placeholder,{width:'48%',height:12}]}/></View>):discovery.map(product=><Pressable key={product.id} accessibilityRole="button" onPress={()=>submit(product.title)} style={s.tile}>{photo(product,s.photo)}<CartText style={{flex:1,fontSize:11}} lines={2}>{product.title}</CartText></Pressable>)}</View>:null}
    </>}
   </ScrollView>
   <View style={[s.voiceBar,{paddingBottom:Math.max(insets.bottom,9)}]}><Pressable accessibilityRole="button" testID="preview-cart-voice-search" onPress={()=>{Keyboard.dismiss();setVoiceDraft(query);setMode('voice');}} style={s.voice}><CartIcon name="mic" size={17} color="#fff"/><CartText style={{color:'#fff',fontSize:12}}>Voice search</CartText></Pressable></View>
  </KeyboardAvoidingView>
  {mode==='picture'?<CartSheet title="Search by picture" height="86%" onClose={dismiss}><CartText style={u.hint}>{catalogue?'Choose a catalogue image to browse its category.':'Choose a catalogue image to find related products.'}</CartText><View style={s.imageGrid}>{discovery.map(product=><Pressable key={product.id} accessibilityRole="button" accessibilityLabel={'Find products like '+product.title} onPress={()=>submit(product.category)} style={s.imageTile}>{photo(product,{width:'100%',aspectRatio:1,borderRadius:5})}<CartText lines={2} style={u.hint}>{product.title}</CartText></Pressable>)}</View></CartSheet>:null}
  {mode==='voice'?<CartSheet title="Voice search" keyboard onClose={dismiss} footer={<CartButton label="Search" disabled={!voiceDraft.trim()} onPress={()=>submit(voiceDraft)}/>}><View style={u.row}><CartIcon name="mic" color={colors.accent} size={21}/><CartText style={[u.hint,{flex:1}]}>Use the microphone on your keyboard to dictate what you’re looking for, or type your search.</CartText></View><TextInput accessibilityLabel="Dictate or type search" value={voiceDraft} onChangeText={setVoiceDraft} placeholder="What are you looking for?" placeholderTextColor={colors.muted} maxLength={120} returnKeyType="search" onSubmitEditing={()=>submit(voiceDraft)} style={s.voiceInput}/></CartSheet>:null}
 </View>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 header:{height:100,paddingHorizontal:12,paddingBottom:12,flexDirection:'row',alignItems:'flex-end',gap:5,backgroundColor:colors.surface},field:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',backgroundColor:colors.soft,borderRadius:6,minHeight:42,paddingLeft:10},input:{flex:1,minWidth:0,color:colors.ink,fontSize:13,fontFamily:'Inter_400Regular',paddingVertical:7},
 content:{padding:14,gap:10,paddingBottom:24},chips:{flexDirection:'row',gap:6,flexWrap:'wrap'},chip:{backgroundColor:colors.soft,borderRadius:5,paddingHorizontal:9,paddingVertical:7,maxWidth:150},grid:{flexDirection:'row',flexWrap:'wrap',gap:7},tile:{width:'48.8%',backgroundColor:colors.soft,borderRadius:5,flexDirection:'row',alignItems:'center',gap:7,padding:4,minHeight:62},photo:{width:53,height:53,borderRadius:4},placeholder:{width:53,height:53,borderRadius:4,backgroundColor:colors.line},suggestion:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:9,borderBottomWidth:.5,borderBottomColor:colors.line},
 voiceBar:{alignItems:'center',paddingTop:6,backgroundColor:colors.surface},voice:{flexDirection:'row',gap:5,alignItems:'center',backgroundColor:colors.accent,borderRadius:22,paddingHorizontal:16,minHeight:37},imageGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},imageTile:{width:'31.5%',gap:4},voiceInput:{minHeight:44,backgroundColor:colors.soft,borderRadius:5,paddingHorizontal:10,color:colors.ink,fontFamily:'Inter_400Regular',fontSize:13}
});
