"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/app/AuthProvider";
import {
  authHandoffFailureMessages,
  authHandoffSecretStorageKey,
  sendSessionToOpener,
  sendSessionViaRealtime,
  type AuthHandoffFailureStage,
} from "@/utils/auth-handoff";

export default function AuthHandoffPage() {
  const { supabase, session, loading } = useAuth();
  const [status, setStatus] = useState("Checking your XState session…");
  const [handoffSecret, setHandoffSecret] = useState<string | null>(null);
  const [handoffExpiresAt, setHandoffExpiresAt] = useState<number | null>(null);
  const [connectionError, setConnectionError] = useState("");
  const oauthStarted = useRef(false);

  useEffect(() => {
    const bootstrap = new URLSearchParams(window.location.hash.slice(1));
    const bootstrapSecret = bootstrap.get("handoffSecret");
    const bootstrapExpiresAt = Number(bootstrap.get("handoffExpiresAt"));
    const hasBootstrap = bootstrap.has("handoffSecret") || bootstrap.has("handoffExpiresAt");
    if (hasBootstrap) {
      try {
        window.history.replaceState(
          window.history.state,
          "",
          `${window.location.pathname}${window.location.search}`,
        );
      } catch (error) {
        console.error("[XState auth handoff] Could not remove bootstrap fragment from browser history.", error);
        setConnectionError("The browser could not clear the temporary sign-in data from the address bar. Try again.");
        return;
      }
    }

    const nonce = new URLSearchParams(window.location.search).get("nonce");
    if (!nonce || !/^[\da-f-]{36}$/i.test(nonce)) {
      console.error("[XState auth handoff] Handshake failed: URL nonce is missing or malformed.");
      setStatus("This sign-in link is invalid. Return to the Notion embed and open sign in again.");
      return;
    }

    const storageKey = authHandoffSecretStorageKey(nonce);
    let stored: string | null;
    try {
      stored = window.sessionStorage.getItem(storageKey);
    } catch (error) {
      console.error("[XState auth handoff] Handshake failed: sessionStorage could not be read.", error);
      setConnectionError("This browser could not read the secure sign-in state. Enable site storage and try again.");
      return;
    }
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

    if (hasBootstrap) {
      if (
        !bootstrapSecret ||
        !/^[\da-f-]{36}$/i.test(bootstrapSecret) ||
        !Number.isFinite(bootstrapExpiresAt) ||
        bootstrapExpiresAt <= Date.now()
      ) {
        console.error("[XState auth handoff] Bootstrap fragment is malformed or expired.");
        setConnectionError("The secure sign-in link is invalid or expired. Start sign in again from the Notion embed.");
        return;
      }
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify({
          secret: bootstrapSecret,
          expiresAt: bootstrapExpiresAt,
        }));
      } catch (error) {
        console.error("[XState auth handoff] Could not save the handoff secret in sessionStorage.", error);
        setConnectionError("This browser could not store the secure sign-in state. Enable site storage and try again.");
        return;
      }
      setHandoffSecret(bootstrapSecret);
      setHandoffExpiresAt(bootstrapExpiresAt);
      console.info("[XState auth handoff] Restored one-time handoff secret from the URL fragment.");
      if (window.opener) {
        try {
          window.opener.postMessage(
            { type: "xstate-auth-handoff-initialized", nonce },
            window.location.origin,
          );
        } catch (error) {
          console.warn("[XState auth handoff] Could not acknowledge fragment bootstrap to the embed.", error);
        }
      }
      return;
    }

    const opener = window.opener;
    if (!opener) {
      console.error("[XState auth handoff] Handshake failed: window.opener is unavailable before OAuth.");
      setConnectionError(authHandoffFailureMessages.handshake);
      return;
    }

    let attempts = 0;
    let handshakeCompleted = false;
    const reportFailure = (stage: AuthHandoffFailureStage) => {
      try {
        opener.postMessage({ type: "xstate-auth-handoff-error", nonce, stage }, window.location.origin);
      } catch (error) {
        console.error(`[XState auth handoff] Could not report ${stage} failure to the embed.`, error);
      }
    };
    const requestSecret = () => {
      attempts += 1;
      try {
        opener.postMessage({ type: "xstate-auth-handoff-ready", nonce }, window.location.origin);
      } catch (error) {
        console.error("[XState auth handoff] Handshake request via postMessage failed.", error);
        reportFailure("handshake");
        setConnectionError(authHandoffFailureMessages.handshake);
        handshakeCompleted = true;
        window.clearInterval(interval);
        window.clearTimeout(timeout);
      }
    };
    const timeout = window.setTimeout(() => {
      let secretStored = false;
      try {
        secretStored = Boolean(window.sessionStorage.getItem(storageKey));
      } catch (error) {
        console.error("[XState auth handoff] Could not verify the stored handshake secret.", error);
      }
      if (!secretStored && !handshakeCompleted) {
        console.error("[XState auth handoff] Handshake timed out waiting for the embed.");
        reportFailure("handshake");
        setConnectionError(authHandoffFailureMessages.handshake);
      }
    }, 11_000);
    const receiveSecret = (event: MessageEvent<unknown>) => {
      if (
        event.data &&
        typeof event.data === "object" &&
        "type" in event.data &&
        event.data.type === "xstate-auth-handoff-init"
      ) {
        if (event.origin !== window.location.origin) {
          console.warn("[XState auth handoff] Ignored handshake secret from an unexpected origin.", event.origin);
          return;
        }
        if (event.source !== opener) {
          console.warn("[XState auth handoff] Ignored handshake secret from an unexpected browsing context.");
          return;
        }
      }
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
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify({ secret: handoffSecretValue, expiresAt }));
      } catch (error) {
        console.error("[XState auth handoff] Handshake failed: sessionStorage could not save the secret.", error);
        reportFailure("handshake");
        setConnectionError(authHandoffFailureMessages.handshake);
        return;
      }
      handshakeCompleted = true;
      setHandoffSecret(handoffSecretValue);
      setHandoffExpiresAt(expiresAt);
      setConnectionError("");
      console.info("[XState auth handoff] Secure handshake completed.");
      window.clearInterval(interval);
      window.clearTimeout(timeout);
      try {
        opener.postMessage({ type: "xstate-auth-handoff-initialized", nonce }, window.location.origin);
      } catch (error) {
        console.error("[XState auth handoff] Could not acknowledge handshake completion.", error);
      }
    };

    window.addEventListener("message", receiveSecret);
    const interval = window.setInterval(() => {
      if (attempts < 20 && !handshakeCompleted) requestSecret();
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
      window.setTimeout(() => {
        try {
          window.location.replace(returnTo);
        } catch (error) {
          console.error("[XState auth handoff] location.replace() back to XState failed.", error);
          setStatus("Your session was transferred, but this tab could not return to XState. Close it and check the Notion embed.");
        }
      }, 700);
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
