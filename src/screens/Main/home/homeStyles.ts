import {bottomNavBackground, bottomNavFrame} from '../../../shared/ui/bottomNavigation';
import { StyleSheet } from 'react-native';
import { PINK_BG, BLACK87, GOLD, MAGENTA, F_MONT_ITALIC, F_INTER_TIGHT, LAVENDER, F_INTER } from './homeConstants';

export const s=StyleSheet.create({
  tabBar:{height:100,backgroundColor:PINK_BG,flexDirection:'row',alignItems:'flex-end'},
  tab:{height:50,marginRight:8,borderTopLeftRadius:30,borderTopRightRadius:50},
  tabInner:{flex:1,paddingHorizontal:6,paddingVertical:6,justifyContent:'space-between'},
  tabText:{fontSize:16,fontWeight:'500',color:BLACK87},
  liveBadge:{width:45,height:18,borderRadius:4,backgroundColor:GOLD,alignItems:'center',justifyContent:'center',alignSelf:'flex-end'},
  search:{width:'100%',height:47,borderRadius:10,borderWidth:1,borderColor:GOLD,backgroundColor:'rgba(255,255,255,0)',flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',paddingLeft:2,paddingRight:1.5,overflow:'hidden'},
  searchInput:{position:'absolute',left:0,right:0,top:0,bottom:0,paddingHorizontal:3,paddingVertical:0,fontFamily:F_MONT_ITALIC,fontSize:14,color:'#000'},
  searchBtn:{height:30,width:56,flexShrink:0,paddingHorizontal:0,marginRight:1.5,borderRadius:8,backgroundColor:MAGENTA,alignItems:'center',justifyContent:'center'},
  searchBtnText:{color:'#fff',fontSize:12,fontFamily:F_INTER_TIGHT,letterSpacing:0},
  catCircle:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center',overflow:'hidden'},
  catLabel:{marginTop:5,fontSize:11,fontWeight:'600',color:'#3A3A3A',textAlign:'center',width:'100%'},
  teaserCard:{flex:1,marginLeft:8,marginRight:4,marginTop:8,marginBottom:8,padding:8,borderRadius:12},
  banner:{height:150,padding:10,paddingTop:16,borderRadius:16,backgroundColor:LAVENDER},
  voucher:{flex:1,height:90,padding:8,borderRadius:10,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},
  imgCard:{flex:1,height:90,borderRadius:10,backgroundColor:'#fff',overflow:'hidden'},
  notif:{marginTop:8,paddingHorizontal:10,paddingVertical:8,borderRadius:8,backgroundColor:'rgba(0,0,0,0.12)',flexDirection:'row',alignItems:'center'},
  popup:{paddingHorizontal:10,paddingVertical:8,borderRadius:30,backgroundColor:PINK_BG,flexDirection:'row',alignItems:'center'},
  promoBadge:{paddingHorizontal:10,paddingVertical:4,borderRadius:20,backgroundColor:MAGENTA},
  nav:{...bottomNavFrame,backgroundColor:bottomNavBackground(),borderWidth:1,borderColor:'rgba(255,255,255,0.55)',flexDirection:'row',alignItems:'center',justifyContent:'space-evenly',elevation:5,shadowColor:'#000',shadowOpacity:.13,shadowRadius:5,shadowOffset:{width:0,height:2}},
  homeButton:{flex:1,minWidth:0,height:60,alignItems:'center'},
  homeCircle:{marginTop:2,width:56,height:56,borderRadius:28,borderWidth:1,borderColor:'#E8CFE0',alignItems:'center',justifyContent:'center',overflow:'hidden'},
  homeLogo:{width:54,height:54,borderRadius:27},
  navButton:{flex:1,minWidth:0,height:46,alignItems:'center',justifyContent:'flex-end'},
  messageIconWrap:{width:30,height:29,alignItems:'center',justifyContent:'center'},
  notificationDot:{position:'absolute',left:-3,bottom:0,width:8,height:8,borderRadius:4,borderWidth:1.5,borderColor:'#FFF'},
  messageBadge:{position:'absolute',top:-5,right:-9,minWidth:16,height:16,paddingHorizontal:4,borderRadius:8,backgroundColor:MAGENTA,alignItems:'center',justifyContent:'center'},
  messageBadgeText:{color:'#FFFFFF',fontSize:9,lineHeight:11,fontWeight:'700'},
  navLabel:{paddingTop:4,fontSize:10.5,color:'#1F1E1E',fontFamily:F_INTER,textAlign:'center'}
});
