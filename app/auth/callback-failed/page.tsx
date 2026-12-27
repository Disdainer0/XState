import Link from "next/link";

export default function AuthCallbackFailed() {
  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <h1>Sign-in link expired</h1>
        <p className="auth-intro">This link is invalid or has expired. Return to XState and request a new one.</p>
        <Link className="auth-submit auth-result-link" href="/">RETURN TO XSTATE</Link>
      </section>
    </main>
  );
}
