/** Founder flow review. All data in this module is fictional and memory-only.
 * No Supabase, Wallet, payment, reward, notification or subscription writes.
 * Removing preview requires an authoritative adapter, NOT deleting the labels.
 */
export const TOURNAMENT_PLAYERS = 32;
export const TOURNAMENT_ROUNDS = Math.log2(TOURNAMENT_PLAYERS);
export const TOURNAMENT_MATCHES = TOURNAMENT_PLAYERS - 1;
export const STANDARD_COMMISSION = 10;
export const FLOW_PREVIEW_ENABLED = true;
export type GameId = 'rps' | 'lls' | 'korido';
export type Mode = 'demo' | 'live' | 'tournament';
export type Move = 'rock' | 'paper' | 'scissors';
export type Outcome = 'win' | 'loss' | 'tie' | 'forfeit';
export const games: readonly {id: GameId; name: string; duration: string; description: string}[] = [
  {id:'rps', name:'Rock Paper Scissors', duration:'2 min', description:'Quick rounds. Make your move.'},
  {id:'lls', name:'Load Lock Ship', duration:'4 min', description:'Race to load your cargo and ship it.'},
  {id:'korido', name:'Koridò', duration:'7 min', description:'Find your route. Place your barricades.'},
];
export const tierFees = [100, 500, 2000, 5000, 10000, 50000] as const;
export const tierKeys = ['t1','t5','t20','t50','t100','ultimate'] as const;
export const examplePlayers = ['Maya','Jay','Niko','Amelie','Lucas','Ana','Theo','Lea','Diego','Lina','Alex','Sofia','Noah','Emma','Hugo','Isla','Leo','Mila','Owen','Zoe'].map((name,i)=>({id:`example-player-${i}`,name,game:games[i%3].id,available:i%4!==3}));
export const money = (cents:number) => '$' + (cents/100).toFixed(2);
export function formatTime(seconds:number):string {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;
}
export function amountInCents(value:string):number|null {
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction=''] = value.trim().split('.');
  const cents = Number(whole)*100 + Number(fraction.padEnd(2,'0'));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}
