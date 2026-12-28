"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";
import { sendSessionToOpener } from "@/utils/auth-handoff";

export default function AuthHandoffPage() {
  const supabase = useMemo(() => createClient(), []);
  const [status, setStatus] = useState("Returning your signed-in session to Notion…");

  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const nonce = search.get("nonce");
    const requestedReturnTo = search.get("returnTo");
    let returnTo = "/";
    if (requestedReturnTo?.startsWith("/")) {
      const returnUrl = new URL(requestedReturnTo, window.location.origin);
      if (returnUrl.origin === window.location.origin) {
        returnTo = `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`;
      }
    }
    if (!nonce || !/^[\da-f-]{36}$/i.test(nonce)) {
      setStatus("Sign in succeeded in this browser tab. Return to Notion and open XState sign in again to connect it.");
      return;
    }
    if (!window.opener) {
      setStatus("Sign in succeeded, but this tab could not connect to Notion. Return to Notion and open sign in in a new tab.");
      return;
    }

    let cancelled = false;
    let stopHandoff: (() => void) | undefined;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (cancelled) return;
      if (error) {
        setStatus(`Could not return your session to Notion: ${error.message}`);
        return;
      }
      if (!data.session) {
        setStatus("No active session was found. Return to Notion and try signing in again.");
        return;
      }

      setStatus("Signed in. Connecting this session to the Notion embed…");
      stopHandoff = sendSessionToOpener(window.opener!, nonce, data.session, (delivered) => {
        if (!cancelled) {
          if (delivered) {
            setStatus("You’re signed in. Return to Notion; the embedded workspace is now connected.");
            window.setTimeout(() => window.location.replace(returnTo), 700);
          } else {
            setStatus("Sign in worked, but Notion did not confirm the connection. Keep this tab open and reopen the XState link from Notion.");
          }
        }
      });
    }).catch((error: unknown) => {
      setStatus(`Could not return your session to Notion: ${error instanceof Error ? error.message : "Unknown error"}`);
    });
    return () => {
      cancelled = true;
      stopHandoff?.();
    };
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
