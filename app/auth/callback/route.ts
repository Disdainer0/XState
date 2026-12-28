import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/utils/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const popup = request.nextUrl.searchParams.get("popup") === "1";
  const requestedPath = request.nextUrl.searchParams.get("next") ?? "/";
  const nextPath = requestedPath.startsWith("/") && !requestedPath.startsWith("//")
    ? requestedPath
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
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(new URL("/auth/callback-failed", request.url));
  }

  return NextResponse.redirect(new URL(nextPath, request.url));
}