export function quote(stake:number, players=2) {
  if (!Number.isSafeInteger(stake) || stake<0 || !Number.isInteger(players) || players<2) throw new Error('Invalid preview amount');
  const gross=stake*players; if(!Number.isSafeInteger(gross)) throw new Error('Preview amount is too large'); const commission=Math.round(gross*STANDARD_COMMISSION/100);
  return {stake, gross, commission, payout:gross-commission};
}
export function resultFor(player:Move, opponent:Move):Outcome {
  return player===opponent?'tie':((player==='rock'&&opponent==='scissors')||(player==='paper'&&opponent==='rock')||(player==='scissors'&&opponent==='paper'))?'win':'loss';
}
export type Challenge = {id:string; game:GameId; opponent:string; mode:'demo'|'live'; stake:number; status:'incoming'|'open'|'accepted'|'declined'|'expired'|'ready'|'complete'; expiresAt:number; outgoing?:boolean};
export type PreviewMatch = {id:string; game:GameId; mode:Mode; opponent:string; stake:number; status:'playing'|'complete'|'decision'; outcome?:Outcome; player?:Move; other?:Move; tournamentId?:string; round?:number; challengeId?:string};
export type PreviewTournament = {id:string; game:GameId; fee:number; joined:number; entered:boolean; status:'filling'|'full'|'scheduled'|'voting'|'playing'|'eliminated'|'finished'; startAt?:number; voteEndsAt?:number; votes:number; attempts:number; attemptDay:string; round:number};
export type Receipt = {id:string; label:string; amount:number; detail:string};
export type PreviewState = {
  available:number; demo:number; holds:Record<string,{amount:number; demo:boolean}>;
  challenges:Challenge[]; tournaments:PreviewTournament[]; matches:PreviewMatch[]; receipts:Receipt[];
  shield:'none'|'owned'|'active'; pass:boolean; usedTicket:boolean; usedPassShield:boolean; lifetimePoints:number; points:number; notice:string|null;
};
export function initialState(now=Date.now()):PreviewState {
  return {available:100000,demo:1000,holds:{},shield:'none',pass:false,usedTicket:false,usedPassShield:false,lifetimePoints:1500,points:1000,notice:null,receipts:[],
    challenges:examplePlayers.slice(0,4).map((p,i)=>({id:`example-invite-${i}`,game:p.game,opponent:p.name,mode:i%2?'live':'demo',stake:i%2?500:100,status:'incoming',expiresAt:now+86400000})),
    tournaments:games.flatMap(game=>tierFees.map((fee,i)=>({id:`example-${game.id}-tournament-${i}`,game:game.id,fee,joined:29-i*2,entered:false,status:'filling' as const,votes:0,attempts:0,attemptDay:'',round:1}))),
    matches:Array.from({length:20},(_,i)=>({id:`example-history-${i}`,game:games[i%3].id,mode:i%2?'demo':'live',opponent:examplePlayers[i].name,stake:i%2?0:500,status:'complete',outcome:i%3?'win':'loss'})),
  };
}
export type Action =
  | {type:'reset'; now:number}
  | {type:'notice'; text:string|null}
  | {type:'refill'; wallet?:boolean}
  | {type:'createChallenge'; challenge:Challenge}
  | {type:'challenge'; id:string; status:'accepted'|'declined'|'ready'}
  | {type:'expire'; id:string; now:number}
  | {type:'opponentAccept'; id:string; now:number}
  | {type:'begin'; match:PreviewMatch}
  | {type:'pause'; id:string}
  | {type:'finish'; id:string; outcome:Outcome; player?:Move; other?:Move}
  | {type:'join'; id:string; useTicket?:boolean}
  | {type:'full'; id:string; now:number}
  | {type:'schedule'; id:string; now:number}
  | {type:'redeemShield'}
  | {type:'voteStart'; id:string; now:number}
  | {type:'vote'; id:string; votes:number; now:number}
  | {type:'voteEnd'; id:string}
  | {type:'startTournament'; id:string}
  | {type:'noShow'; id:string}
  | {type:'buy'; item:'shield'|'pass'; id:string}
  | {type:'activateShield'};
