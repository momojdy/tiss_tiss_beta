import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";
import { hash, merchantOAuth, opaque, readRequest } from "./oauth.ts";

const issuer = "https://db.example.invalid/functions/v1/wantiss-merchant-manager";
const consentUrl = "https://wantiss.example.invalid/merchant-consent/";
const redirectUri = "https://chatgpt.com/connector/oauth/example";
const clientId = "private-manager";
const scope = "wantiss.catalogue.manage";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw Error(message);
}

Deno.test("OAuth binds discovery, exact ChatGPT callback and PKCE to a single resource", async () => {
  const calls: { p_action: string; p: Record<string, string> }[] = [];
  const db = {
    rpc: (_fn: string, call: typeof calls[number]) => {
      calls.push(call);
      return { data: call.p_action === "consent" ? { redirect: redirectUri, state: "state" } : {}, error: null };
    },
  } as unknown as SupabaseClient;
  const auth = {
    auth: { getUser: () => ({ data: { user: { id: "owner", email_confirmed_at: "confirmed" } }, error: null }) },
  } as unknown as SupabaseClient;
  const oauth = merchantOAuth({ issuer, consentUrl, redirectUri, clientId }, db, auth);
  const meta = await oauth.handle(new Request(issuer), "/.well-known/oauth-protected-resource");
  assert((await meta.json()).resource === oauth.resource, "wrong advertised resource");
  const unauthorized = await oauth.check(new Request(oauth.resource));
  assert(unauthorized instanceof Response && unauthorized.status === 401, "missing token admitted");

  const verifier = opaque();
  const login = new URL(issuer + "/authorize");
  login.search = new URLSearchParams({
    client_id: clientId, redirect_uri: redirectUri + "/wrong", response_type: "code",
    code_challenge_method: "S256", code_challenge: await hash(verifier), state: "state", resource: oauth.resource, scope,
  }).toString();
  assert((await oauth.handle(new Request(login), "/authorize")).status === 400, "wrong callback admitted");
  login.searchParams.set("redirect_uri", redirectUri);
  const start = await oauth.handle(new Request(login), "/authorize");
  const consent = new URL(start.headers.get("Location")!);
  assert(start.status === 302 && consent.origin === new URL(consentUrl).origin, "wrong consent URL");
  const ticket = consent.searchParams.get("ticket");
  assert(ticket && !consent.hash, "consent reference must survive auth gateway redirects");
  assert(calls[0].p.ticket === await hash(ticket), "raw ticket stored");
  const headers = { Authorization: "Bearer user.supabase.jwt", "Content-Type": "application/json" };
  const denied = await oauth.handle(new Request(issuer + "/consent", {
    method: "POST", headers: { ...headers, Origin: "https://other.example.invalid" }, body: JSON.stringify({ ticket }),
  }), "/consent");
  assert(denied.status === 403, "foreign origin was admitted");
  const approved = await oauth.handle(new Request(issuer + "/consent", {
    method: "POST", headers: { ...headers, Origin: new URL(consentUrl).origin }, body: JSON.stringify({ ticket }),
  }), "/consent");
  const result = await approved.json();
  assert(approved.status === 200, "consent failed: " + approved.status + " " + JSON.stringify(result));
  const callback = new URL(result.redirect);
  const code = callback.searchParams.get("code")!;
  assert(callback.searchParams.get("iss") === issuer, "issuer missing on callback");
  const exchange = await oauth.handle(new Request(issuer + "/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code", client_id: clientId, redirect_uri: redirectUri,
      code, code_verifier: verifier, resource: oauth.resource,
    }),
  }), "/token");
  const tokens = await exchange.json();
  assert(exchange.status === 200 && tokens.scope === scope, "exchange failed");
  assert(calls[2].p.pkce === await hash(verifier), "wrong stored PKCE binding");
  assert(calls[2].p.access === await hash(tokens.access_token), "raw access token stored");

  const unavailable = merchantOAuth({ issuer }, db, auth);
  assert((await unavailable.handle(new Request(login), "/authorize")).status === 503, "unconfigured authorization opened");
});

Deno.test("self-hosted request parser rejects bodies over the configured byte limit", async () => {
  let failed = false;
  try {
    await readRequest(new Request(issuer + "/mcp", { method: "POST", body: "abcdé" }), 5);
  } catch {
    failed = true;
  }
  assert(failed, "oversize byte body was admitted");
});
