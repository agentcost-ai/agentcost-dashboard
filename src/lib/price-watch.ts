/**
 * Client for the public /v1/watch endpoints: email alerts when a model's price
 * moves or it gets a retirement date. No credentials; double opt-in.
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export class PriceWatchError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function post<T>(path: string, body: unknown): Promise<T | null> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new PriceWatchError("Couldn't reach AgentCost. Check your connection and try again.", 0);
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail = typeof data?.detail === "string" ? data.detail : null;
    const message =
      res.status === 429
        ? "Too many requests from this address. Try again in an hour."
        : res.status === 422
          ? detail ?? "That email address doesn't look right."
          : detail ?? "Something went wrong. Try again in a minute.";
    throw new PriceWatchError(message, res.status);
  }
  return data as T;
}

export function requestPriceWatch(email: string, models: string[]) {
  return post<{ status: string }>("/v1/watch", { email, models });
}

export function confirmPriceWatch(token: string) {
  return post<{ email: string; models: string[] }>("/v1/watch/confirm", { token });
}

export function unsubscribePriceWatch(token: string) {
  return post<null>("/v1/watch/unsubscribe", { token });
}
