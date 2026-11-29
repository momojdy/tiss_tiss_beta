import type {LatLng,Region} from 'react-native-maps';
import {hasCoordinates} from './stayzCoordinates';
export function stayzOsmUrl(region:Region,pin?:LatLng):string|null{
 if(!hasCoordinates({lat:region.latitude,lng:region.longitude})||!Number.isFinite(region.latitudeDelta)||!Number.isFinite(region.longitudeDelta)||region.latitudeDelta<=0||region.longitudeDelta<=0)return null;
 if(pin&&!hasCoordinates({lat:pin.latitude,lng:pin.longitude}))return null;
 const bbox=[Math.max(-180,region.longitude-region.longitudeDelta/2),Math.max(-90,region.latitude-region.latitudeDelta/2),Math.min(180,region.longitude+region.longitudeDelta/2),Math.min(90,region.latitude+region.latitudeDelta/2)].join(',');
 return 'https://www.openstreetmap.org/export/embed.html?bbox='+encodeURIComponent(bbox)+'&layer=mapnik'+(pin?'&marker='+encodeURIComponent(pin.latitude+','+pin.longitude):'');
}
