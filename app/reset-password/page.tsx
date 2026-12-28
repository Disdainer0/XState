"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/app/AuthProvider";

export default function ResetPasswordPage() {
  const { supabase, session, loading } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    if (!loading && !session) setError("This password reset link is invalid or has expired.");
  }, [loading, session]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) setError(updateError.message);
    else {
      setComplete(true);
      const handoffNonce = new URLSearchParams(window.location.search).get("handoffNonce");
      if (handoffNonce && /^[\da-f-]{36}$/i.test(handoffNonce) && window.opener) {
        const handoff = new URL("/auth/handoff", window.location.origin);
        handoff.searchParams.set("nonce", handoffNonce);
        handoff.searchParams.set("returnTo", "/");
        router.replace(handoff.toString());
      }
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <h1>Choose a new password</h1>
        {loading ? <p className="auth-intro">Checking your reset link…</p> : complete ? (
          <>
            <p className="auth-message"><Check size={14} />Your password has been updated.</p>
            <Link className="auth-submit auth-result-link" href="/">CONTINUE TO XSTATE</Link>
          </>
        ) : (
          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            <label>New password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required /></label>
            <label>Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={6} required /></label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy || loading || !session}>{busy ? "PLEASE WAIT…" : "UPDATE PASSWORD"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
