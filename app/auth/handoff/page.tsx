"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/app/AuthProvider";
import { sendSessionToOpener } from "@/utils/auth-handoff";
import AuthPanel from "@/app/AuthPanel";

export default function AuthHandoffPage() {
  const { session, loading } = useAuth();
  const [status, setStatus] = useState("Checking your XState session…");
  const [needsSignIn, setNeedsSignIn] = useState(false);

  useEffect(() => {
    if (loading) return;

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
      setStatus("This sign-in link is invalid. Return to the Notion embed and open XState sign in again.");
      setNeedsSignIn(false);
      return;
    }
    if (!window.opener) {
      setStatus("This tab is not connected to the Notion embed. Open sign in from inside the embed.");
      setNeedsSignIn(false);
      return;
    }
    if (!session) {
      setNeedsSignIn(true);
      return;
    }

    setNeedsSignIn(false);
    setStatus("Signed in. Connecting this session to the Notion embed…");
    const stopHandoff = sendSessionToOpener(window.opener, nonce, session, (delivered) => {
      if (delivered) {
        setStatus("Connected. Returning to XState…");
        window.setTimeout(() => window.location.replace(returnTo), 700);
      } else {
        setStatus("XState could not confirm the session handoff. Keep this tab open and reopen sign in from Notion.");
      }
    });
    return stopHandoff;
  }, [loading, session]);

  if (needsSignIn) {
    return <AuthPanel variant="welcome" allowGuest={false} />;
  }

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <p className="auth-intro" role="status">{status}</p>
      </section>
    </main>
  );
}
