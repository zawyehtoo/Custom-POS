import type { ErrorBody, ErrorCode } from "@zawyehtoo/shared";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

// The access token lives only in memory; the refresh token is an httpOnly cookie (Technical Plan §1.5).
let accessToken: string | null = null;
let onSessionExpired: () => void = () => {};

export const session = {
  setToken(token: string | null) {
    accessToken = token;
  },
  onExpired(handler: () => void) {
    onSessionExpired = handler;
  },
};

let refreshing: Promise<boolean> | null = null;

/** One refresh at a time, shared by every request that hit a 401. */
export function refreshAccessToken(): Promise<boolean> {
  refreshing ??= fetch("/api/v1/auth/refresh", { method: "POST" })
    .then(async (res) => {
      if (!res.ok) return false;
      accessToken = ((await res.json()) as { accessToken: string }).accessToken;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; query?: Query; headers?: Record<string, string> } = {},
  retry = true,
): Promise<T> {
  const query = Object.entries(options.query ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== "");
  const url = `/api/v1${path}${query.length ? `?${new URLSearchParams(query.map(([k, v]) => [k, String(v)]))}` : ""}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        ...(options.body === undefined || options.body instanceof FormData ? {} : { "content-type": "application/json" }),
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        ...options.headers,
      },
      body:
        options.body === undefined || options.body instanceof FormData ? options.body : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(0, "INTERNAL_ERROR", "Can’t reach the server. Check your internet connection.");
  }

  if (res.status === 204) return undefined as T;
  // JSON, or text for downloads such as the CSV import template.
  const body: unknown = res.headers.get("content-type")?.includes("json")
    ? await res.json().catch(() => null)
    : await res.text();
  if (res.ok) return body as T;

  const error = (body as ErrorBody | null)?.error ?? { code: "INTERNAL_ERROR" as const, message: "Something went wrong" };
  if (res.status === 401 && error.code === "UNAUTHENTICATED" && retry) {
    if (await refreshAccessToken()) return api<T>(path, options, false);
    onSessionExpired();
  }
  throw new ApiError(res.status, error.code, error.message, error.details);
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong");
