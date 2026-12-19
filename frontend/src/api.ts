const base =
  (import.meta as unknown as { env: Record<string, string> }).env
    .VITE_API_URL || "";
let key = "";
export function setKey(value: string) {
  key = value;
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(key ? { "X-API-Key": key } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const d = await res.json();
      message =
        typeof d.detail === "string" ? d.detail : JSON.stringify(d.detail);
    } catch {
      /* retain status */
    }
    throw new Error(message);
  }
  return res.json();
}