const issue = (s:PreviewState,text:string):PreviewState=>({...s,notice:text});
function hold(s:PreviewState,id:string,amount:number,demo:boolean):PreviewState {
  if(!id||!Number.isSafeInteger(amount)||amount<0)return issue(s,'Invalid preview stake.');
  if(id in s.holds) return issue(s,'This example stake is already reserved.');
  const field=demo?'demo':'available';
  if(s[field]<amount) return issue(s,'Not enough preview funds. Add example funds in Preview Wallet.');
  if(amount===0)return {...s,notice:null};
  return {...s,[field]:s[field]-amount,holds:{...s.holds,[id]:{amount,demo}},notice:null};
}
function fillTournament(s:PreviewState,id:string):PreviewState {
  const t=s.tournaments.find(t=>t.id===id);
  if(!t||!t.entered||!['filling','full'].includes(t.status)) return s;
  const tournaments=s.tournaments.map(x=>x.id===id?{...x,joined:TOURNAMENT_PLAYERS,status:'full' as const}:x);
  if(!tournaments.some(x=>x.fee===t.fee&&x.game===t.game&&x.status==='filling'))tournaments.push({...t,id:t.id+'-next',joined:0,entered:false,status:'filling',round:1,votes:0,attempts:0,startAt:undefined});
  return {...s,tournaments};
}
export function reduce(s:PreviewState,a:Action):PreviewState {
  if(a.type==='reset') return initialState(a.now);
  if(a.type==='notice') return {...s,notice:a.text};
  if(a.type==='refill') return {...s,[a.wallet?'available':'demo']:s[a.wallet?'available':'demo']+(a.wallet?10000:1000),notice:'Example funds added. No payment was made.'};
  if(a.type==='createChallenge') {
    if(s.challenges.some(c=>c.id===a.challenge.id)) return s;
    const c=a.challenge;
    if(!c.outgoing||c.status!=='open'||c.stake<=0||s.matches.some(m=>m.id===c.id)
      ||(c.mode==='live'&&(!Number.isSafeInteger(c.expiresAt)||c.expiresAt<=0)))
      return issue(s,'Invalid preview challenge.');
    const next=hold(s,a.challenge.id,a.challenge.stake,a.challenge.mode==='demo');
    if(next.notice) return next;
    return {...next,challenges:[a.challenge,...s.challenges]};
  }
  if(a.type==='challenge') return {...s,challenges:s.challenges.map(c=>c.id===a.id&&((a.status==='accepted'||a.status==='declined')?c.status==='incoming':c.status==='accepted')?{...c,status:a.status}:c),notice:null};
  if(a.type==='opponentAccept'){const c=s.challenges.find(c=>c.id===a.id);if(!c||c.status!=='open'||(c.mode==='live'&&a.now>=c.expiresAt))return s;return {...s,challenges:s.challenges.map(x=>x.id===c.id?{...x,status:'ready',opponent:'Maya (example)'}:x),notice:null};}
  if(a.type==='expire') {
    const c=s.challenges.find(c=>c.id===a.id);
    if(!c||c.status!=='open'||c.mode!=='live'||a.now<c.expiresAt) return s;
    const h=s.holds[c.id], holds={...s.holds}; delete holds[c.id];
    return {...s,holds,available:s.available+(h?.amount??0),challenges:s.challenges.map(x=>x.id===c.id?{...x,status:'expired'}:x),notice:'Example challenge expired. The simulated hold was returned.'};
  }
  if(a.type==='begin') {
    if(s.matches.some(m=>m.id===a.match.id)) return s;
    // A match must never overwrite an unrelated hold, even during a transfer.
    if(a.match.id in s.holds||s.challenges.some(c=>c.id===a.match.id))
      return issue(s,'This example reference is already in use.');
    if(!a.match.id||!games.some(g=>g.id===a.match.game)||!Number.isSafeInteger(a.match.stake)||a.match.stake<0)return issue(s,'Invalid preview match.');
    if(a.match.mode==='tournament'){
      const t=s.tournaments.find(t=>t.id===a.match.tournamentId);
      if(!t||!t.entered||t.game!==a.match.game||t.status!=='playing'||a.match.round!==t.round)return issue(s,'This example round is not available.');
      if(s.matches.some(m=>m.tournamentId===t.id&&m.round===t.round&&m.status!=='complete'))return issue(s,'An example match is already open for this round.');
    }
    const c=a.match.challengeId?s.challenges.find(c=>c.id===a.match.challengeId):undefined;
    if(a.match.challengeId&&(!c||c.status!=='ready'||c.mode!==a.match.mode||c.stake!==a.match.stake||c.game!==a.match.game))return issue(s,'This example challenge is no longer ready.');
    let next=a.match.mode==='tournament'?{...s,notice:null}:s;
    if(c?.outgoing){const existing=s.holds[c.id];if(!existing||existing.demo!==(c.mode==='demo')||existing.amount!==a.match.stake)return issue(s,'The example challenge hold is unavailable.');const holds={...s.holds,[a.match.id]:existing};delete holds[c.id];next={...s,holds,notice:null};}
    else if(a.match.mode!=='tournament')next=hold(s,a.match.id,a.match.stake,a.match.mode==='demo');
    if(next.notice) return next;
    return {...next,challenges:c?next.challenges.map(x=>x.id===c.id?{...x,status:'complete'}:x):next.challenges,matches:[a.match,...s.matches],notice:null};
  }
  if(a.type==='pause') return {...s,matches:s.matches.map(m=>m.id===a.id&&m.status==='playing'?{...m,status:'decision'}:m)};
  if(a.type==='finish') {
    const match=s.matches.find(m=>m.id===a.id);
    if(!match||match.status!=='playing') return s;
    if(match.game==='rps'&&a.outcome!=='forfeit'&&(!a.player||!a.other||resultFor(a.player,a.other)!==a.outcome))return issue(s,'The example result must match both selected moves.');
    const settled:PreviewMatch={...match,outcome:a.outcome,player:a.player,other:a.other,status:((a.outcome==='tie'||a.outcome==='forfeit')&&(match.stake>0||match.mode==='tournament'))?'decision':'complete'};
    let next:PreviewState={...s,matches:s.matches.map(m=>m.id===a.id?settled:m)};
    if(settled.status==='decision') return next; // No invented paid/virtual tie settlement.
    if(match.mode==='tournament') {
      const t=s.tournaments.find(t=>t.id===match.tournamentId);
      if(!t||t.status!=='playing'||match.round!==t.round) return next;
      const won=a.outcome==='win', champion=won&&t.round===TOURNAMENT_ROUNDS;
      next={...next,tournaments:s.tournaments.map(x=>x.id===t.id?{...x,round:won?Math.min(TOURNAMENT_ROUNDS,x.round+1):x.round,status:champion?'finished':won?'playing':'eliminated'}:x)};
      if(champion) next.available+=quote(t.fee,TOURNAMENT_PLAYERS).payout;
      return next;
    }
    const h=s.holds[match.id];
    if(h){const holds={...s.holds};delete holds[match.id];
      // A virtual win example uses equal stakes with no cash fee; not an approved Demo economy.
      const payout=a.outcome==='win'?(h.demo?h.amount*2:quote(h.amount).payout):0;
      next={...next,holds,[h.demo?'demo':'available']:next[h.demo?'demo':'available']+payout};
    }
    return next;
  }
  if(a.type==='join') {
    const t=s.tournaments.find(t=>t.id===a.id);
    if(!t||t.entered||t.status!=='filling'||t.joined>=TOURNAMENT_PLAYERS) return s;
    const free=!!a.useTicket&&t.fee===100&&s.pass&&!s.usedTicket;
    if(a.useTicket&&!free) return issue(s,'This example ticket is unavailable.');
    if(s.available<(free?0:t.fee)) return issue(s,'Not enough preview funds. Add example funds in Preview Wallet.');
    const next:PreviewState={...s,available:s.available-(free?0:t.fee),usedTicket:s.usedTicket||free,tournaments:s.tournaments.map(x=>x.id===t.id?{...x,entered:true,joined:x.joined+1}:x),notice:'Example place reserved. No real tournament entry was created.'};
    return t.joined+1===TOURNAMENT_PLAYERS?fillTournament(next,t.id):next;
  }
  if(a.type==='full') return fillTournament(s,a.id);
  if(a.type==='schedule') return {...s,tournaments:s.tournaments.map(t=>t.id===a.id&&t.status==='full'?{...t,status:'scheduled',startAt:a.now+1800000}:t)};
  if(a.type==='redeemShield') return s.pass&&!s.usedPassShield&&s.shield==='none'?{...s,shield:'owned',usedPassShield:true,notice:'Monthly shield preview claimed. No real benefit was issued.'}:s;
  if(a.type==='voteStart') {
    const t=s.tournaments.find(t=>t.id===a.id), day=new Date(a.now).toISOString().slice(0,10);
    if(!t||t.status!=='scheduled'||!t.entered) return s;
    const attempts=t.attemptDay===day?t.attempts:0;
    if(attempts>=2) return issue(s,'Two example attempts used today. The scheduled start is unchanged.');
    return {...s,tournaments:s.tournaments.map(x=>x.id===t.id?{...x,status:'voting',votes:0,voteEndsAt:a.now+300000,attempts:attempts+1,attemptDay:day}:x),notice:null};
  }
  if(a.type==='vote'&&(!Number.isInteger(a.votes)||a.votes<0||a.votes>TOURNAMENT_PLAYERS))return s;
  if(a.type==='vote') return {...s,tournaments:s.tournaments.map(t=>t.id===a.id&&t.status==='voting'?a.now>=(t.voteEndsAt??0)?{...t,status:'scheduled',votes:0}:{...t,votes:Math.max(t.votes,Math.min(TOURNAMENT_PLAYERS,a.votes)),status:a.votes===TOURNAMENT_PLAYERS?'playing':'voting'}:t)};
  if(a.type==='voteEnd') return {...s,tournaments:s.tournaments.map(t=>t.id===a.id&&t.status==='voting'?{...t,status:'scheduled',votes:0}:t)};
  if(a.type==='startTournament') return {...s,tournaments:s.tournaments.map(t=>t.id===a.id&&t.entered&&t.status==='scheduled'?{...t,status:'playing'}:t)};
  if(a.type==='noShow') return {...s,tournaments:s.tournaments.map(t=>t.id===a.id&&t.entered&&['scheduled','playing'].includes(t.status)?{...t,status:'eliminated'}:t),notice:'Example no-show: disqualified; entry stays in the example pool.'};
  if(a.type==='buy') {
    if(!a.id.trim()||s.receipts.some(r=>r.id===a.id)||(a.item==='pass'?s.pass:s.shield!=='none')) return s;
    const amount=a.item==='shield'?25:399;
    if(s.available<amount) return issue(s,'Not enough preview funds. Add example funds in Preview Wallet.');
    return {...s,available:s.available-amount,...(a.item==='shield'?{shield:'owned' as const}:{pass:true,points:s.points+20,lifetimePoints:s.lifetimePoints+20}),receipts:[{id:a.id,label:a.item==='shield'?'Streak Shield':'Frenzies Pass',amount,detail:'Simulated receipt. No charge or real benefit.'},...s.receipts],notice:null};
  }
  if(a.type==='activateShield'&&s.shield==='owned') return {...s,shield:'active',notice:'Example protection selected. Eligibility and consumption stay gated.'};
  return s;
}
export const decisions:readonly {id:string; title:string; detail:string}[] = [
 {id:'rps-format',title:'Match format and ties',detail:'Choose rounds per match, tie handling, tournament advancement, rematch acceptance and disconnect rules. The preview shows one RPS round; this does not establish the paid format.'},
 {id:'demo-economy',title:'Demo funds and rewards',detail:'Starting funds, refill amount, virtual stakes, expiration and reward eligibility are undecided. All current balances and sample virtual payouts are removable fixtures, with no official rewards.'},
 {id:'live-policy',title:'Live stake and cancellation policy',detail:'Minimum and maximum stakes, currency, rounding, cancellation cutoffs, one-sided rematches and special settlements need approval. Only the standard 10% example is displayed.'},
 {id:'schedule',title:'Tournament scheduling',detail:'Choose start scheduling, attendance grace, interruptions and no-show advancement. Sample start times are not bookings. 32 players, 5 rounds and 31 matches supersede the older sizes.'},
 {id:'early-start',title:'Early-start presence and reset',detail:'Unanimous 32/32 approval, five minutes and two attempts per day are represented. Presence timeout and the daily reset timezone remain undecided; preview attempts use UTC only as a test fixture.'},
 {id:'shield',title:'Shield eligibility and consumption',detail:'The original offer is one $0.25 shield at four wins. Bulk packs are removed from the review flow. Confirm unused shields, wins while protected, monthly reset and Pass shield interaction.'},
 {id:'pass',title:'Pass discount and renewal',detail:'Confirm larger-tournament discount, cancellation, renewal, billing boundary and expiry. Preview membership does not create a subscription or schedule a charge.'},
 {id:'rankings',title:'Ranking and reward rules',detail:'Confirm ranking metric, ties, eligible modes, repeated five-win rewards and point redemption. Example rankings and lifetime points never write to the real ledger.'},
 {id:'games',title:'Load Lock Ship and Koridò rules',detail:'Gameplay, scoring and controls need approval. Their lobbies and outcome routes are previewable; placeholder match buttons are not working games.'},
 {id:'assets',title:'Original RPS animation assets',detail:'Supply the actual transparent APNG/MOV or frame sequences. Until verified, the approved thumbnail is an explicitly static placeholder, not replacement SVG/CSS/emoji hands.'},
 {id:'navigation',title:'Final dock destinations',detail:'The existing Home, Contacts, Battle, Wallet, Profile arrangement is preserved. The alternative Games/Tournaments layout has not been approved.'},
 {id:'release',title:'Paid release approval',detail:'Jurisdictions, eligibility, provider acceptance, responsible play and server-authoritative settlement must be approved and verified before paid activation.'},
];
