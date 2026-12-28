import type { Session } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AuthHandoffFailureStage = "origin" | "nonce" | "link.navigation" | "location.replace" | "handshake";

export const authHandoffFailureMessages: Record<AuthHandoffFailureStage, string> = {
  origin: "Sign-in was stopped because the handoff URL does not match this XState site. Reload the embed and try again.",
  nonce: "Sign-in was stopped because the handoff link expired or no longer matches this sign-in attempt. Reload the embed and try again.",
  "link.navigation": "The sign-in tab did not connect to this embed. Your browser may have blocked the new-tab link; check its pop-up and link settings.",
  "location.replace": "The XState sign-in tab opened, but could not navigate to the secure handoff page. Check your browser site settings and try again.",
  handshake: "The XState tab opened, but could not establish a secure connection to the Notion embed. Keep both tabs open and try again.",
};

export function authHandoffChannelName(nonce: string, secret: string) {
  return `xstate-auth-handoff:${nonce}:${secret}`;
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

export function sendSessionViaRealtime(
  supabase: SupabaseClient,
  nonce: string,
  secret: string,
  session: Session,
  onComplete?: (delivered: boolean) => void,
) {
  const channel = supabase.channel(authHandoffChannelName(nonce, secret), {
    config: { broadcast: { self: false }, private: false },
  });
  let attempts = 0;
  let interval: number | undefined;
  let timeout: number | undefined;
  let sending = false;
  let completed = false;

  function cleanup(delivered: boolean) {
    if (completed) return;
    completed = true;
    if (interval !== undefined) window.clearInterval(interval);
    if (timeout !== undefined) window.clearTimeout(timeout);
    if (delivered) window.sessionStorage.removeItem(authHandoffSecretStorageKey(nonce));
    void supabase.removeChannel(channel).then((status) => {
      if (status !== "ok") console.error("Could not close the XState auth handoff channel.", status);
    });
    onComplete?.(delivered);
  }

  channel.on("broadcast", { event: "session-ack" }, ({ payload }) => {
    if (
      payload &&
      typeof payload === "object" &&
      "nonce" in payload &&
      payload.nonce === nonce &&
      "secret" in payload &&
      payload.secret === secret
    ) cleanup(true);
  });

  async function send() {
    if (completed || sending || attempts >= 20) return;
    sending = true;
    attempts += 1;
    try {
      const status = await channel.send({
        type: "broadcast",
        event: "session",
        payload: {
          nonce,
          secret,
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
        },
      });
      if (status === "error" && attempts >= 20) cleanup(false);
    } catch (error) {
      console.error("Could not send the XState auth handoff message.", error);
      if (attempts >= 20) cleanup(false);
    } finally {
      sending = false;
    }
  }

  channel.subscribe((status) => {
    if (status === "SUBSCRIBED") {
      void send();
      if (interval === undefined) interval = window.setInterval(() => void send(), 500);
      if (timeout === undefined) timeout = window.setTimeout(() => cleanup(false), 12_000);
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
      cleanup(false);
    }
  });

  return () => cleanup(false);
}
