import type { Metadata } from "next";
import Link from "next/link";
import LegalLayout from "@/app/LegalLayout";

export const metadata: Metadata = {
  title: "Terms of Service | XState",
  description: "Terms for using the XState focus workspace.",
};

export default function TermsPage() {
  return (
    <LegalLayout title="Terms of Service" updated="December 28, 2026">
      <p>
        These Terms of Service (“Terms”) apply when you access or use the XState focus workspace
        at <a href="https://x-state-puce.vercel.app">x-state-puce.vercel.app</a> (“XState” or the
        “Service”). By using the Service, you agree to these Terms. If you do not agree, do not use
        the Service.
      </p>

      <h2>The Service</h2>
      <p>
        XState provides focus timers, tasks, notes, workspace preferences, and related
        productivity features. The Service may be used as a guest or with an account. Features may
        change, become unavailable, or be discontinued.
      </p>

      <h2>Accounts</h2>
      <p>
        You are responsible for activity under your account and for keeping access to your
        sign-in methods secure. Authentication is provided by Supabase Auth and may use Google.
        Your use of those providers is also subject to their terms. You may sign out or request
        account deletion from Settings → Account.
      </p>

      <h2>Your workspace and content</h2>
      <p>
        You retain responsibility for the tasks, notes, images, and other content you add to
        XState. You authorize the Service and its infrastructure providers to store and process
        that content only as needed to provide, secure, and maintain the Service, as described in
        our <Link href="/privacy">Privacy Policy</Link>.
      </p>
      <p>
        Guest workspace data is stored separately in your browser and is not transferred when you
        sign in. Account workspace data is synchronized with your account. Keep your own copies
        of anything important; the Service is not a guaranteed backup service.
      </p>

      <h2>Acceptable use</h2>
      <p>
        Do not misuse the Service, interfere with its operation, attempt to access another
        person’s account or data, or use it in violation of applicable law. Do not upload content
        that you do not have the right to use.
      </p>

      <h2>Third-party services</h2>
      <p>
        XState relies on third-party services for hosting, authentication, and optional remote
        images. Those services are provided under their own terms and may be unavailable
        independently of XState.
      </p>

      <h2>Availability and disclaimers</h2>
      <p>
        XState is provided “as is” and “as available,” without a guarantee that it will be
        uninterrupted, error-free, or suitable for a particular purpose. To the extent permitted
        by law, the project maintainer disclaims implied warranties and is not liable for indirect
        or consequential losses arising from use of the Service or loss of locally stored data.
        Nothing in these Terms limits rights that cannot legally be limited.
      </p>

      <h2>Changes to these Terms</h2>
      <p>
        These Terms may be updated when the Service changes. The current version and its effective
        date will be published on this page. Continued use after an update means you accept the
        revised Terms.
      </p>

      <h2>Contact</h2>
      <p>
        For questions about these Terms, contact the project maintainer through the{" "}
        <Link href="https://github.com/Disdainer0/XState/issues">XState project repository</Link>.
      </p>
    </LegalLayout>
  );
}
