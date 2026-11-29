const {assertPublicEnvironment}=require('./scripts/check-public-env.cjs');
module.exports=({config})=>{
 assertPublicEnvironment(process.env);
 const key=process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim();
 const plugins=[...(config.plugins??[])];
 if(key){
  const index=plugins.findIndex(plugin=>(Array.isArray(plugin)?plugin[0]:plugin)==='react-native-maps');
  const previous=index>=0&&Array.isArray(plugins[index])?plugins[index][1]:{};
  const maps=['react-native-maps',{...previous,androidGoogleMapsApiKey:key}];
  if(index>=0)plugins[index]=maps;else plugins.push(maps);
 }
 return {...config,plugins,extra:{...config.extra,stayzAndroidMapsConfigured:Boolean(key||config.android?.config?.googleMaps?.apiKey)}};
};
