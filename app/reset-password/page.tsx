"use client";

import { type FormEvent, useEffect, useMemo, useState } from "react";
import { Check } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/utils/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) setError(sessionError.message);
      else if (!data.session) setError("This password reset link is invalid or has expired.");
      setReady(true);
    });
  }, [supabase]);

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
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          window.opener.postMessage({
            type: "xstate-auth-session",
            nonce: handoffNonce,
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
          }, window.location.origin);
        }
      }
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <h1>Choose a new password</h1>
        {!ready ? <p className="auth-intro">Checking your reset link…</p> : complete ? (
          <>
            <p className="auth-message"><Check size={14} />Your password has been updated.</p>
            <Link className="auth-submit auth-result-link" href="/">CONTINUE TO XSTATE</Link>
          </>
        ) : (
          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            <label>New password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required /></label>
            <label>Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={6} required /></label>
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="submit" disabled={busy || !ready}>{busy ? "PLEASE WAIT…" : "UPDATE PASSWORD"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
