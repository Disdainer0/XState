"use client";

import { type FormEvent, type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Eye, EyeOff, X } from "lucide-react";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { authHandoffFailureMessages } from "@/utils/auth-handoff";

type AuthMode = "signup" | "login" | "forgot";

type AuthPanelProps = {
  variant: "welcome" | "dialog";
  initialMode?: "signup" | "login";
  allowGuest?: boolean;
  onGuest?: () => void;
  onClose?: () => void;
};

export default function AuthPanel({ variant, initialMode = "signup", allowGuest = true, onGuest, onClose }: AuthPanelProps) {
  const { supabase, createHandoffUrl, prepareHandoffNavigation, handoffPending, handoffError } = useAuth();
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
  const [standaloneUrl, setStandaloneUrl] = useState<string | null>(null);
  const standaloneUrlRef = useRef<string | null>(null);
  const oauthStarted = useRef(false);

  const prepareStandaloneLink = useCallback(() => {
    if (!standaloneUrlRef.current) {
      standaloneUrlRef.current = createHandoffUrl(`${window.location.pathname}${window.location.search}${window.location.hash}`);
      setStandaloneUrl(standaloneUrlRef.current);
    }
    return standaloneUrlRef.current;
  }, [createHandoffUrl]);

  useEffect(() => {
    function resetOAuthAttempt() {
      oauthStarted.current = false;
      setBusy(false);
    }
    window.addEventListener("pageshow", resetOAuthAttempt);
    const embedded = window.self !== window.top;
    const search = new URLSearchParams(window.location.search);
    setIsEmbedded(embedded);
    setIsHandoffTab(window.location.pathname === "/auth/handoff" || search.get("notionAuth") === "1");
    if (embedded) prepareStandaloneLink();
    return () => {
      window.removeEventListener("pageshow", resetOAuthAttempt);
    };
  }, [prepareStandaloneLink]);

  function authCallbackUrl(nextPath: string) {
    const callback = new URL("/auth/callback", window.location.origin);
    callback.searchParams.set("next", nextPath);
    return callback.toString();
  }

  const getHandoffNonce = useCallback(() => {
    const search = new URLSearchParams(window.location.search);
    if (window.location.pathname === "/auth/handoff") return search.get("nonce");
    return search.get("notionAuth") === "1" ? search.get("handoffNonce") : null;
  }, []);

  const getHandoffNextPath = useCallback(() => {
    const nonce = getHandoffNonce();
    if (!nonce) return null;
    const search = new URLSearchParams(window.location.search);
    const handoff = new URL("/auth/handoff", window.location.origin);
    handoff.searchParams.set("nonce", nonce);
    const returnTo = search.get("returnTo");
    if (returnTo?.startsWith("/")) {
      const returnUrl = new URL(returnTo, window.location.origin);
      if (returnUrl.origin === window.location.origin) {
        handoff.searchParams.set("returnTo", `${returnUrl.pathname}${returnUrl.search}${returnUrl.hash}`);
      }
    }
    return `${handoff.pathname}${handoff.search}`;
  }, [getHandoffNonce]);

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
          options: { emailRedirectTo: authCallbackUrl(getHandoffNextPath() ?? "/") },
        });
        if (authError) throw authError;
        if (!data.session) setMessage("Check your email to confirm your account.");
      } else if (mode === "login") {
        const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
        if (authError) throw authError;
      } else {
        const handoffNonce = getHandoffNonce();
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: authCallbackUrl(handoffNonce ? `/reset-password?handoffNonce=${handoffNonce}` : "/reset-password"),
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
    if (oauthStarted.current) return;

    oauthStarted.current = true;
    setBusy(true);
    try {
      const externalHandoffNonce = getHandoffNonce();
      const handoffNextPath = getHandoffNextPath();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: authCallbackUrl(externalHandoffNonce ? handoffNextPath ?? "/" : "/"),
          queryParams: { prompt: "select_account" },
        },
      });
      if (authError) throw authError;
    } catch (authError) {
      oauthStarted.current = false;
      setError(authError instanceof Error ? authError.message : "Google sign in failed. Please try again.");
      setBusy(false);
    }
  }, [supabase, getHandoffNextPath, getHandoffNonce]);

  function handleEmbeddedGoogleSignIn(event: MouseEvent<HTMLAnchorElement>) {
    setError("");
    const handoffUrl = standaloneUrl ?? prepareStandaloneLink();
    if (!handoffUrl) {
      event.preventDefault();
      setError("Could not prepare the secure sign-in link. Reload XState and try again.");
      return;
    }
    event.currentTarget.href = handoffUrl;
    const result = prepareHandoffNavigation(handoffUrl);
    if (!result.ok) {
      event.preventDefault();
      setError(authHandoffFailureMessages[result.stage]);
      return;
    }
    console.info("[XState auth handoff] Allowing the browser's native target=_blank navigation.");
  }

  function handleGoogleSignIn() {
    setError("");
    if (window.self !== window.top) {
      setError("The secure Notion sign-in link is still initializing. Try again in a moment.");
      return;
    }
    void signInWithGoogle();
  }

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
            {isEmbedded ? (
              <a
                className="auth-google"
                href={standaloneUrl ?? "/"}
                target="_blank"
                rel="opener"
                onClick={handleEmbeddedGoogleSignIn}
              >
                <GoogleMark />Sign in with Google
              </a>
            ) : (
              <button className="auth-google" type="button" onClick={handleGoogleSignIn} disabled={busy}>
                <GoogleMark />Sign in with Google
              </button>
            )}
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
          {(error || handoffError) && <p className="auth-error" role="alert">{error || handoffError}</p>}
          {handoffPending && <p className="auth-message" role="status">Connecting your signed-in session…</p>}
          {message && <p className="auth-message" role="status"><Check size={14} />{message}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "PLEASE WAIT…" : mode === "signup" ? "SIGN UP" : mode === "login" ? "LOG IN" : "SEND RESET LINK"}</button>
        </form>

        {mode !== "forgot" && (
          <p className="auth-switch">
            {mode === "signup" ? "Have an account? " : "New to XState? "}
            <button className="auth-text-link" onClick={() => switchMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Log in" : "Create account"}</button>
          </p>
        )}
        {variant === "welcome" && allowGuest && <button className="auth-guest" onClick={onGuest}>Stay logged out <span aria-hidden="true">→</span></button>}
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
