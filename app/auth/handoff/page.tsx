"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

export default function AuthHandoffPage() {
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState("Returning your signed-in session to Notion…");

  useEffect(() => {
    const nonce = new URLSearchParams(window.location.search).get("nonce");
    if (!nonce || !/^[\da-f-]{36}$/i.test(nonce) || !window.opener) {
      setStatus("Sign in succeeded. Return to the Notion tab; you can close this tab.");
      return;
    }

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        setStatus(`Could not return your session to Notion: ${error.message}`);
        return;
      }
      if (!data.session) {
        setStatus("No active session was found. Return to Notion and try signing in again.");
        return;
      }

      window.opener.postMessage({
        type: "xstate-auth-session",
        nonce,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
      }, window.location.origin);
      setStatus("You’re signed in. Return to the Notion tab; you can close this tab.");
    }).catch((error: unknown) => {
      setStatus(`Could not return your session to Notion: ${error instanceof Error ? error.message : "Unknown error"}`);
    });
  }, [supabase]);

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <p className="auth-intro" role="status">{status}</p>
      </section>
    </main>
  );
}
