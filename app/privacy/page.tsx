import type { Metadata } from "next";
import Link from "next/link";
import LegalLayout from "@/app/LegalLayout";

export const metadata: Metadata = {
  title: "Privacy Policy | XState",
  description: "Learn what information XState processes and how it is stored.",
};

export default function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy" updated="December 28, 2026">
      <p>
        This Privacy Policy explains how XState handles information when you use the XState focus
        workspace at <a href="https://x-state-puce.vercel.app">x-state-puce.vercel.app</a>.
      </p>

      <h2>Information we process</h2>
      <ul>
        <li>
          <strong>Account information:</strong> your email address and, when provided by your
          sign-in provider, your name and profile image. Supabase Auth manages authentication
          credentials; XState does not receive your email password in readable form.
        </li>
        <li>
          <strong>Workspace information:</strong> tasks, completed focus-session count, notes,
          display name, clock preference, selected background, and related workspace settings.
          A custom background image may be stored as part of these settings.
        </li>
        <li>
          <strong>Technical information:</strong> service providers that host and secure the
          application may process basic request and diagnostic information, such as IP address,
          browser details, and request timestamps.
        </li>
      </ul>

      <h2>Where information is stored</h2>
      <p>
        If you use XState as a guest, workspace information is stored in your browser, including
        local storage. If you sign in, workspace information is synchronized with Supabase and
        associated with your account. Supabase Auth uses browser storage and cookies to maintain
        your session. Google handles Google sign-in under its own privacy policy.
      </p>
      <p>
        The application is hosted by Vercel. When you select remote wallpaper images, your browser
        requests those images from Unsplash. These providers process information according to
        their own policies.
      </p>

      <h2>How we use information</h2>
      <p>
        Information is used to provide sign-in, maintain your session, save and synchronize your
        workspace, respond to account actions, and protect and troubleshoot the service. XState
        does not sell personal information and does not use advertising or analytics trackers.
      </p>

      <h2>Retention and deletion</h2>
      <p>
        Account and synchronized workspace information is kept while your account remains active.
        You can delete your account from Settings → Account; this removes the account and its
        synchronized workspace from Supabase. Guest data and browser copies are not automatically
        erased when an account is deleted. Remove those copies by clearing this site’s browser
        storage. Some technical logs may be retained by hosting and infrastructure providers for
        limited periods under their own retention practices.
      </p>

      <h2>Your choices</h2>
      <p>
        You can use the workspace without an account, choose whether to sign in with Google or
        email, and delete your account from the Account settings. You can also clear locally stored
        data through your browser settings. Depending on where you live, you may have additional
        rights regarding your personal information.
      </p>

      <h2>Security and third-party services</h2>
      <p>
        Account workspace records are protected by Supabase Row Level Security so that an account
        can access only its own record. Authentication, hosting, and remote image services are
        provided by third parties and are also subject to their security practices and privacy
        policies. No internet service can guarantee absolute security.
      </p>

      <h2>Changes and contact</h2>
      <p>
        This policy may be updated as the service changes. The current version and its effective
        date will be published on this page. To ask a question about privacy, contact the project
        maintainer through the{" "}
        <Link href="https://github.com/Disdainer0/XState/issues">XState project repository</Link>.
        Do not post passwords, authentication codes, or other sensitive personal information in a
        public issue.
      </p>
    </LegalLayout>
  );
}
