// Durable client retry record, not an authority or an entitlement. Store IDs/quote only,
// never payment credentials or provider client secrets. Fail closed if storage is unavailable.
import AsyncStorage from '@react-native-async-storage/async-storage';
export const pendingGeneralKey=(kind:'checkout'|'import',owner:string,scope:string)=>'wantiss.general.pending.v1.'+kind+'.'+owner+'.'+scope;
export async function readGeneralPending<T>(key:string):Promise<T|null>{const value=await AsyncStorage.getItem(key);return value===null?null:JSON.parse(value) as T;}
export async function writeGeneralPending<T>(key:string,value:T):Promise<void>{await AsyncStorage.setItem(key,JSON.stringify(value));}
export async function clearGeneralPending(key:string):Promise<void>{await AsyncStorage.removeItem(key);}
