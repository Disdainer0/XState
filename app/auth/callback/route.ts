import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const popup = request.nextUrl.searchParams.get("popup") === "1";
  const requestedPath = request.nextUrl.searchParams.get("next") ?? "/";
  const requestedUrl = new URL(requestedPath, request.url);
  const nextPath = requestedPath.startsWith("/") && requestedUrl.origin === request.nextUrl.origin
    ? `${requestedUrl.pathname}${requestedUrl.search}${requestedUrl.hash}`
    : "/";

  if (!code) {
    return NextResponse.redirect(new URL("/auth/callback-failed", request.url));
  }

  if (popup) {
    const popupCallback = new URL("/auth/popup-callback", request.url);
    popupCallback.searchParams.set("code", code);
    return NextResponse.redirect(popupCallback);
  }

  const supabase = await createClient();
  const { data: exchanged, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError || !exchanged.session) {
    return NextResponse.redirect(new URL("/auth/callback-failed", request.url));
  }

  const { data: current, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !current.session) {
    return NextResponse.redirect(new URL("/auth/callback-failed", request.url));
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
