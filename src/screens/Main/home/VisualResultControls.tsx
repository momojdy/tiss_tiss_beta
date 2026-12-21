import React,{useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';

type Choice={id:string;label:string;selected:boolean;onPress:()=>void;testID?:string};
type Props={
 colors:{ink:string;muted:string;accent:string;line:string};
 modes?:Choice[];filters?:Choice[];sorts:Choice[];
 filterLabel:string;sortLabel:string;filterActive?:boolean;sortActive?:boolean;
};

function Chevron({color,open}:{color:string;open:boolean}){
 return <Svg width={12} height={12} viewBox="0 0 12 12" fill="none" stroke={color} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden><Path d={open?'M2 8 6 4 10 8':'M2 4 6 8 10 4'}/></Svg>;
}

/** Only one row is visible by default. Refinements open on demand inside the results scroll. */
export function VisualResultControls({colors:c,modes,filters,sorts,filterLabel,sortLabel,filterActive,sortActive}:Props){
 const [menu,setMenu]=useState<'filter'|'sort'|null>(null);
 const toggle=(value:'filter'|'sort')=>setMenu(current=>current===value?null:value);
 const control=(kind:'filter'|'sort',label:string,active?:boolean)=><Pressable
  testID={'visual-results-'+kind} accessibilityRole="button" accessibilityLabel={label}
  accessibilityState={{expanded:menu===kind}} onPress={()=>toggle(kind)} style={[s.control,kind==='filter'&&!modes?.length&&{maxWidth:'100%'}]}>
  <Text numberOfLines={1} style={[s.label,{color:active||menu===kind?c.accent:c.muted,flexShrink:1}]}>{label}</Text>
  <Chevron color={active||menu===kind?c.accent:c.muted} open={menu===kind}/>
 </Pressable>;
 const choices=menu==='filter'?filters:menu==='sort'?sorts:undefined;
 return <View style={{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.line}}>
  <View testID="visual-results-controls" style={s.row}>
   {modes?.length?<ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1}} contentContainerStyle={s.modes}>
    {modes.map(mode=><Pressable key={mode.id} testID={mode.testID} accessibilityRole="tab" accessibilityState={{selected:mode.selected}}
     onPress={()=>{setMenu(null);mode.onPress();}} style={[s.mode,{borderBottomColor:mode.selected?c.accent:'transparent'}]}>
     <Text style={[s.label,{color:mode.selected?c.accent:c.ink}]}>{mode.label}</Text>
    </Pressable>)}
   </ScrollView>:<View style={{flex:1,minWidth:0}}>{filters?.length?control('filter',filterLabel,filterActive):null}</View>}
   {modes?.length&&filters?.length?control('filter',filterLabel,filterActive):null}
   {control('sort',sortLabel,sortActive)}
  </View>
  {choices?.length?<View testID={'visual-results-'+menu+'-menu'} style={[s.menu,{borderTopColor:c.line}]}>
   {choices.map(choice=><Pressable key={choice.id} testID={choice.testID} accessibilityRole="button" accessibilityState={{selected:choice.selected}}
    onPress={()=>{choice.onPress();setMenu(null);}} style={s.choice}>
    <Text style={[s.label,{color:choice.selected?c.accent:c.ink,flexShrink:1}]}>{choice.label}</Text>
    {choice.selected?<Svg width={14} height={14} viewBox="0 0 14 14" fill="none" stroke={c.accent} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden><Path d="m2.5 7 3 3 6-6"/></Svg>:null}
   </Pressable>)}
  </View>:null}
 </View>;
}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:10,minHeight:40},
 modes:{alignItems:'stretch',gap:11},
 mode:{paddingVertical:10,borderBottomWidth:1.5,justifyContent:'center'},
 control:{minHeight:40,maxWidth:'48%',flexDirection:'row',alignItems:'center',gap:3,justifyContent:'flex-start',paddingHorizontal:2},
 label:{fontSize:12,lineHeight:18,fontWeight:'400'},
 menu:{borderTopWidth:StyleSheet.hairlineWidth,flexDirection:'row',flexWrap:'wrap',paddingHorizontal:10,paddingVertical:4,columnGap:15},
 choice:{minHeight:40,flexDirection:'row',alignItems:'center',gap:5,maxWidth:'100%'},
});
