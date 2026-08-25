import { z } from "zod";
import { NextResponse } from "next/server";
import { apiError, type ApiErrorCode } from "@/lib/api-auth";
import { zodErrorMessage, zodFieldErrors } from "@/lib/validators";

export type ParseOk<T> = { ok: true; data: T };
export type ParseFail = { ok: false; error: NextResponse };
export type ParseResult<T> = ParseOk<T> | ParseFail;

/** Parse JSON body with Zod. Returns 400 + field details on failure. */
export async function parseBody<T>(
  req: Request,
  schema: z.ZodType<T>
): Promise<ParseResult<T>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return {
      ok: false,
      error: apiError("Invalid JSON body", 400, "VALIDATION"),
    };
  }

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: apiError(zodErrorMessage(parsed.error), 400, "VALIDATION", {
        fields: zodFieldErrors(parsed.error),
      }),
    };
  }
  return { ok: true, data: parsed.data };
}

/** Parse URLSearchParams / query object with Zod. */
export function parseQuery<T>(
  searchParams: URLSearchParams | Record<string, string | undefined>,
  schema: z.ZodType<T>
): ParseResult<T> {
  const obj =
    searchParams instanceof URLSearchParams
      ? Object.fromEntries(searchParams.entries())
      : searchParams;

  const parsed = schema.safeParse(obj);
  if (!parsed.success) {
    return {
      ok: false,
      error: apiError(zodErrorMessage(parsed.error), 400, "VALIDATION", {
        fields: zodFieldErrors(parsed.error),
      }),
    };
  }
  return { ok: true, data: parsed.data };
}

/** Log server errors consistently (no secrets). */
export function logApiError(
  route: string,
  err: unknown,
  meta?: Record<string, unknown>
) {
  const message = err instanceof Error ? err.message : String(err);
  console.error(`[api:${route}]`, message, meta ?? "");
}

export function serverError(
  route: string,
  err: unknown,
  publicMessage = "Something went wrong",
  code: ApiErrorCode = "SERVER_ERROR"
) {
  logApiError(route, err);
  return apiError(publicMessage, 500, code);
}
