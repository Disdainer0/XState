"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";

const authSyncStorageKey = "xstate-auth-sync";

type AuthSyncMessage = {
  type: "session";
  session: { access_token: string; refresh_token: string } | null;
};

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
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [handoffPending, setHandoffPending] = useState(false);
  const [handoffError, setHandoffError] = useState("");
  const expectedNonce = useRef<string | null>(null);
  const completedNonce = useRef<string | null>(null);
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
    const nonce = crypto.randomUUID();
    expectedNonce.current = nonce;
    completedNonce.current = null;
    setHandoffError("");
    setHandoffPending(false);

    const handoff = new URL("/auth/handoff", window.location.origin);
    handoff.searchParams.set("nonce", nonce);
    handoff.searchParams.set("returnTo", returnTo);
    return handoff.toString();
  }, []);

  useEffect(() => {
    function acknowledge(event: MessageEvent<unknown>, nonce: string) {
      if (event.source instanceof Window) {
        event.source.postMessage({ type: "xstate-auth-session-ack", nonce }, event.origin);
      }
    }

    function receiveAuthSession(event: MessageEvent<unknown>) {
      if (event.origin !== window.location.origin || !event.data || typeof event.data !== "object" || !("type" in event.data)) return;
      if (
        event.data.type !== "xstate-auth-session" ||
        !("nonce" in event.data) ||
        typeof event.data.nonce !== "string" ||
        !("accessToken" in event.data) ||
        typeof event.data.accessToken !== "string" ||
        !("refreshToken" in event.data) ||
        typeof event.data.refreshToken !== "string"
      ) return;

      const { nonce, accessToken, refreshToken } = event.data;
      if (nonce === completedNonce.current) {
        acknowledge(event, nonce);
        return;
      }
      if (nonce !== expectedNonce.current || handoffInProgress.current) return;

      handoffInProgress.current = true;
      setHandoffPending(true);
      setHandoffError("");
      void (async () => {
        try {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;

          const { data, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          if (!data.session) throw new Error("The signed-in session could not be restored in this embed.");

          completedNonce.current = nonce;
          expectedNonce.current = null;
          acknowledge(event, nonce);
        } catch (error) {
          setHandoffError(error instanceof Error ? error.message : "Could not restore the signed-in session in this embed.");
        } finally {
          handoffInProgress.current = false;
          setHandoffPending(false);
        }
      })();
    }

    window.addEventListener("message", receiveAuthSession);
    return () => window.removeEventListener("message", receiveAuthSession);
  }, [supabase]);

  const value = useMemo<AuthContextValue>(() => ({
    supabase,
    session,
    user: session?.user ?? null,
    loading,
    handoffPending,
    handoffError,
    createHandoffUrl,
  }), [supabase, session, loading, handoffPending, handoffError, createHandoffUrl]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}
