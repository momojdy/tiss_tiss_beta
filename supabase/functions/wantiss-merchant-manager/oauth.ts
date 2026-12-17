import type { SupabaseClient } from "npm:@supabase/supabase-js@2.117.2";

const scope = "wantiss.catalogue.manage";
const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
const noCache = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };
const reply = (data: unknown, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { ...noCache, ...headers } });

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function opaque() {
  return base64url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hash(value: string) {
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))));
}

export async function readRequest(request: Request, maxBytes: number) {
  if (!request.body || Number(request.headers.get("content-length") || "0") > maxBytes) {
    throw new Error("invalid_request");
  }
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let output = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return output + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("invalid_request");
    }
    output += decoder.decode(value, { stream: true });
  }
}

export type OAuthConfig = {
  issuer: string;
  clientId?: string;
  clientSecret?: string;
  redirectUri?: string;
  consentUrl?: string;
  clientAssertion?: (request: Request, form: URLSearchParams) => Promise<boolean>;
};

export function merchantOAuth(config: OAuthConfig, db: SupabaseClient, auth: SupabaseClient) {
  const { issuer, clientId, clientSecret, consentUrl, redirectUri } = config;
  const resource = issuer + "/mcp";
  const metadata = issuer + "/.well-known/oauth-protected-resource";
  const challenge = 'Bearer resource_metadata="' + metadata + '"';
  const unauthorized = () => reply({ error: "invalid_token" }, 401, { "WWW-Authenticate": challenge });
  const configured = Boolean(clientId && redirectUri && consentUrl);
  const origin = consentUrl ? new URL(consentUrl).origin : "";
  const cors = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, content-type",
    "Access-Control-Allow-Methods": "OPTIONS, POST",
    "Vary": "Origin",
  };

  async function oauth(action: string, args: Record<string, unknown>) {
    const { data, error } = await db.rpc("wantiss_merchant_manager_oauth", { p_action: action, p: args });
    if (error) throw new Error("temporarily_unavailable");
    return data;
  }

  async function authorize(url: URL) {
    const q = url.searchParams;
    const state = q.get("state") ?? "";
    const pkce = q.get("code_challenge") ?? "";
    if (q.get("client_id") !== clientId || q.get("redirect_uri") !== redirectUri ||
      q.get("response_type") !== "code" || q.get("code_challenge_method") !== "S256" ||
      !tokenPattern.test(pkce) || !state || state.length > 512 ||
      q.get("resource") !== resource || (q.has("scope") && q.get("scope") !== scope)) {
      return reply({ error: "invalid_request" }, 400);
    }
    const ticket = opaque();
    const accepted = await oauth("begin", {
      ticket: await hash(ticket), client: clientId, redirect: redirectUri, resource, state, pkce,
    });
    if (!accepted) return reply({ error: "temporarily_unavailable" }, 429);
    const destination = new URL(consentUrl!);
    // The preview sign-in redirect can drop URL fragments. This short-lived,
    // one-use reference still requires an approved merchant's authenticated consent.
    destination.searchParams.set("ticket", ticket);
    return new Response(null, { status: 302, headers: { ...noCache, Location: destination.href } });
  }

  async function consent(req: Request, path: string) {
    if (req.headers.get("Origin") !== origin) return reply({ error: "origin_not_allowed" }, 403);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (req.method !== "POST") return reply({ error: "method_not_allowed" }, 405, cors);
    const bearer = req.headers.get("Authorization")?.match(/^Bearer ([\w.-]+)$/)?.[1];
    if (!bearer || bearer.length > 8192) return reply({ error: "invalid_token" }, 401, cors);
    const input = JSON.parse(await readRequest(req, 4096));
    const { data, error } = await auth.auth.getUser(bearer);
    const user = data.user;
    if (error || !user || (!user.email_confirmed_at && !user.phone_confirmed_at)) {
      return reply({ error: "sign_in_required" }, 401, cors);
    }
    if (path === "/withdrawal-confirmation") {
      const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (typeof input.business !== "string" || !uuid.test(input.business) ||
        typeof input.withdrawal !== "string" || !uuid.test(input.withdrawal) || typeof input.confirm !== "boolean") {
        return reply({ error: "invalid_request" }, 400, cors);
      }
      const { data: action, error: failure } = await db.rpc("wantiss_merchant_manager_withdrawal", {
        p_actor: user.id, p_business: input.business, p_key: input.withdrawal, p_confirm: input.confirm,
      });
      return failure || !action ? reply({ error: "access_denied" }, 403, cors) : reply(action, 200, cors);
    }
    const ticket = input.ticket;
    if (typeof ticket !== "string" || !tokenPattern.test(ticket)) return reply({ error: "invalid_request" }, 400, cors);
    const code = opaque();
    const result = await oauth("consent", { ticket: await hash(ticket), code: await hash(code), actor: user.id });
    if (!result || result.redirect !== redirectUri) return reply({ error: "access_denied" }, 403, cors);
    const callback = new URL(result.redirect);
    callback.searchParams.set("code", code);
    callback.searchParams.set("state", result.state);
    callback.searchParams.set("iss", issuer);
    return reply({ redirect: callback.href }, 200, cors);
  }

  async function clientMatches(request: Request, form: URLSearchParams) {
    if (config.clientAssertion) return await config.clientAssertion(request,form);
    let candidate = form.get("client_id");
    let secret = form.get("client_secret");
    const basic = request.headers.get("Authorization")?.match(/^Basic ([A-Za-z0-9+/=]+)$/)?.[1];
    if (basic) {
      if (!clientSecret || candidate || secret) return false;
      const pair = atob(basic);
      const colon = pair.indexOf(":");
      if (colon < 0) return false;
      [candidate, secret] = [pair.slice(0, colon), pair.slice(colon + 1)].map(
        (value) => decodeURIComponent(value.replaceAll("+", " ")),
      );
    }
    if (candidate !== clientId) return false;
    if (!clientSecret) return secret === null;
    if (!secret || secret.length > 512) return false;
    // Compare fixed-length digests without early exit.
    const a = await hash(secret);
    const b = await hash(clientSecret);
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function token(req: Request, path: string) {
    if (!req.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")) {
      return reply({ error: "invalid_request" }, 400);
    }
    const p = new URLSearchParams(await readRequest(req, 8192));
    if (!await clientMatches(req, p)) return reply({ error: "invalid_client" }, 401);
    if (p.has("resource") && p.get("resource") !== resource) return reply({ error: "invalid_target" }, 400);
    if (p.has("scope") && p.get("scope") !== scope) return reply({ error: "invalid_scope" }, 400);

    if (path === "/revoke") {
      const token = p.get("token") ?? "";
      if (tokenPattern.test(token)) await oauth("revoke", { token: await hash(token), client: clientId, resource });
      return new Response(null, { status: 200, headers: noCache });
    }

    const access = opaque();
    const refresh = opaque();
    const args = { client: clientId, resource, access: await hash(access), refresh: await hash(refresh) };
    let result;
    if (p.get("grant_type") === "authorization_code") {
      const verifier = p.get("code_verifier") ?? "";
      const code = p.get("code") ?? "";
      if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) || !tokenPattern.test(code) ||
        p.get("redirect_uri") !== redirectUri || p.get("resource") !== resource) {
        return reply({ error: "invalid_grant" }, 400);
      }
      result = await oauth("exchange", {
        ...args, code: await hash(code), redirect: redirectUri, pkce: await hash(verifier),
      });
    } else if (p.get("grant_type") === "refresh_token") {
      const previous = p.get("refresh_token") ?? "";
      if (!tokenPattern.test(previous)) return reply({ error: "invalid_grant" }, 400);
      result = await oauth("refresh", { ...args, old_refresh: await hash(previous) });
    } else {
      return reply({ error: "unsupported_grant_type" }, 400);
    }
    return result
      ? reply({ access_token: access, refresh_token: refresh, token_type: "Bearer", expires_in: 900, scope })
      : reply({ error: "invalid_grant" }, 400);
  }

  return {
    resource,
    async check(request: Request): Promise<string | Response> {
      const raw = request.headers.get("Authorization")?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
      if (!raw) return unauthorized();
      const access = await hash(raw);
      const grant = await oauth("check", { access, resource });
      if (grant?.limited) return reply({ error: "rate_limited" }, 429, { "Retry-After": "60" });
      return grant?.session ? access : unauthorized();
    },
    async handle(req: Request, path: string): Promise<Response> {
      try {
        if (req.method === "GET" && path === "/.well-known/oauth-protected-resource") {
          return reply({ resource, authorization_servers: [issuer], scopes_supported: [scope], bearer_methods_supported: ["header"] });
        }
        if (req.method === "GET" && ["/.well-known/oauth-authorization-server", "/.well-known/openid-configuration"].includes(path)) {
          return reply({
            issuer, authorization_endpoint: issuer + "/authorize", token_endpoint: issuer + "/token",
            revocation_endpoint: issuer + "/revoke", grant_types_supported: ["authorization_code", "refresh_token"],
            response_types_supported: ["code"], code_challenge_methods_supported: ["S256"],
            authorization_response_iss_parameter_supported: true, scopes_supported: [scope],
            ...(config.clientAssertion ? {
              client_id_metadata_document_supported: true,
              token_endpoint_auth_methods_supported: ["private_key_jwt"],
              token_endpoint_auth_signing_alg_values_supported: ["RS256"],
            } : { token_endpoint_auth_methods_supported: clientSecret ? ["client_secret_basic", "client_secret_post"] : ["none"] }),
          });
        }
        if (path === "/authorize" || path === "/consent" || path === "/withdrawal-confirmation" || path === "/token" || path === "/revoke") {
          if (!configured) return reply({ error: "temporarily_unavailable" }, 503);
          if (path === "/authorize" && req.method === "GET") return await authorize(new URL(req.url));
          if (path === "/consent" || path === "/withdrawal-confirmation") return await consent(req,path);
          if ((path === "/token" || path === "/revoke") && req.method === "POST") return await token(req, path);
          return reply({ error: "method_not_allowed" }, 405);
        }
        return reply({ error: "not_found" }, 404);
      } catch (error) {
        const unavailable = error instanceof Error && error.message === "temporarily_unavailable";
        return reply({ error: unavailable ? "temporarily_unavailable" : "invalid_request" }, unavailable ? 503 : 400,
          (path === "/consent" || path === "/withdrawal-confirmation") && req.headers.get("Origin") === origin ? cors : {});
      }
    },
  };
}
