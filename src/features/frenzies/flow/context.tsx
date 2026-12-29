import {createContext,useContext} from 'react';
import type {Action,GameId,Mode,PreviewState} from './model';
export type RouteName='battle'|'home'|'games'|'lobby'|'practice'|'players'|'live'|'create'|'inbox'|'challenge'|'confirm'|'match'|'history'|'matchDetail'|'tournaments'|'tournament'|'bracket'|'vote'|'rankings'|'shield'|'pass'|'checkout'|'receipt'|'wallet'|'profile'|'decisions';
export type Route={name:RouteName;game?:GameId;mode?:Mode;opponent?:string;id?:string;fee?:number;item?:'shield'|'pass';stake?:number;source?:'open'|'direct'};
export type FlowContextValue={state:PreviewState;route:Route;dispatch:(a:Action)=>void;go:(r:Route,replace?:boolean)=>void;back:()=>void;reset:()=>void;nextId:(prefix:string)=>string};
export const FlowContext=createContext<FlowContextValue|null>(null);
export function useFlow(){const value=useContext(FlowContext);if(!value)throw new Error('Frenzies flow provider missing');return value;}
