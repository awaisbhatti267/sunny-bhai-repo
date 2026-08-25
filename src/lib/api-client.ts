export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "VALIDATION"
  | "CONFLICT"
  | "SERVER_ERROR"
  | string;

export type ApiResult<T = unknown> = {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  code: ApiErrorCode | null;
  fields?: Record<string, string> | null;
};

export async function apiFetch<T = unknown>(
  url: string,
  init?: RequestInit
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      credentials: "same-origin",
      ...init,
      headers: {
        ...(init?.body instanceof FormData
          ? {}
          : { "Content-Type": "application/json" }),
        ...init?.headers,
      },
    });

    let json: Record<string, unknown> | null = null;
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      json = null;
    }

    if (!res.ok) {
      const details = json?.details as { fields?: Record<string, string> } | undefined;
      return {
        ok: false,
        status: res.status,
        data: null,
        error:
          (typeof json?.error === "string" && json.error) ||
          res.statusText ||
          "Request failed",
        code: (typeof json?.code === "string" && json.code) || "SERVER_ERROR",
        fields: details?.fields ?? null,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: json as T,
      error: null,
      code: null,
      fields: null,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error: err instanceof Error ? err.message : "Network error",
      code: "SERVER_ERROR",
      fields: null,
    };
  }
}
