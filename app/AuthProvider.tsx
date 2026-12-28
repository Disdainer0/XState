"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import { authHandoffChannelName, authHandoffFailureMessages, type AuthHandoffFailureStage } from "@/utils/auth-handoff";

const authSyncStorageKey = "xstate-auth-sync";
const pendingHandoffStorageKey = "xstate-auth-handoff";
const handoffLifetimeMs = 10 * 60 * 1000;

type AuthSyncMessage = {
  type: "session";
  session: { access_token: string; refresh_token: string } | null;
};

type AuthHandoffMessage = {
  nonce: string;
  secret: string;
  accessToken: string;
  refreshToken: string;
};

type AuthHandoffDiagnosticMessage = {
  type: "xstate-auth-handoff-error";
  nonce: string;
  stage: AuthHandoffFailureStage;
};

type HandoffNavigationResult =
  | { ok: true }
  | { ok: false; stage: AuthHandoffFailureStage };

const handoffFailureStages = new Set<AuthHandoffFailureStage>([
  "origin",
  "nonce",
  "link.navigation",
  "location.replace",
  "handshake",
]);

function isAuthHandoffMessage(value: unknown): value is AuthHandoffMessage {
  return !!value &&
    typeof value === "object" &&
    "nonce" in value &&
    typeof value.nonce === "string" &&
    /^[\da-f-]{36}$/i.test(value.nonce) &&
    "secret" in value &&
    typeof value.secret === "string" &&
    /^[\da-f-]{36}$/i.test(value.secret) &&
    "accessToken" in value &&
    typeof value.accessToken === "string" &&
    "refreshToken" in value &&
    typeof value.refreshToken === "string";
}

function isAuthHandoffDiagnosticMessage(value: unknown): value is AuthHandoffDiagnosticMessage {
  return !!value &&
    typeof value === "object" &&
    "type" in value &&
    value.type === "xstate-auth-handoff-error" &&
    "nonce" in value &&
    typeof value.nonce === "string" &&
    "stage" in value &&
    typeof value.stage === "string" &&
    handoffFailureStages.has(value.stage as AuthHandoffFailureStage);
}

function isWindowProxy(source: MessageEventSource | null): source is WindowProxy {
  if (!source || typeof source !== "object") return false;
  try {
    return "location" in source && "closed" in source;
  } catch {
    return false;
  }
}

function isAuthSyncMessage(value: unknown): value is AuthSyncMessage {
  if (!value || typeof value !== "object" || !("type" in value) || value.type !== "session" || !("session" in value)) {
    return false;
  }
  return value.session === null || (
    !!value.session &&
    typeof value.session === "object" &&
    "access_token" in value.session &&
    typeof value.session.access_token === "string" &&
    "refresh_token" in value.session &&
    typeof value.session.refresh_token === "string"
  );
}

