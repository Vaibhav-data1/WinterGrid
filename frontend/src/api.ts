const base = (
  (import.meta as unknown as { env: Record<string, string> }).env
    .VITE_API_URL || ""
).replace(/\/+$/, "");
let key = "";
// Keep uncertain writes keyed until a definitive response arrives. No automatic retry.
const pending = new Map<string, string>();
export function setKey(value: string) {
  key = value;
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const encoded = body === undefined ? undefined : JSON.stringify(body);
  const inventoryWrite =
    method === "POST" && ["/donations", "/requests"].includes(path);
  const identity = `${path}:${encoded}`;
  if (inventoryWrite && !pending.has(identity)) {
    if (pending.size >= 100)
      throw new Error(
        "Too many unresolved inventory writes. Reconcile the ledger before reloading.",
      );
    pending.set(identity, crypto.randomUUID());
  }
  let res: Response;
  try {
    res = await fetch(`${base}/api${path}`, {
      method,
      signal: AbortSignal.timeout(20000),
      headers: {
        "Content-Type": "application/json",
        ...(key ? { "X-API-Key": key } : {}),
        ...(inventoryWrite
          ? { "Idempotency-Key": pending.get(identity)! }
          : {}),
      },
      body: encoded,
    });
  } catch {
    throw new Error(
      method === "GET"
        ? "Backend unavailable or request timed out. Retry connection."
        : "Connection interrupted; operation outcome is unknown. Retry the same inventory form without reloading to reuse its request key; reconcile other operations before retrying.",
    );
  }
  if (inventoryWrite && !res.ok && res.status < 500) pending.delete(identity);
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      message =
        typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail);
    } catch {
      /* retain status */
    }
    throw new Error(message);
  }
  let result: T;
  try {
    result = await res.json();
  } catch {
    throw new Error(
      method === "GET"
        ? "Backend returned an invalid response. Check VITE_API_URL and reconnect."
        : "Operation response was unreadable; reconcile the ledger or retry the same inventory form without reloading.",
    );
  }
  if (inventoryWrite) pending.delete(identity);
  return result;
}
