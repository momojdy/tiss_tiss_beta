import {useCallback,useEffect,useRef,useState} from 'react';
import {supabase} from '../../lib/supabase';
type Row={id:string;created_at:string};
type Cursor={created_at:string;id:string};
function merge<T extends Row>(rows:T[]){return [...new Map(rows.map(row=>[row.id,row])).values()].sort((a,b)=>b.created_at.localeCompare(a.created_at)||b.id.localeCompare(a.id));}
/** Read only explicit 50-row pages. A refresh updates the loaded window, not all business history. */
export function useStayzBusinessPages<T extends Row>(rpcName:string,business:string){
 const [state,setState]=useState<{d:T[]|null;l:boolean;e:string|null;more:boolean}>({d:null,l:true,e:null,more:false});
 const cursor=useRef<Cursor|null>(null),pages=useRef(1),active=useRef(true),busy=useRef(false),version=useRef(0),editVersion=useRef(0),edits=useRef(new Map<string,{row:T;version:number}>());
 const fetchPage=useCallback(async(after:Cursor|null)=>{const{data,error}=await supabase.rpc(rpcName,{p_business:business,p_before:after?.created_at??null,p_cursor:after?.id??null});if(error||!Array.isArray(data)||data.some(row=>typeof row?.id!=='string'||typeof row?.created_at!=='string'))throw new Error('Stayz records could not load. Try again.');return data as T[];},[rpcName,business]);
 const mergeRow=useCallback((row:T)=>{if(!active.current)return;edits.current.set(row.id,{row,version:++editVersion.current});setState(previous=>({...previous,d:merge([...(previous.d??[]),row])}));},[]);
 const reload=useCallback(async()=>{
  if(busy.current||!active.current)return;busy.current=true;const request=++version.current,startedAt=editVersion.current;setState(previous=>({...previous,l:true,e:null}));
  try{
   let nextCursor:Cursor|null=null,more=false;const rows:T[]=[];let fetchedPages=0;
   for(let index=0;index<pages.current;index++){
    const next=await fetchPage(nextCursor);if(!active.current||request!==version.current)return;
    const visible=next.slice(0,50);rows.push(...visible);fetchedPages++;more=next.length>50;
    const last=visible[visible.length-1];nextCursor=last?{id:last.id,created_at:last.created_at}:null;
    if(!more)break;
   }
   const newerEdits=[...edits.current.values()].filter(edit=>edit.version>startedAt).map(edit=>edit.row);
   cursor.current=nextCursor;pages.current=Math.max(1,fetchedPages);setState({d:merge([...rows,...newerEdits]),l:false,e:null,more});
  }catch{if(active.current&&request===version.current)setState(previous=>({...previous,l:false,e:'Stayz records could not load. Try again.'}))}
  finally{if(request===version.current)busy.current=false;}
 },[fetchPage]);
 const loadMore=useCallback(async()=>{
  if(busy.current||!active.current||!cursor.current)return;busy.current=true;const request=++version.current,after=cursor.current,startedAt=editVersion.current;setState(previous=>({...previous,l:true,e:null}));
  try{const next=await fetchPage(after);if(!active.current||request!==version.current)return;const visible=next.slice(0,50),last=visible[visible.length-1];if(last){cursor.current={id:last.id,created_at:last.created_at};pages.current++;}setState(previous=>({...previous,d:merge([...(previous.d??[]),...visible,...[...edits.current.values()].filter(edit=>edit.version>startedAt).map(edit=>edit.row)]),l:false,e:null,more:next.length>50}));}
  catch{if(active.current&&request===version.current)setState(previous=>({...previous,l:false,e:'More Stayz records could not load. Try again.'}))}
  finally{if(request===version.current)busy.current=false;}
 },[fetchPage]);
 useEffect(()=>{active.current=true;void reload();return()=>{active.current=false;version.current++;busy.current=false;};},[reload]);
 return {...state,reload,loadMore,mergeRow};
}
