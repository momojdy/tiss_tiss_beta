import * as Sentry from 'npm:@sentry/deno@8.55.2';

const dsn = Deno.env.get('SENTRY_DSN');
const environment = Deno.env.get('SENTRY_ENVIRONMENT') ?? (Deno.env.get('SB_REGION') ? 'production' : 'development');

if (dsn) {
  Sentry.init({
    dsn,
    environment,
    release: Deno.env.get('SENTRY_RELEASE') ?? Deno.env.get('DENO_DEPLOYMENT_ID'),
    defaultIntegrations: false,
    sendDefaultPii: false,
    tracesSampleRate: environment === 'production' ? 0.1 : 1,
    beforeSend(event) {
      for (const exception of event.exception?.values ?? []) {
        if (event.tags?.edge_failure === 'server_response') continue;
        exception.value = 'Unhandled Edge Function error';
      }
      return event;
    },
  });
}

type Handler = (request: Request) => Response | Promise<Response>;

export function serveWithSentry(name: string, handler: Handler) {
  if (!dsn) return Deno.serve(handler);

  return Deno.serve(async (request) => {
    let failed = false;
    try {
      return await Sentry.startSpan({ name, op: 'http.server', forceTransaction: true }, async (span) => {
        try {
          const response = await handler(request);
          span.setAttribute('http.response.status_code', response.status);
          if (response.status >= 500) {
            failed = true;
            span.setStatus({ code: 2, message: 'internal_error' });
            Sentry.captureException(new Error(`Edge function returned HTTP ${response.status}`), {
              tags: { edge_function: name, edge_failure: 'server_response' },
              fingerprint: ['supabase-edge-response', name, String(response.status)],
            });
          }
          return response;
        } catch (error) {
          failed = true;
          Sentry.captureException(error, { tags: { edge_function: name } });
          throw error;
        }
      });
    } finally {
      const runtime = (globalThis as typeof globalThis & {
        EdgeRuntime?: { waitUntil(promise: Promise<unknown>): void };
      }).EdgeRuntime;
      if (runtime) {
        runtime.waitUntil(Sentry.flush(2_000).catch(() => false));
      } else if (failed) {
        await Sentry.flush(2_000).catch(() => false);
      }
    }
  });
}
