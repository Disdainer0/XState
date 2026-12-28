"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Eye, EyeOff, X } from "lucide-react";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";

type AuthMode = "signup" | "login" | "forgot";

type AuthPanelProps = {
  supabase: SupabaseClient;
  variant: "welcome" | "dialog";
  initialMode?: "signup" | "login";
  onGuest?: () => void;
  onClose?: () => void;
};

export default function AuthPanel({ supabase, variant, initialMode = "signup", onGuest, onClose }: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isEmbedded, setIsEmbedded] = useState(false);
  const [isHandoffTab, setIsHandoffTab] = useState(false);
  const [standaloneUrl, setStandaloneUrl] = useState("");
  const handoffNonce = useRef<string | null>(null);
  const completedHandoffNonce = useRef<string | null>(null);
  const handoffInProgress = useRef(false);
  const oauthStarted = useRef(false);

  useEffect(() => {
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

      const nonce = event.data.nonce;
      const accessToken = event.data.accessToken;
      const refreshToken = event.data.refreshToken;
      if (nonce === completedHandoffNonce.current) {
        acknowledgeHandoff(event, nonce);
        return;
      }
      if (nonce !== handoffNonce.current || handoffInProgress.current) return;

      handoffInProgress.current = true;
      setError("");
      setBusy(true);
      void (async () => {
        try {
          const { error: authError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (authError) throw authError;

          const { data, error: sessionError } = await supabase.auth.getSession();
          if (sessionError) throw sessionError;
          if (!data.session) throw new Error("The signed-in session could not be restored in this embed.");

          completedHandoffNonce.current = nonce;
          handoffNonce.current = null;
          acknowledgeHandoff(event, nonce);
        } catch (authError) {
          setError(authError instanceof Error ? authError.message : "Could not return the signed-in session to Notion.");
        } finally {
          handoffInProgress.current = false;
          setBusy(false);
        }
      })();
    }

    window.addEventListener("message", receiveAuthSession);
    function resetOAuthAttempt() {
      oauthStarted.current = false;
      setBusy(false);
    }
    window.addEventListener("pageshow", resetOAuthAttempt);
    const embedded = window.self !== window.top;
    setIsEmbedded(embedded);
    const search = new URLSearchParams(window.location.search);
    setIsHandoffTab(search.get("notionAuth") === "1");
    if (embedded) prepareStandaloneLink();
    return () => {
      window.removeEventListener("message", receiveAuthSession);
      window.removeEventListener("pageshow", resetOAuthAttempt);
    };
  }, [supabase]);

  function acknowledgeHandoff(event: MessageEvent<unknown>, nonce: string) {
    if (!(event.source instanceof Window)) return;
    event.source.postMessage({ type: "xstate-auth-session-ack", nonce }, event.origin);
  }

  function prepareStandaloneLink() {
    if (handoffNonce.current) return;
    const nonce = crypto.randomUUID();
    handoffNonce.current = nonce;
    const standalone = new URL(`${window.location.pathname}${window.location.search}`, window.location.origin);
    standalone.hash = window.location.hash;
    standalone.searchParams.set("notionAuth", "1");
    standalone.searchParams.set("handoffNonce", nonce);
    standalone.searchParams.set("returnTo", `${window.location.pathname}${window.location.search}${window.location.hash}`);
    setStandaloneUrl(standalone.toString());
  }

  function authCallbackUrl(nextPath: string) {
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", nextPath);
    return callback.toString();
  }

  function getHandoffNonce() {
    const search = new URLSearchParams(window.location.search);
    return search.get("notionAuth") === "1" ? search.get("handoffNonce") : null;
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: authCallbackUrl(getHandoffNonce() ? `/auth/handoff?nonce=${getHandoffNonce()}` : "/") },
        });
        if (authError) throw authError;
        if (!data.session) setMessage("Check your email to confirm your account.");
      } else if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
      } else {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: authCallbackUrl(getHandoffNonce() ? `/reset-password?handoffNonce=${getHandoffNonce()}` : "/reset-password"),
        });
        if (authError) throw authError;
        setMessage("If an account exists for this email, a password reset link is on its way.");
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Authentication failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const signInWithGoogle = useCallback(async () => {
    setError("");
    if (window.self !== window.top) {
      setIsEmbedded(true);
      prepareStandaloneLink();
      return;
    }
    if (oauthStarted.current) return;

    oauthStarted.current = true;
    setBusy(true);
    try {
      const search = new URLSearchParams(window.location.search);
      const externalHandoffNonce = getHandoffNonce();
      const returnTo = search.get("returnTo");
      const handoff = new URL("/auth/handoff", window.location.origin);
      if (externalHandoffNonce) handoff.searchParams.set("nonce", externalHandoffNonce);
      if (returnTo?.startsWith("/")) {
        const returnUrl = new URL(returnTo, window.location.origin);
        if (returnUrl.origin === window.location.origin) {
          handoff.searchParams.set("returnTo", `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`);
        }
      }
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: authCallbackUrl(externalHandoffNonce ? `${handoff.pathname}${handoff.search}` : "/"),
          queryParams: { prompt: "select_account" },
        },
      });
      if (authError) throw authError;
    } catch (authError) {
      oauthStarted.current = false;
      setError(authError instanceof Error ? authError.message : "Google sign in failed. Please try again.");
      setBusy(false);
    }
  }, [supabase]);

  return (
    <div className={`auth-screen ${variant === "dialog" ? "auth-screen-dialog" : ""}`} role={variant === "welcome" ? "main" : undefined}>
      <section className="auth-card" role={variant === "dialog" ? "dialog" : undefined} aria-modal={variant === "dialog" ? true : undefined} aria-label={mode === "signup" ? "Create an account" : mode === "login" ? "Log in" : "Reset password"}>
        {variant === "dialog" && <button className="auth-close" onClick={onClose} aria-label="Close sign in"><X size={18} /></button>}
        <Link className="auth-brand" href="/" aria-label="XState home">XSTATE</Link>
        {mode === "forgot" ? (
          <>
            <button className="auth-back" onClick={() => switchMode("login")}><ArrowLeft size={14} /> Back to log in</button>
            <h1>Reset your password</h1>
            <p className="auth-intro">We’ll email you a link to choose a new password.</p>
          </>
        ) : (
          <>
            <h1>{isHandoffTab ? "Sign in to connect XState" : variant === "welcome" ? "Make space for what matters." : mode === "signup" ? "Create your account" : "Welcome back"}</h1>
            <p className="auth-intro">{isHandoffTab ? "Choose your Google account and approve access. Your session will return to the Notion embed automatically." : variant === "welcome" ? "A quieter place to focus, one session at a time." : mode === "signup" ? "Your workspace, ready whenever you are." : "Log in to continue to your workspace."}</p>
          </>
        )}

        {mode !== "forgot" && (
          <>
            {isEmbedded && standaloneUrl ? (
              <a className="auth-google" href={standaloneUrl} target="_blank" rel="opener"><GoogleMark />Open XState sign-in in browser</a>
            ) : (
            <button className="auth-google" onClick={() => void signInWithGoogle()} disabled={busy}>
              <GoogleMark /> Увійти через Google
            </button>
            )}
            {isEmbedded && <p className="auth-standalone-help">Notion cannot share its browser session with the embedded app. Open XState in a browser tab, choose your Google account, and approve access.</p>}
            <div className="auth-separator"><span>OR</span></div>
          </>
        )}

        <form className="auth-form" onSubmit={(event) => void submit(event)}>
          <label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          {mode !== "forgot" && (
            <label>Password
              <span className="auth-password">
                <input type={showPassword ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
              </span>
            </label>
          )}
          {mode === "signup" && <label>Confirm password<input type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={6} required /></label>}
          {mode === "login" && <button className="auth-text-link auth-forgot" type="button" onClick={() => switchMode("forgot")}>Forgot password?</button>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          {message && <p className="auth-message" role="status"><Check size={14} />{message}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "PLEASE WAIT…" : mode === "signup" ? "SIGN UP" : mode === "login" ? "LOG IN" : "SEND RESET LINK"}</button>
        </form>

        {mode !== "forgot" && (
          <p className="auth-switch">
            {mode === "signup" ? "Have an account? " : "New to XState? "}
            <button className="auth-text-link" onClick={() => switchMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Log in" : "Create account"}</button>
          </p>
        )}
        {variant === "welcome" && <button className="auth-guest" onClick={onGuest}>Stay logged out <span aria-hidden="true">→</span></button>}
        <nav className="auth-policy-links" aria-label="Legal">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
        </nav>
      </section>
    </div>
  );
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" className="google-mark"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.25 5.48-4.72 7.18l7.62 5.91c4.45-4.11 7.14-10.16 7.14-17.56Z" /><path fill="#FBBC05" d="M10.53 28.59a14.4 14.4 0 0 1 0-9.18l-7.98-6.19a23.93 23.93 0 0 0 0 21.56l7.98-6.19Z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.89l-7.62-5.91c-2.12 1.42-4.84 2.26-8.28 2.26-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" /></svg>;
}
