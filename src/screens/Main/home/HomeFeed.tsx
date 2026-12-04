import React from 'react';
import { View } from 'react-native';
import { ALTERNATE } from './homeConstants';

export function HomeFeed({width}:{width:number}){const colW=(width-16-12)/2;
  const masonry:{h:number;c:string}[][]=[[{h:190,c:'#FCEFD9'},{h:250,c:ALTERNATE},{h:200,c:'#F3F3F3'}],[{h:250,c:ALTERNATE},{h:190,c:'#FCEFD9'},{h:240,c:ALTERNATE}]];
  return <View style={{paddingHorizontal:8,paddingTop:8,flexDirection:'row'}}>{masonry.map((col,ci)=>
    <View key={ci} style={{width:colW,marginRight:ci===0?12:0}}>{col.map((card,k)=>
    <View key={k} style={{height:card.h,backgroundColor:card.c,borderRadius:12,marginBottom:12}}/>)}
    </View>)}
    </View>}
