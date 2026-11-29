import type {InitialState} from '@react-navigation/native';
import type {Draft} from './stayzDraftContext';
import type {Filters,SearchState} from './stayzTypes';
// Kept only in the authenticated host's memory while visiting Wallet/registration.
export interface StayzResumeState {navigation?:InitialState;search?:SearchState;filters?:Filters;draft?:Draft}
export function captureStayzResume(target:StayzResumeState,search:SearchState,filters:Filters,draft:Draft){
 target.search={...search,place:search.place?{...search.place}:null};
 target.filters={...filters,types:[...filters.types],amenities:[...filters.amenities]};
 target.draft={...draft};
}
export function clearStayzResume(target:StayzResumeState){delete target.navigation;delete target.search;delete target.filters;delete target.draft;}
