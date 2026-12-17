import { createClient } from "npm:@supabase/supabase-js@2.117.2";
import { McpServer } from "npm:@modelcontextprotocol/sdk@1.32.2/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "npm:@modelcontextprotocol/sdk@1.32.2/server/webStandardStreamableHttp.js";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@6.3.1";
import { hash, merchantOAuth, readRequest } from "./oauth.ts";
import { registerTools } from "./tools.ts";

const api = Deno.env.get("SUPABASE_URL")!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const db = createClient(api, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, options);
const auth = createClient(api, Deno.env.get("SUPABASE_ANON_KEY")!, options);
const publicIssuer = "https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/wantiss-merchant-manager";
const issuer = (Deno.env.get("WANTISS_MANAGER_ISSUER") ?? publicIssuer).replace(/\/$/, "");
const chatgptClient = "https://chatgpt.com/oauth/client.json";
const chatgptRedirect = "https://chatgpt.com/connector_platform_oauth_redirect";
const jwks = createRemoteJWKSet(new URL("https://chatgpt.com/oauth/jwks.json"));

async function verifyChatGPT(request: Request, form: URLSearchParams) {
  const assertion = form.get("client_assertion") ?? "";
  const client = form.get("client_id");
  if ((client && client !== chatgptClient) || assertion.length > 8192 ||
    form.get("client_assertion_type") !== "urn:ietf:params:oauth:client-assertion-type:jwt-bearer") return false;
  try {
    const endpoint = new URL(request.url).pathname.endsWith("/revoke") ? "/revoke" : "/token";
    const { payload } = await jwtVerify(assertion, jwks, {
      issuer: chatgptClient, subject: chatgptClient, audience: [issuer, issuer + endpoint],
      algorithms: ["RS256"], requiredClaims: ["jti", "exp"],
    });
    if (typeof payload.jti !== "string" || !payload.jti || payload.jti.length > 512) return false;
    const { data, error } = await db.rpc("wantiss_merchant_manager_use_assertion", {
      p_hash: await hash(payload.jti), p_expires: new Date(payload.exp! * 1000).toISOString(),
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

let cachedConsent: { url?: string; until: number } | undefined;
async function getConsentUrl() {
  const environmentUrl = Deno.env.get("WANTISS_MANAGER_CONSENT_URL");
  if (environmentUrl) return environmentUrl.startsWith("https://") ? environmentUrl : undefined;
  if (cachedConsent && cachedConsent.until > Date.now()) return cachedConsent.url;
  const { data, error } = await db.rpc("wantiss_merchant_manager_configuration");
  const url = !error && typeof data?.consent_url === "string" && data.consent_url.startsWith("https://")
    ? data.consent_url : undefined;
  cachedConsent = { url, until: Date.now() + 30_000 };
  return url;
}
// Hosted Edge forwards a path starting at the function slug.
const mounts = [new URL(issuer).pathname, "/wantiss-merchant-manager"];

Deno.serve(async (request) => {
  const pathname = new URL(request.url).pathname;
  const mount = mounts.find((prefix) => pathname.startsWith(prefix + "/"));
  const path = mount ? pathname.slice(mount.length) : pathname;
  const consentUrl = await getConsentUrl();
  const oauth = merchantOAuth({
    issuer, consentUrl, clientId: chatgptClient, redirectUri: chatgptRedirect, clientAssertion: verifyChatGPT,
  }, db, auth);
  if (path !== "/mcp") return oauth.handle(request, path);

  let transport: WebStandardStreamableHTTPServerTransport | undefined;
  try {
    const access = await oauth.check(request);
    if (access instanceof Response) return access;
    if (request.method !== "POST") return new Response(null, { status: 405, headers: { Allow: "POST" } });
    const parsedBody = JSON.parse(await readRequest(request, 7 * 1024 * 1024));
    if (Array.isArray(parsedBody)) return Response.json({ error: "invalid_request" }, { status: 400 });
    const server = new McpServer({ name: "Wantiss Merchant Manager", version: "0.1.0" });
    registerTools(server, db, access, oauth.resource, consentUrl);
    transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
    await server.connect(transport);
    return await transport.handleRequest(request, { parsedBody });
  } catch {
    return Response.json({ error: "request_failed" }, { status: 400, headers: { "Cache-Control": "no-store" } });
  } finally {
    await transport?.close();
  }
});
