import type { Session } from "@supabase/supabase-js";

export type AuthHandoffFailureStage = "origin" | "nonce" | "link.navigation" | "location.replace" | "handshake";

export const authHandoffFailureMessages: Record<AuthHandoffFailureStage, string> = {
  origin: "Sign-in was stopped because the handoff URL does not match this XState site. Reload the embed and try again.",
  nonce: "Sign-in was stopped because the handoff link expired or no longer matches this sign-in attempt. Reload the embed and try again.",
  "link.navigation": "The sign-in tab did not connect to this embed. Your browser may have blocked the new-tab link; check its pop-up and link settings.",
  "location.replace": "The XState sign-in tab opened, but could not navigate to the secure handoff page. Check your browser site settings and try again.",
  handshake: "The XState tab opened, but could not establish a secure connection to the Notion embed. Keep both tabs open and try again.",
};

export function safeInternalPath(value: string | null, fallback = "/") {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }

  try {
    const url = new URL(value, "https://xstate.invalid");
    if (url.origin !== "https://xstate.invalid" || url.pathname.startsWith("//")) {
      return fallback;
    }
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

export function authHandoffSecretStorageKey(nonce: string) {
  return `xstate-auth-handoff-secret:${nonce}`;
}

type HandoffMessage = {
  type: "xstate-auth-session";
  nonce: string;
  secret: string;
  accessToken: string;
  refreshToken: string;
};

export function sendSessionToOpener(
  opener: Window,
  nonce: string,
  secret: string,
  session: Session,
  onComplete?: (delivered: boolean) => void,
) {
  let attempts = 0;
  let interval: number | undefined;
  let completed = false;
  const message: HandoffMessage = {
    type: "xstate-auth-session",
    nonce,
    secret,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
  };

  function cleanup(delivered: boolean, notify = true) {
    if (completed) return;
    completed = true;
    if (interval !== undefined) window.clearInterval(interval);
    window.removeEventListener("message", receiveAcknowledgement);
    if (delivered) window.sessionStorage.removeItem(authHandoffSecretStorageKey(nonce));
    if (notify) onComplete?.(delivered);
  }

  function receiveAcknowledgement(event: MessageEvent<unknown>) {
    if (
      event.origin === window.location.origin &&
      event.source === opener &&
      event.data &&
      typeof event.data === "object" &&
      "type" in event.data &&
      event.data.type === "xstate-auth-session-ack" &&
      "nonce" in event.data &&
      event.data.nonce === nonce &&
      "secret" in event.data &&
      event.data.secret === secret
    ) {
      cleanup(true);
    }
  }

  function send() {
    attempts += 1;
    try {
      opener.postMessage(message, window.location.origin);
    } catch {
      cleanup(false);
      return;
    }
    if (attempts >= 20) cleanup(false);
  }

  window.addEventListener("message", receiveAcknowledgement);
  send();
  if (!completed && attempts < 20) interval = window.setInterval(send, 500);
  return () => cleanup(false, false);
}
