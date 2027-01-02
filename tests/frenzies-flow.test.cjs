'use strict';
const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8'),m={};
vm.runInNewContext(ts.transpileModule(read('src/features/frenzies/flow/model.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:m,Date,Math,Number,String,Error});
const now=Date.UTC(2026,11,29,8),initial=()=>m.initialState(now),id='example-rps-tournament-0',win={outcome:'win',player:'paper',other:'rock'};
const match=(id='match',mode='live',stake=500)=>({id,game:'rps',mode,stake,opponent:'Computer',status:'playing'});
function tournament(){let s=initial();for(const type of ['join','full','schedule','startTournament'])s=m.reduce(s,{type,id,now});return s;}
function frozen(s){Object.freeze(s);for(const v of Object.values(s))if(v&&typeof v==='object'&&!Object.isFrozen(v))frozen(v);return s;}
test('32 players, five rounds, 31 matches',()=>{a.equal(m.TOURNAMENT_PLAYERS,32);a.equal(m.TOURNAMENT_ROUNDS,5);a.equal(m.TOURNAMENT_MATCHES,31);});
test('all tier prices have exact standard ten percent commission',()=>{for(const f of m.tierFees){const q=m.quote(f,32);a.equal(q.gross,f*32);a.equal(q.commission,f*32/10);a.equal(q.payout,q.gross-q.commission);}});
test('all nine RPS outcomes',()=>{const moves=['rock','paper','scissors'],results=[['tie','loss','win'],['win','tie','loss'],['loss','win','tie']];moves.forEach((p,i)=>moves.forEach((o,j)=>a.equal(m.resultFor(p,o),results[i][j])));});
test('every selection timer value and five minute vote',()=>{for(let n=0;n<=90;n++)a.equal(m.formatTime(n),`${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`);a.equal(m.formatTime(300),'5:00');a.equal(m.formatTime(-1),'0:00');});
test('invalid amounts cannot be parsed or quoted',()=>{for(const s of ['','-1','0','NaN','1e2','1.001','1,00','100000000'])a.equal(m.amountInCents(s),null);a.equal(m.amountInCents('5.01'),501);a.throws(()=>m.quote(-1));a.throws(()=>m.quote(0.5));a.throws(()=>m.quote(Number.MAX_SAFE_INTEGER,32));});
test('all games have separate tournament instances',()=>{a.equal(initial().tournaments.length,18);for(const g of m.games)a.equal(initial().tournaments.filter(t=>t.game===g.id).length,6);});
test('twenty example opponents and twenty history entries',()=>{a.equal(m.examplePlayers.length,20);a.equal(initial().matches.length,20);});
test('demo refill is immutable and isolated from money and rewards',()=>{const s=frozen(initial()),n=m.reduce(s,{type:'refill'});a.equal(n.demo,s.demo+1000);a.equal(n.available,s.available);a.equal(n.points,s.points);});
test('normal winner paid once; duplicate result ignored',()=>{let s=m.reduce(initial(),{type:'begin',match:match()});a.equal(s.available,99500);s=m.reduce(s,{type:'finish',id:'match',...win});a.equal(s.available,100400);a.equal(s.holds.match,undefined);a.equal(m.reduce(s,{type:'finish',id:'match',...win}),s);});
test('loss consumes example stake without issuing rewards',()=>{let s=m.reduce(initial(),{type:'begin',match:match()});s=m.reduce(s,{type:'finish',id:'match',outcome:'loss',player:'rock',other:'paper'});a.equal(s.available,99500);a.equal(s.points,1000);a.equal(s.lifetimePoints,1500);});
test('incorrect reported outcome cannot settle',()=>{const s=m.reduce(initial(),{type:'begin',match:match()}),n=m.reduce(s,{type:'finish',id:'match',outcome:'win',player:'rock',other:'paper'});a.equal(n.matches[0].status,'playing');a.equal(n.available,s.available);a.ok(n.notice);});
test('staked ties and forfeits stay unsettled pending founder rules',()=>{for(const outcome of ['tie','forfeit']){let s=m.reduce(initial(),{type:'begin',match:match()});s=m.reduce(s,{type:'finish',id:'match',outcome,player:'rock',other:'rock'});a.equal(s.matches[0].status,'decision');a.equal(s.holds.match.amount,500);}});
test('free computer practice leaves no zero-value hold on a tie',()=>{let s=m.reduce(initial(),{type:'begin',match:match('free','demo',0)});s=m.reduce(s,{type:'finish',id:'free',outcome:'tie',player:'rock',other:'rock'});a.equal(s.matches[0].status,'complete');a.equal(Object.keys(s.holds).length,0);a.equal(s.available,100000);});
test('virtual winnings stay virtual',()=>{let s=m.reduce(initial(),{type:'begin',match:match('virtual','demo',100)});a.equal(s.demo,900);s=m.reduce(s,{type:'finish',id:'virtual',...win});a.equal(s.demo,1100);a.equal(s.available,100000);});
test('invalid or unaffordable stakes cannot create matches',()=>{for(const v of [-100,0.5,100001]){const s=initial(),n=m.reduce(s,{type:'begin',match:match('bad','live',v)});a.equal(n.available,s.available);a.equal(n.matches.length,s.matches.length);a.ok(n.notice);}});
test('accept, ready and decline preserve selected challenge identity',()=>{let s=initial();for(const status of ['accepted','ready'])s=m.reduce(s,{type:'challenge',id:'example-invite-1',status});a.equal(s.challenges[1].opponent,'Jay');a.equal(s.challenges[1].status,'ready');s=m.reduce(s,{type:'challenge',id:'example-invite-0',status:'declined'});a.equal(s.challenges[0].status,'declined');});
const challenge=()=>({id:'open',game:'rps',mode:'live',stake:500,outgoing:true,opponent:'Open invitation',status:'open',expiresAt:now+7*86400000});
test('open challenge hold transfers without double charging',()=>{let s=m.reduce(initial(),{type:'createChallenge',challenge:challenge()});a.equal(s.available,99500);s=m.reduce(s,{type:'opponentAccept',id:'open',now});s=m.reduce(s,{type:'begin',match:{...match(),challengeId:'open'}});a.equal(s.available,99500);a.equal(s.holds.open,undefined);a.equal(s.holds.match.amount,500);a.ok(m.reduce(s,{type:'begin',match:{...match('other'),challengeId:'open'}}).notice);});
test('seven day expiration returns stake once, not before deadline',()=>{let s=m.reduce(initial(),{type:'createChallenge',challenge:challenge()});a.equal(m.reduce(s,{type:'expire',id:'open',now:challenge().expiresAt-1}),s);s=m.reduce(s,{type:'expire',id:'open',now:challenge().expiresAt});a.equal(s.available,100000);a.equal(m.reduce(s,{type:'expire',id:'open',now:challenge().expiresAt}),s);});
test('full tournament spawns same game and tier, no duplicate join charge',()=>{let s=m.reduce(initial(),{type:'join',id});a.equal(m.reduce(s,{type:'join',id}),s);s=m.reduce(s,{type:'full',id,now});a.equal(s.tournaments[0].joined,32);a.equal(s.tournaments.length,19);a.equal(s.tournaments.filter(t=>t.game==='rps'&&t.fee===100&&t.status==='filling').length,1);});
test('filling has no countdown; scheduling creates the sample deadline',()=>{let s=initial();a.equal(s.tournaments[0].startAt,undefined);for(const type of ['join','full','schedule'])s=m.reduce(s,{type,id,now});a.ok(s.tournaments[0].startAt>now);});
function voteState(){let s=tournament();s={...s,tournaments:s.tournaments.map(t=>t.id===id?{...t,status:'scheduled'}:t)};return m.reduce(s,{type:'voteStart',id,now});}
test('31 votes insufficient; all 32 required within five minutes',()=>{let s=voteState();a.equal(s.tournaments[0].voteEndsAt,now+300000);s=m.reduce(s,{type:'vote',id,votes:31,now:now+1});a.equal(s.tournaments[0].status,'voting');a.equal(m.reduce(s,{type:'vote',id,votes:32,now:now+300000}).tournaments[0].status,'scheduled');a.equal(m.reduce(s,{type:'vote',id,votes:32,now:now+299999}).tournaments[0].status,'playing');});
test('two attempts per preview day; failure preserves scheduled time',()=>{let s=voteState(),start=s.tournaments[0].startAt;s=m.reduce(s,{type:'voteEnd',id});s=m.reduce(s,{type:'voteStart',id,now});s=m.reduce(s,{type:'voteEnd',id});s=m.reduce(s,{type:'voteStart',id,now});a.equal(s.tournaments[0].attempts,2);a.ok(s.notice);a.equal(s.tournaments[0].startAt,start);a.equal(m.reduce(s,{type:'voteStart',id,now:now+86400000}).tournaments[0].attempts,1);});
test('five wins advance to champion; no round fees or duplicate payout',()=>{let s=tournament(),balance=s.available;for(let round=1;round<=5;round++){s=m.reduce(s,{type:'begin',match:{...match('round'+round,'tournament',100),tournamentId:id,round}});s=m.reduce(s,{type:'finish',id:'round'+round,...win});if(round<5)a.equal(s.available,balance);}a.equal(s.tournaments[0].status,'finished');a.equal(s.available,balance+2880);a.equal(m.reduce(s,{type:'finish',id:'round5',...win}),s);});
test('wrong game and unresolved round cannot start another tournament match',()=>{let s=tournament();a.ok(m.reduce(s,{type:'begin',match:{...match('wrong','tournament',100),game:'korido',tournamentId:id,round:1}}).notice);s=m.reduce(s,{type:'begin',match:{...match('tie','tournament',100),tournamentId:id,round:1}});s=m.reduce(s,{type:'finish',id:'tie',outcome:'tie',player:'rock',other:'rock'});a.ok(m.reduce(s,{type:'begin',match:{...match('next','tournament',100),tournamentId:id,round:1}}).notice);});
test('no-show retains the entry and eliminates the participant',()=>{const s=tournament(),n=m.reduce(s,{type:'noShow',id});a.equal(n.tournaments[0].status,'eliminated');a.equal(n.available,s.available);});
test('single 25-cent Shield purchase, no bulk accumulation',()=>{let s=m.reduce(initial(),{type:'buy',item:'shield',id:'receipt'});a.equal(s.available,99975);a.equal(m.reduce(s,{type:'buy',item:'shield',id:'again'}),s);s=m.reduce(s,{type:'activateShield'});a.equal(s.shield,'active');});
test('Pass, ticket and monthly Shield claimed at most once',()=>{let s=m.reduce(initial(),{type:'buy',item:'pass',id:'receipt'});a.equal(s.available,99601);a.equal(s.points,1020);a.equal(s.lifetimePoints,1520);a.equal(m.reduce(s,{type:'buy',item:'pass',id:'again'}),s);s=m.reduce(s,{type:'join',id,useTicket:true});a.equal(s.available,99601);a.equal(s.usedTicket,true);s=m.reduce(s,{type:'redeemShield'});a.equal(s.shield,'owned');a.equal(m.reduce(s,{type:'redeemShield'}),s);});
test('reset only replaces preview memory',()=>{let s=m.reduce(initial(),{type:'refill',wallet:true});s=m.reduce(s,{type:'reset',now});a.equal(s.available,100000);a.equal(s.receipts.length,0);});
test('all 26 preview routes stay isolated from customer screens',()=>{
  const names=read('src/features/frenzies/flow/context.tsx').match(/export type RouteName=([^;]+);/)[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1));
  const w=read('src/features/frenzies/FrenziesWorkspace.tsx');
  a.equal(names.length,26);
  for(const name of names)a.match(w,new RegExp('(?:\\b|[,{])'+name+':'));
  a.doesNotMatch(read('App.tsx'),/FrenziesWorkspace|FrenziesPreviewEntry/);
  for(const f of fs.readdirSync(path.join(root,'src/screens/Frenzies')).filter(f=>f.endsWith('Screen.tsx'))){
    const source=read('src/screens/Frenzies/'+f);
    a.doesNotMatch(source,/FrenziesWorkspace|testRows|capacity:\s*24|savedCards|PreviewLabel/);
    a.doesNotMatch(source,/\.(?:insert|update|delete|upsert)\(|stripe|walletApi|fetch\s*\(/i);
    for(const call of source.matchAll(/supabase\.(rpc|from)\(\s*([^)]*)\)/g)){
      a.match(call[2],call[1]==='rpc'?/^'frenzies_get_(?:tournaments|leaderboard)'$/:/^'frenzies_player_stats'$/);
    }
  }
});
test('preview modules cannot call backend writers or payment services',()=>{
  const dir='src/features/frenzies';
  for(const file of fs.readdirSync(path.join(root,dir),{recursive:true}).filter(f=>/\.tsx?$/.test(f)))
    a.doesNotMatch(read(dir+'/'+file),/from\s+['"][^'"]*(?:supabase|stripe|walletApi)['"]|\bsupabase\.(?:rpc|from)|fetch\s*\(/i);
});
test('practice uses illustrated hands and resets its deadline and idle loop',()=>{
  const game=read('src/screens/Frenzies/FrenziesRpsGameScreen.tsx');
  a.match(game,/animateHands\(false/);
  a.match(game,/animateHands\(true, newRound/);
  a.match(game,/deadline.current = Date.now\(\) \+ 90_000/);
  a.match(game,/setAnimationRound\(round => round \+ 1\)/);
  a.match(game,/\[clearTimers, pulse, animationRound\]/);
  a.doesNotMatch(game,/thumbnail|fixtureMove|preview match/i);
});
test('no fake activity or payment submission in customer screens',()=>{
  a.doesNotMatch(read('src/screens/Frenzies/FrenziesHomeScreen.tsx'),/active: [1-9]|joined: [1-9]/);
  a.match(read('src/screens/Frenzies/FrenziesStreakShieldCheckoutScreen.tsx'),/Pressable disabled/);
});

test('challenge and match references cannot spend or replace another hold',()=>{
  let s=m.reduce(initial(),{type:'createChallenge',challenge:challenge()});
  s=m.reduce(s,{type:'opponentAccept',id:'open',now});
  const other={...challenge(),id:'other',mode:'demo',stake:100,expiresAt:0};
  s=m.reduce(s,{type:'createChallenge',challenge:other});
  for(const candidate of [match('open','demo',100),{...match('other'),challengeId:'open'}]){
    const n=m.reduce(frozen(s),{type:'begin',match:candidate});
    a.ok(n.notice);
    a.equal(n.holds,s.holds);
    a.equal(n.matches,s.matches);
    a.equal(n.demo,900);
    a.equal(n.available,99500);
  }
  const next=m.reduce(s,{type:'begin',match:{...match(),challengeId:'open'}});
  a.equal(next.holds.match.amount,500);
  a.equal(next.holds.other.amount,100);
  a.equal(next.holds.open,undefined);
});

test('expiry wins at the exact deadline and late delivery cannot consume a refund',()=>{
  const c=challenge(),s=m.reduce(initial(),{type:'createChallenge',challenge:c});
  const late=m.reduce(s,{type:'opponentAccept',id:c.id,now:c.expiresAt});
  a.equal(late,s);
  const refunded=m.reduce(late,{type:'expire',id:c.id,now:c.expiresAt});
  a.equal(refunded.available,initial().available);
  a.equal(m.reduce(refunded,{type:'opponentAccept',id:c.id,now}),refunded);
});

test('a failed or repeated Pass receipt never grants extra credit or benefits',()=>{
  const buy={type:'buy',item:'pass',id:'period-1'};
  const failed=m.reduce({...initial(),available:398},buy);
  a.equal(failed.points,1000);
  a.equal(failed.lifetimePoints,1500);
  a.equal(failed.receipts.length,0);
  const paid=m.reduce(initial(),buy);
  a.equal(paid.points,1020);
  a.equal(paid.lifetimePoints,1520);
  a.equal(paid.available,99601);
  a.equal(m.reduce(paid,{...buy,item:'shield'}),paid);
  a.equal(m.reduce(paid,{...buy,id:'duplicate'}),paid);
  a.equal(m.reduce(paid,{type:'activateShield'}),paid);
  a.equal(paid.demo,initial().demo);
});
