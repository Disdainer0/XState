"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function AuthPopupCallback() {
  const [status, setStatus] = useState("Completing Google sign in…");

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    window.history.replaceState({}, "", "/auth/popup-callback");

    if (!code || !window.opener) {
      setStatus("Could not return to XState. Close this window and try again.");
      return;
    }

    window.opener.postMessage(
      { type: "xstate-google-oauth-code", code },
      window.location.origin,
    );
    window.close();
    window.setTimeout(() => {
      if (!window.closed) setStatus("You can close this window and return to XState.");
    }, 500);
  }, []);

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <p className="auth-intro" role="status">{status}</p>
      </section>
    </main>
  );
}
