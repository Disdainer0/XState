import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { safeInternalPath } from "@/utils/auth-handoff";

function callbackFailure(request: NextRequest, reason: string, errorCode?: string) {
  const url = new URL("/auth/callback-failed", request.url);
  url.searchParams.set("reason", reason);
  if (errorCode && /^[a-zA-Z0-9_-]{1,64}$/.test(errorCode)) {
    url.searchParams.set("errorCode", errorCode);
  }
  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const nextPath = safeInternalPath(request.nextUrl.searchParams.get("next"));

  if (!code) {
    const providerError = request.nextUrl.searchParams.get("error");
    console.error("OAuth callback returned without an authorization code.", {
      providerError,
      providerErrorCode: request.nextUrl.searchParams.get("error_code"),
    });
    return callbackFailure(request, "missing_code");
  }

  const supabase = await createClient();
  const flowId = request.nextUrl.searchParams.get("sb_flow_id");
  const { data: exchanged, error: exchangeError } = await supabase.auth.exchangeCodeForSession(
    code,
    flowId ? { flowId } : undefined,
  );
  if (exchangeError || !exchanged.session) {
    console.error("Could not exchange the OAuth callback code for a session.", exchangeError
      ? {
        code: exchangeError.code,
        status: exchangeError.status,
        message: exchangeError.message,
        hasPkceVerifierCookie: request.cookies.getAll().some(({ name }) => name.endsWith("-code-verifier")),
      }
      : { message: "Supabase did not return a session." });
    return callbackFailure(request, "exchange_failed", exchangeError?.code);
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