type AuthContextValue = {
  supabase: SupabaseClient;
  session: Session | null;
  user: Session["user"] | null;
  loading: boolean;
  handoffPending: boolean;
  handoffError: string;
  createHandoffUrl: (returnTo: string) => string;
  prepareHandoffNavigation: (url: string) => HandoffNavigationResult;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [handoffPending, setHandoffPending] = useState(false);
  const [handoffError, setHandoffError] = useState("");
  const [handoffNonce, setHandoffNonce] = useState<string | null>(null);
  const [handoffSecret, setHandoffSecret] = useState<string | null>(null);
  const expectedNonce = useRef<string | null>(null);
  const expectedSecret = useRef<string | null>(null);
  const expectedNonceExpiresAt = useRef<number | null>(null);
  const openedHandoffWindow = useRef<WindowProxy | null>(null);
  const handoffHandshakeTimeout = useRef<number | null>(null);
  const completedNonce = useRef<string | null>(null);
  const completedSecret = useRef<string | null>(null);
  const handoffInProgress = useRef(false);

  useEffect(() => {
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel("xstate-auth");
    let applyingRemoteSession = false;

    async function applyRemoteSession(remoteSession: AuthSyncMessage["session"]) {
      applyingRemoteSession = true;
      try {
        const result = remoteSession
          ? await supabase.auth.setSession({
            access_token: remoteSession.access_token,
            refresh_token: remoteSession.refresh_token,
          })
          : await supabase.auth.signOut({ scope: "local" });
        if (result.error) throw result.error;
      } catch (error) {
        console.error("Could not synchronize the XState session between tabs.", error);
      } finally {
        applyingRemoteSession = false;
      }
    }

    const onChannelMessage = (event: MessageEvent<unknown>) => {
      if (!isAuthSyncMessage(event.data)) return;
      void applyRemoteSession(event.data.session);
    };
    channel?.addEventListener("message", onChannelMessage);

    async function onStorageChange(event: StorageEvent) {
      if (channel || event.key !== authSyncStorageKey || !event.newValue) return;
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        console.error("Could not refresh the XState session after a cross-tab change.", error);
        return;
      }
      const remoteSession = data.session
        ? { access_token: data.session.access_token, refresh_token: data.session.refresh_token }
        : null;
      await applyRemoteSession(remoteSession);
    }
    window.addEventListener("storage", onStorageChange);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
      if (!applyingRemoteSession && event !== "INITIAL_SESSION") {
        const message: AuthSyncMessage = {
          type: "session",
          session: nextSession
            ? { access_token: nextSession.access_token, refresh_token: nextSession.refresh_token }
            : null,
        };
        if (channel) channel.postMessage(message);
        else window.localStorage.setItem(authSyncStorageKey, crypto.randomUUID());
      }
    });

    return () => {
      subscription.unsubscribe();
      channel?.removeEventListener("message", onChannelMessage);
      channel?.close();
      window.removeEventListener("storage", onStorageChange);
    };
  }, [supabase]);

  const createHandoffUrl = useCallback((returnTo: string) => {
    if (handoffHandshakeTimeout.current !== null) {
      window.clearTimeout(handoffHandshakeTimeout.current);
      handoffHandshakeTimeout.current = null;
    }
    const nonce = crypto.randomUUID();
    const secret = crypto.randomUUID();
    const expiresAt = Date.now() + handoffLifetimeMs;
    expectedNonce.current = nonce;
    expectedSecret.current = secret;
    expectedNonceExpiresAt.current = expiresAt;
    window.localStorage.setItem(pendingHandoffStorageKey, JSON.stringify({
      nonce,
      secret,
      expiresAt,
    }));
    setHandoffNonce(nonce);
    setHandoffSecret(secret);
    completedNonce.current = null;
    completedSecret.current = null;
    setHandoffError("");
    setHandoffPending(false);

    const handoff = new URL("/auth/handoff", window.location.origin);
    handoff.searchParams.set("nonce", nonce);
    handoff.searchParams.set("returnTo", returnTo);
    return handoff.toString();
  }, []);

  const prepareHandoffNavigation = useCallback((url: string): HandoffNavigationResult => {
    let handoff: URL;
    try {
      handoff = new URL(url, window.location.origin);
    } catch (error) {
      console.error("[XState auth handoff] URL parsing failed.", error);
      return { ok: false, stage: "origin" };
    }
    if (handoff.origin !== window.location.origin) {
      console.error("[XState auth handoff] Origin validation failed.", {
        expectedOrigin: window.location.origin,
        actualOrigin: handoff.origin,
      });
      return { ok: false, stage: "origin" };
    }
    if (!expectedNonce.current || handoff.searchParams.get("nonce") !== expectedNonce.current) {
      console.error("[XState auth handoff] Nonce validation failed.", {
        expectedNoncePresent: Boolean(expectedNonce.current),
        urlNoncePresent: Boolean(handoff.searchParams.get("nonce")),
      });
      return { ok: false, stage: "nonce" };
    }
    console.info("[XState auth handoff] Origin and nonce validated; native new-tab navigation is ready.", {
      userActivationActive: navigator.userActivation?.isActive ?? null,
      userAgent: navigator.userAgent,
    });
    openedHandoffWindow.current = null;
    if (handoffHandshakeTimeout.current !== null) {
      window.clearTimeout(handoffHandshakeTimeout.current);
    }
    handoffHandshakeTimeout.current = window.setTimeout(() => {
      if (expectedNonce.current !== handoff.searchParams.get("nonce")) return;
      handoffHandshakeTimeout.current = null;
      console.error("[XState auth handoff] Handshake timed out before the embed confirmed it.");
      setHandoffError(authHandoffFailureMessages.handshake);
    }, 15_000);
    return { ok: true };
  }, []);

  const clearPendingHandoff = useCallback((nonce: string) => {
    if (expectedNonce.current !== nonce) return;
    if (handoffHandshakeTimeout.current !== null) {
      window.clearTimeout(handoffHandshakeTimeout.current);
      handoffHandshakeTimeout.current = null;
    }
    expectedNonce.current = null;
    expectedSecret.current = null;
    expectedNonceExpiresAt.current = null;
    openedHandoffWindow.current = null;
    window.localStorage.removeItem(pendingHandoffStorageKey);
    setHandoffNonce(null);
    setHandoffSecret(null);
  }, []);

  const acceptHandoffSession = useCallback(async (
    message: AuthHandoffMessage,
    acknowledge: () => void | Promise<void>,
  ) => {
    if (message.nonce === completedNonce.current && message.secret === completedSecret.current) {
      try {
        await acknowledge();
        clearPendingHandoff(message.nonce);
        setHandoffError("");
      } catch (error) {
        setHandoffError(error instanceof Error ? error.message : "Could not confirm the XState session handoff.");
      }
      return;
    }

    if (
      message.nonce !== expectedNonce.current ||
      message.secret !== expectedSecret.current ||
      handoffInProgress.current
    ) return;
    if (!expectedNonceExpiresAt.current || expectedNonceExpiresAt.current <= Date.now()) {
      clearPendingHandoff(message.nonce);
      setHandoffError("The sign-in handoff expired. Start sign in again from the Notion embed.");
      return;
    }

    handoffInProgress.current = true;
    setHandoffPending(true);
    setHandoffError("");
    try {
      const { error } = await supabase.auth.setSession({
        access_token: message.accessToken,
        refresh_token: message.refreshToken,
      });
      if (error) throw error;

      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!data.session) throw new Error("The signed-in session could not be restored in this embed.");

      completedNonce.current = message.nonce;
      completedSecret.current = message.secret;
      await acknowledge();
      clearPendingHandoff(message.nonce);
      setHandoffError("");
    } catch (error) {
      setHandoffError(error instanceof Error ? error.message : "Could not restore the signed-in session in this embed.");
    } finally {
      handoffInProgress.current = false;
      setHandoffPending(false);
    }
  }, [clearPendingHandoff, supabase]);

  useEffect(() => {
    const storedHandoff = window.localStorage.getItem(pendingHandoffStorageKey);
    if (!storedHandoff) return;
    try {
      const value: unknown = JSON.parse(storedHandoff);
      if (
        value &&
        typeof value === "object" &&
        "nonce" in value &&
        typeof value.nonce === "string" &&
        /^[\da-f-]{36}$/i.test(value.nonce) &&
        "secret" in value &&
        typeof value.secret === "string" &&
        /^[\da-f-]{36}$/i.test(value.secret) &&
        "expiresAt" in value &&
        typeof value.expiresAt === "number" &&
        value.expiresAt > Date.now()
      ) {
        expectedNonce.current = value.nonce;
        expectedSecret.current = value.secret;
        expectedNonceExpiresAt.current = value.expiresAt;
        setHandoffNonce(value.nonce);
        setHandoffSecret(value.secret);
      } else {
        window.localStorage.removeItem(pendingHandoffStorageKey);
      }
    } catch {
      window.localStorage.removeItem(pendingHandoffStorageKey);
    }
  }, []);

  useEffect(() => {
    function receiveAuthSession(event: MessageEvent<unknown>) {
      const message = event.data;
      if (!message || typeof message !== "object" || !("type" in message)) return;
      if (message.type === "xstate-auth-handoff-error" && isAuthHandoffDiagnosticMessage(message)) {
        if (event.origin !== window.location.origin) {
          console.warn("[XState auth handoff] Ignored a diagnostic from an unexpected origin.", event.origin);
          return;
        }
        if (message.nonce !== expectedNonce.current) {
          console.warn("[XState auth handoff] Ignored a diagnostic with a stale nonce.");
          return;
        }
        if (openedHandoffWindow.current && event.source !== openedHandoffWindow.current) {
          console.warn("[XState auth handoff] Ignored a diagnostic from an unexpected browsing context.");
          return;
        }
        if (isWindowProxy(event.source)) openedHandoffWindow.current = event.source;
        console.error(`[XState auth handoff] Remote stage failed: ${message.stage}.`);
        setHandoffError(authHandoffFailureMessages[message.stage]);
        return;
      }
      if (message.type === "xstate-auth-handoff-ready" && "nonce" in message) {
        if (event.origin !== window.location.origin) {
          console.warn("[XState auth handoff] Handshake rejected: origin mismatch.", event.origin);
          return;
        }
        if (typeof message.nonce !== "string" || message.nonce !== expectedNonce.current) {
          console.warn("[XState auth handoff] Handshake rejected: nonce mismatch.");
          return;
        }
        if (openedHandoffWindow.current && event.source !== openedHandoffWindow.current) {
          console.warn("[XState auth handoff] Handshake rejected: unexpected browsing context.");
          return;
        }
        if (!isWindowProxy(event.source)) {
          console.error("[XState auth handoff] Handshake rejected: message source is not a WindowProxy.", {
            sourceType: event.source === null ? "null" : typeof event.source,
          });
          setHandoffError(authHandoffFailureMessages.handshake);
          return;
        }
        openedHandoffWindow.current = event.source;
        if (!expectedSecret.current || !expectedNonceExpiresAt.current || expectedNonceExpiresAt.current <= Date.now()) {
          console.error("[XState auth handoff] Handshake rejected: secret missing or handoff expired.");
          setHandoffError(authHandoffFailureMessages.handshake);
          return;
        }
        try {
          event.source.postMessage({
            type: "xstate-auth-handoff-init",
            nonce: message.nonce,
            secret: expectedSecret.current,
            expiresAt: expectedNonceExpiresAt.current,
          }, event.origin);
          console.info("[XState auth handoff] Handshake secret sent to the opened tab.");
        } catch (error) {
          console.error("[XState auth handoff] Could not send the handshake secret.", error);
          setHandoffError(authHandoffFailureMessages.handshake);
        }
        return;
      }
      if (message.type === "xstate-auth-handoff-initialized" && "nonce" in message) {
        if (
          event.origin === window.location.origin &&
          message.nonce === expectedNonce.current &&
          event.source === openedHandoffWindow.current
        ) {
          if (handoffHandshakeTimeout.current !== null) {
            window.clearTimeout(handoffHandshakeTimeout.current);
            handoffHandshakeTimeout.current = null;
          }
          setHandoffError("");
          console.info("[XState auth handoff] Embed confirmed the secure handshake.");
        } else {
          console.warn("[XState auth handoff] Ignored invalid handshake confirmation.");
        }
        return;
      }
      if (event.origin !== window.location.origin) return;
      if (message.type !== "xstate-auth-session" || !isAuthHandoffMessage(message)) return;
      if (openedHandoffWindow.current && event.source !== openedHandoffWindow.current) return;
      if (!openedHandoffWindow.current && isWindowProxy(event.source)) openedHandoffWindow.current = event.source;
      void acceptHandoffSession(message, () => {
        if (isWindowProxy(event.source)) {
          event.source.postMessage({
            type: "xstate-auth-session-ack",
            nonce: message.nonce,
            secret: message.secret,
          }, event.origin);
        }
      });
    }

    window.addEventListener("message", receiveAuthSession);
    return () => window.removeEventListener("message", receiveAuthSession);
  }, [acceptHandoffSession]);

  useEffect(() => {
    if (!handoffNonce || !handoffSecret) return;
    const channel = supabase
      .channel(authHandoffChannelName(handoffNonce, handoffSecret), {
        config: { broadcast: { self: false }, private: false },
      })
      .on("broadcast", { event: "session" }, ({ payload }) => {
        if (
          !isAuthHandoffMessage(payload) ||
          payload.nonce !== handoffNonce ||
          payload.secret !== handoffSecret
        ) return;
        void acceptHandoffSession(payload, async () => {
          const status = await channel.send({
            type: "broadcast",
            event: "session-ack",
            payload: { nonce: handoffNonce, secret: handoffSecret },
          });
          if (status !== "ok") throw new Error("The Notion embed did not confirm the session handoff.");
        });
      });

    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [acceptHandoffSession, handoffNonce, handoffSecret, supabase]);

  const value = useMemo<AuthContextValue>(() => ({
    supabase,
    session,
    user: session?.user ?? null,
    loading,
    handoffPending,
    handoffError,
    createHandoffUrl,
    prepareHandoffNavigation,
  }), [supabase, session, loading, handoffPending, handoffError, createHandoffUrl, prepareHandoffNavigation]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
