"use client";

import { useEffect, useRef } from "react";

/** Cloudflare Turnstile site key. Bot protection is off when unset. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

const SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const LOAD_TIMEOUT_MS = 8000;

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = SCRIPT_SRC;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scriptPromise = null;
        reject(new Error("Turnstile failed to load"));
      };
      document.head.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Cloudflare's bot check. Usually invisible; some visitors see one checkbox.
 * Each token works once, so remount (change `key`) after a failed submit.
 */
export function Turnstile({
  onToken,
  onUnavailable,
}: {
  onToken: (token: string | null) => void;
  /** The check could not load or run, usually because a blocker stopped it. */
  onUnavailable?: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  const unavailable = useRef(onUnavailable);

  useEffect(() => {
    callback.current = onToken;
    unavailable.current = onUnavailable;
  }, [onToken, onUnavailable]);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;
    let widgetId: string | null = null;
    let cancelled = false;
    const fail = () => {
      if (cancelled) return;
      callback.current(null);
      unavailable.current?.();
    };
    // Some blockers drop the request without an error event, so silence for
    // this long counts as blocked too.
    const silent = setTimeout(() => {
      if (!window.turnstile) fail();
    }, LOAD_TIMEOUT_MS);

    loadScript()
      .then(() => {
        if (cancelled || !container.current || !window.turnstile) return;
        widgetId = window.turnstile.render(container.current, {
          sitekey: TURNSTILE_SITE_KEY,
          theme: "dark",
          size: "flexible",
          action: "signup",
          callback: (token: string) => callback.current(token),
          "expired-callback": () => callback.current(null),
          "error-callback": fail,
        });
      })
      .catch(fail);

    return () => {
      cancelled = true;
      clearTimeout(silent);
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId);
    };
  }, []);

  if (!TURNSTILE_SITE_KEY) return null;
  return <div ref={container} className="min-h-[65px]" />;
}
