import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";

function callbackFailure(request: NextRequest, reason: string) {
  const url = new URL("/auth/callback-failed", request.url);
  url.searchParams.set("reason", reason);
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const requestedPath = request.nextUrl.searchParams.get("next") ?? "/";
  const requestedUrl = new URL(requestedPath, request.url);
  const nextPath = requestedPath.startsWith("/") && requestedUrl.origin === request.nextUrl.origin
    ? `${requestedUrl.pathname}${requestedUrl.search}${requestedUrl.hash}`
    : "/";

  if (!code) {
    const providerError = request.nextUrl.searchParams.get("error");
    console.error("OAuth callback returned without an authorization code.", {
      providerError,
      providerErrorCode: request.nextUrl.searchParams.get("error_code"),
    });
    return callbackFailure(request, "missing_code");
  }

  const supabase = await createClient();
  const { data: exchanged, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError || !exchanged.session) {
    console.error("Could not exchange the OAuth callback code for a session.", exchangeError
      ? {
        code: exchangeError.code,
        status: exchangeError.status,
        message: exchangeError.message,
      }
      : { message: "Supabase did not return a session." });
    return callbackFailure(request, "exchange_failed");
  }

  const { data: current, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !current.session) {
    console.error("OAuth callback exchanged successfully but the session could not be restored.", sessionError
      ? {
        code: sessionError.code,
        status: sessionError.status,
        message: sessionError.message,
      }
      : { message: "The current Supabase session is missing." });
    return callbackFailure(request, "session_missing");
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
