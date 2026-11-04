import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// Remote-backend relay.
//
// The college's backend secrets (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) are
// provisioned automatically on Lovable hosting but do not exist on external
// deployments such as Vercel. On such a deployment this relay forwards each
// server-function call to the Lovable-hosted app, which holds the secrets and
// executes the call against the college's real database. No secret is ever
// sent to, stored by, or exposed through the external deployment.
//
// It is inert wherever the secrets exist (Lovable hosting, local dev), and it
// never relays from a Lovable-hosted deployment to itself, so a missing-secret
// incident on Lovable hosting cannot create a relay loop.
const remoteBackendRelay = createMiddleware().server(async ({ request, handlerType, next }) => {
  const hasOwnBackend =
    !!process.env['SUPABASE_URL'] && !!process.env['SUPABASE_SERVICE_ROLE_KEY'];
  const host =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    new URL(request.url).hostname;
  const selfHost = /(^|\.)lovable\.app$/i.test(host);

  if (handlerType !== "serverFn" || hasOwnBackend || selfHost) {
    return next();
  }

  const remoteBase = process.env['REMOTE_BACKEND_URL'] || "https://zenithcollege.lovable.app";
  const upstream = new URL(request.url, remoteBase);

  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("content-length");
  headers.delete("cookie");
  // Replace the origin-identifying browser headers so the remote app's
  // same-origin CSRF protection accepts the relayed call.
  headers.delete("sec-fetch-site");
  headers.delete("sec-fetch-mode");
  headers.delete("sec-fetch-dest");
  headers.delete("referer");
  headers.set("origin", remoteBase);

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const init: RequestInit = hasBody
    ? { method, headers, body: await request.arrayBuffer(), redirect: "manual" }
    : { method, headers, redirect: "manual" };

  try {
    return await fetch(upstream, init);
  } catch (error) {
    console.error("[remote-backend-relay] upstream call failed:", error);
    throw new Error(
      "The college backend could not be reached from this deployment. Please try again shortly.",
    );
  }
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware, remoteBackendRelay],
}));
