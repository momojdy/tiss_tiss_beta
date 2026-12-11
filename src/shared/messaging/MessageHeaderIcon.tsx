import React from 'react';
import Svg,{Path} from 'react-native-svg';

const paths={
 back:'m15 5-7 7 7 7',
 contacts:'M3 7V5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7ZM7 15v-1a3 2 0 0 1 6 0v1M10 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM15 8h3m-3 4h3m-3 4h3',
 search:'M15.5 15.5 21 21M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z',
 plus:'M5 12h14M12 5v14',
 bell:'M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9ZM10 21h4',
} as const;

/** Consistent thin outline for Main messaging header and notification bell. */
export function MessageHeaderIcon({name,color,size=22}:{name:keyof typeof paths;color:string;size?:number}){
 return <Svg accessible={false} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round"><Path d={paths[name]}/></Svg>;
}
