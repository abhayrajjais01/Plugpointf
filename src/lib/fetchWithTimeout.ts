/**
 * fetch() has no time limit of its own: if an outside service accepts the request
 * but never answers, the app waits forever. This version gives up after `timeoutMs`
 * and throws an error, so the caller's normal error handling takes over.
 *
 * The timer is deliberately not cleared when the response starts: it also covers a
 * service that stalls halfway through sending its data (during `await res.json()`).
 * If the request has already finished, the late abort does nothing.
 */
export function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10_000
): Promise<Response> {
  const controller = new AbortController();
  setTimeout(
    () => controller.abort(new Error("This is taking too long. Please check your connection and try again.")),
    timeoutMs
  );
  return fetch(url, { ...init, signal: controller.signal });
}
