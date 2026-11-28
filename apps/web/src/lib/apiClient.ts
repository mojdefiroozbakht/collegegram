export const API_URL = import.meta.env.VITE_API_URL || "/api";
const TOKEN_KEY = "cg_token";

export const tokenStorage = {
  get: (): string | null => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onUnauthorized: (() => void) | null = null;

export function setOnUnauthorized(handler: (() => void) | null) {
  onUnauthorized = handler;
}

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string> | undefined;

  constructor(
    status: number,
    code: string,
    message: string,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal | undefined;
};

export async function api<T = unknown>(
  path: string,
  { method = "GET", body, signal }: ApiOptions = {},
): Promise<T> {
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = {};
  if (body !== undefined && !isForm)
    headers["Content-Type"] = "application/json";

  const token = tokenStorage.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: isForm
        ? body
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
          ...(signal ? { signal } : {}),
    });
  } catch(err) {
    if (signal?.aborted) throw err;
    throw new ApiError(0, "NETWORK_ERROR", "ارتباط با سرور برقرار نشد.");
  }

  if (res.status === 401 && token) {
    tokenStorage.clear();
    onUnauthorized?.();
  }

  if (res.status === 204) return null as T;

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    const err = json?.error ?? {};
    throw new ApiError(
      res.status,
      err.code ?? "UNKNOWN",
      err.message ?? "خطای ناشناخته",
      err.fields,
    );
  }

  return json as T;
}
