// Supabase validates the gateway JWT. A second single-use job authorizes each send.
// The request supplies no recipient, message, redirect, or credentials.
Deno.serve(async request => {
  const done = () => new Response(null, {status:204});
  if (request.method !== 'POST' || Number(request.headers.get('content-length') ?? Infinity)>128) return done();
  try {
    const {job} = await request.json();
    if (typeof job !== 'string' || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(job)) return done();
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const url = Deno.env.get('SUPABASE_URL');
    if (!key || !url) return done();
    const claim = await fetch(url + '/rest/v1/rpc/claim_preview_inbox',{
      method:'POST', signal:AbortSignal.timeout(4000),
      headers:{apikey:key, Authorization:'Bearer ' + key, 'Content-Type':'application/json'},
      body:JSON.stringify({p_job:job}),
    });
    if (!claim.ok) throw Error();
    const [phone] = await claim.json();
    if (!phone) return done();
    const access = Deno.env.get('EXPO_ACCESS_TOKEN');
    const result = await fetch('https://exp.host/--/api/v2/push/send',{
      method:'POST',signal:AbortSignal.timeout(4000),
      headers:{'Content-Type':'application/json', ...(access ? {Authorization:'Bearer '+access} : {})},
      body:JSON.stringify([{
        to:phone.token,channelId:'wantiss-inbox',priority:'high',sound:'default',title:'Wantiss',ttl:120,
        body:phone.kind==='verify' ? 'Enter ' + phone.code + ' in Wantiss to confirm alerts. Never share this code.'
          :phone.kind==='message'?'You have a new message.':'You have a new notification.',
      }]),
    });
    if (!result.ok || (await result.json()).data?.[0]?.status!=='ok') throw Error();
  } catch { console.warn('Preview push request failed'); }
  return done();
});
