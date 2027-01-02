import Link from "next/link";

const failureMessages: Record<string, string> = {
  missing_code: "Google did not return an authorization code. Check the Supabase and Google redirect URL settings, then try again.",
  exchange_failed: "Supabase could not verify Google's response. The sign-in code may be invalid, already used, or its PKCE verifier may be missing.",
  session_missing: "Google approved sign-in, but XState could not restore the Supabase session. Please try signing in again.",
};

export default async function AuthCallbackFailed({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; errorCode?: string }>;
}) {
  const { reason, errorCode } = await searchParams;
  const message = reason ? failureMessages[reason] : undefined;

  return (
    <main className="auth-screen">
      <section className="auth-card auth-result">
        <Link className="auth-brand" href="/">XSTATE</Link>
        <h1>Could not complete sign-in</h1>
        <p className="auth-intro">{message ?? "The sign-in callback failed. Return to XState and try signing in again."}</p>
        {errorCode && /^[a-zA-Z0-9_-]{1,64}$/.test(errorCode) &&
          <p className="auth-intro">Supabase error code: {errorCode}</p>}
        <Link className="auth-submit auth-result-link" href="/">RETURN TO XSTATE</Link>
      </section>
    </main>
  );
}
