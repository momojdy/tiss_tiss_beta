import type {MarketSearchPage} from './marketSearch';
import type {SearchBoardPage,SearchDiscovery} from './homeSearchEntry';

// Display-only memory owned by the authenticated Home host. No persistence,
// payment quotes or authorization decisions. Never cache an error or pending read.
export class ShortReadCache<T>{
 private readonly entries=new Map<string,{value:T;at:number}>();
 constructor(private readonly ttl=30000,private readonly limit=12,private readonly clock=()=>Date.now()){}
 get(key:string):T|undefined{
  const entry=this.entries.get(key);
  if(!entry)return undefined;
  const age=this.clock()-entry.at;
  if(age<0||age>=this.ttl){this.entries.delete(key);return undefined;}
  return entry.value;
 }
 set(key:string,value:T){
  this.entries.delete(key);this.entries.set(key,{value,at:this.clock()});
  while(this.entries.size>this.limit)this.entries.delete(this.entries.keys().next().value!);
 }
 delete(key:string){this.entries.delete(key);}
 clear(){this.entries.clear();}
}
export class LiveSearchReadCache{
 readonly results=new ShortReadCache<MarketSearchPage>();
 readonly boards=new ShortReadCache<SearchBoardPage>();
 readonly suggestions=new ShortReadCache<SearchDiscovery>();
}
