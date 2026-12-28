import Link from "next/link";
import type { ReactNode } from "react";

type LegalLayoutProps = {
  title: string;
  updated: string;
  children: ReactNode;
};

export default function LegalLayout({ title, updated, children }: LegalLayoutProps) {
  return (
    <main className="legal-screen">
      <article className="legal-page">
        <header className="legal-header">
          <Link className="legal-brand" href="/">XSTATE</Link>
          <Link className="legal-home" href="/">Back to XState</Link>
        </header>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: {updated}</p>
        <div className="legal-content">{children}</div>
        <footer className="legal-footer">
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Service</Link>
          <Link href="/">XState</Link>
        </footer>
      </article>
    </main>
  );
}
