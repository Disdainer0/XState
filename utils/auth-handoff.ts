import type { Session } from "@supabase/supabase-js";

type HandoffMessage = {
  type: "xstate-auth-session";
  nonce: string;
  accessToken: string;
  refreshToken: string;
};

export function sendSessionToOpener(
  opener: Window,
  nonce: string,
  session: Session,
  onComplete?: (delivered: boolean) => void,
) {
  let attempts = 0;
  let interval: number | undefined;
  let completed = false;
  const message: HandoffMessage = {
    type: "xstate-auth-session",
    nonce,
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
  };

  function cleanup(delivered: boolean, notify = true) {
    if (completed) return;
    completed = true;
    if (interval !== undefined) window.clearInterval(interval);
    window.removeEventListener("message", receiveAcknowledgement);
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
      event.data.nonce === nonce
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
