const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const load=()=>{const m={exports:{}};new Function('module','exports',ts.transpileModule(read('src/lib/liveSearchReadCache.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(m,m.exports);return m.exports;};
test('only fresh completed reads are reused, bounded and independently scoped',()=>{
 const {ShortReadCache,LiveSearchReadCache}=load();let now=100;
 const cache=new ShortReadCache(30,2,()=>now);
 cache.set('a',{rows:[]});assert.deepEqual(cache.get('a'),{rows:[]});
 now=129;assert.ok(cache.get('a'));now=130;assert.equal(cache.get('a'),undefined);
 cache.set('a',1);cache.set('b',2);cache.set('c',3);assert.equal(cache.get('a'),undefined);assert.equal(cache.get('b'),2);
 cache.delete('b');assert.equal(cache.get('b'),undefined);now=0;assert.equal(cache.get('c'),undefined);
 const first=new LiveSearchReadCache(),other=new LiveSearchReadCache();first.results.set('key',{products:[]});assert.ok(first.results.get('key'));assert.equal(other.results.get('key'),undefined);first.results.clear();assert.equal(first.results.get('key'),undefined);
});
test('search cache is bound to current account and market, with retry and personalization invalidation',()=>{
 const host=read('src/screens/Main/mainHomeScreen.tsx'),results=read('src/screens/Main/home/HomeSearchResults.tsx'),entry=read('src/screens/Main/home/HomeSearchEntry.tsx');
 assert.match(host,/new LiveSearchReadCache\(\),\[searchScope,searchOwner\]/);
 assert.match(results,/\[owner,marketId,effectiveQuery,rpcMode,filters\]/);
 assert.match(results,/owner&&!offline\?readCache\?\.results\.get/);
 assert.match(results,/readCache\?\.results\.delete\(dataKey\)/);
 assert.match(results,/onPersonalizationChange=\{\(\)=>\{readCache\?\.results\.clear/);
 assert.match(entry,/sharedDiscovery\)return/);
 assert.match(entry,/suggestionRequested\.current\.offset===0/);
});
test('automatic refreshes retain content without spinning, explicit refresh and cold entry still provide loading feedback',()=>{
 const favs=read('src/screens/Main/home/GeneralFollowingFeed.tsx'),shops=read('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx');
 for(const screen of [favs,shops]){assert.match(screen,/if\(refresh\)\{if\(!silent\)setRefreshing\(true\);\}/);assert.match(screen,/Date\.now\(\)-cached\.time<30000/);assert.match(screen,/readAbort\.current\?\.abort\(\)/);}
 assert.match(favs,/if\(revisionChanged\)pageCache\.current\.clear/);
 assert.match(favs,/explicitRefresh\.current=true;void load\(true,true,false,false,true\);return true/);
 assert.match(shops,/onRefresh=\{\(\)=>void load\(true,true,true\)\}/);
});
