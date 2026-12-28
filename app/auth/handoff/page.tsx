"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/app/AuthProvider";
import { authHandoffSecretStorageKey, sendSessionToOpener, sendSessionViaRealtime } from "@/utils/auth-handoff";

export default function AuthHandoffPage() {
  const { supabase, session, loading } = useAuth();
  const [status, setStatus] = useState("Checking your XState session…");
  const [handoffSecret, setHandoffSecret] = useState<string | null>(null);
  const [handoffExpiresAt, setHandoffExpiresAt] = useState<number | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const oauthStarted = useRef(false);

  useEffect(() => {
    const nonce = new URLSearchParams(window.location.search).get("nonce");
    if (!nonce || !/^[\da-f-]{36}$/i.test(nonce)) return;

    const storageKey = authHandoffSecretStorageKey(nonce);
    const stored = window.sessionStorage.getItem(storageKey);
    if (stored) {
      try {
        const value: unknown = JSON.parse(stored);
        if (
          value &&
          typeof value === "object" &&
          "secret" in value &&
          typeof value.secret === "string" &&
          /^[\da-f-]{36}$/i.test(value.secret) &&
          "expiresAt" in value &&
          typeof value.expiresAt === "number" &&
          value.expiresAt > Date.now()
        ) {
          setHandoffSecret(value.secret);
          setHandoffExpiresAt(value.expiresAt);
          return;
        }
        window.sessionStorage.removeItem(storageKey);
      } catch {
        window.sessionStorage.removeItem(storageKey);
      }
    }

    const opener = window.opener;
    if (!opener) {
      setConnectionError("This tab is not connected to the Notion embed. Open sign in from inside the embed.");
      return;
    }

    let attempts = 0;
    const requestSecret = () => {
      attempts += 1;
      opener.postMessage({ type: "xstate-auth-handoff-ready", nonce }, window.location.origin);
    };
    const timeout = window.setTimeout(() => {
      if (!window.sessionStorage.getItem(storageKey)) {
        setConnectionError("Could not establish a secure connection to the Notion embed. Open sign in again from Notion.");
      }
    }, 11_000);
    const receiveSecret = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== opener ||
        !event.data ||
        typeof event.data !== "object" ||
        !("type" in event.data) ||
        event.data.type !== "xstate-auth-handoff-init" ||
        !("nonce" in event.data) ||
        event.data.nonce !== nonce ||
        !("secret" in event.data) ||
        typeof event.data.secret !== "string" ||
        !/^[\da-f-]{36}$/i.test(event.data.secret) ||
        !("expiresAt" in event.data) ||
        typeof event.data.expiresAt !== "number" ||
        event.data.expiresAt <= Date.now()
      ) return;

      const handoffSecretValue = event.data.secret;
      const expiresAt = event.data.expiresAt;
      window.sessionStorage.setItem(storageKey, JSON.stringify({ secret: handoffSecretValue, expiresAt }));
      setHandoffSecret(handoffSecretValue);
      setHandoffExpiresAt(expiresAt);
      setConnectionError("");
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      opener.postMessage({ type: "xstate-auth-handoff-initialized", nonce }, window.location.origin);
    };

    window.addEventListener("message", receiveSecret);
    const interval = window.setInterval(() => {
      if (attempts < 20) requestSecret();
      else window.clearInterval(interval);
    }, 500);
    requestSecret();
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      window.removeEventListener("message", receiveSecret);
    };
  }, []);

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
      return;
    }
    if (connectionError) {
      setStatus(connectionError);
      return;
    }
    if (!handoffSecret || !handoffExpiresAt || handoffExpiresAt <= Date.now()) {
      setStatus("Establishing a secure connection to the Notion embed…");
      return;
    }
    if (!session) {
      if (search.get("oauthReturned") === "1") {
        setStatus("Google sign-in returned, but XState could not restore the session. Return to Notion and try again.");
        return;
      }
      if (oauthStarted.current) return;

      oauthStarted.current = true;
      setStatus("Redirecting to Google…");
      const next = new URL("/auth/handoff", window.location.origin);
      next.searchParams.set("nonce", nonce);
      next.searchParams.set("oauthReturned", "1");
      next.searchParams.set("returnTo", returnTo);
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", `${next.pathname}${next.search}`);
      void supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callback.toString(),
          queryParams: { prompt: "select_account" },
        },
      }).then(({ error }) => {
        if (error) throw error;
      }).catch((error: unknown) => {
        oauthStarted.current = false;
        setStatus(`Could not start Google sign in: ${error instanceof Error ? error.message : "Unknown error"}`);
      });
      return;
    }

    let active = true;
    let fallbackStarted = false;
    let stopRealtimeHandoff: (() => void) | undefined;
    const finishHandoff = () => {
      if (!active) return;
      setStatus("Connected. Returning to XState…");
      window.setTimeout(() => window.location.replace(returnTo), 700);
    };
    const startRealtimeHandoff = () => {
      if (!active || fallbackStarted) return;
      fallbackStarted = true;
      setStatus("Connecting your session securely to the Notion embed…");
      stopRealtimeHandoff = sendSessionViaRealtime(supabase, nonce, handoffSecret, session, (delivered) => {
        if (!active) return;
        if (delivered) finishHandoff();
        else setStatus("XState could not confirm the session handoff. Keep this tab open and reopen sign in from Notion.");
      });
    };

    let stopWindowHandoff: (() => void) | undefined;
    if (window.opener) {
      setStatus("Signed in. Connecting this session to the Notion embed…");
      stopWindowHandoff = sendSessionToOpener(window.opener, nonce, handoffSecret, session, (delivered) => {
        if (delivered) finishHandoff();
        else startRealtimeHandoff();
      });
    } else {
      startRealtimeHandoff();
    }

    return () => {
      active = false;
      stopWindowHandoff?.();
      stopRealtimeHandoff?.();
    };
  }, [connectionError, handoffExpiresAt, handoffSecret, loading, session, supabase]);

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <p className="auth-intro" role="status">{status}</p>
      </section>
    </main>
  );
}
