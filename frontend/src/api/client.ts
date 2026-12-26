import type { ApiErrorEnvelope, ApiSuccess } from "../types/api";

const TOKEN_KEY = "eka_access_token";
const BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export class ApiClientError extends Error {
  status: number;
  code: string;
  traceId: string;
  details?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    traceId: string,
    details?: Record<string, string>
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.traceId = traceId;
    this.details = details;
  }
}

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

type UnauthorizedHandler = () => void;
let onUnauthorized: UnauthorizedHandler | null = null;

export function registerUnauthorizedHandler(handler: UnauthorizedHandler): void {
  onUnauthorized = handler;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiSuccess<T>> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const traceId = response.headers.get("X-Trace-ID") || "";

  let payload: ApiSuccess<T> | ApiErrorEnvelope | null = null;
  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiErrorEnvelope;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401 && path !== "/auth/login" && onUnauthorized) {
      onUnauthorized();
    }
    const err = payload && "error" in payload ? payload.error : null;
    throw new ApiClientError(
      response.status,
      err?.code || `HTTP_${response.status}`,
      err?.message || `Request failed with status ${response.status}`,
      err?.trace_id || traceId,
      err?.details
    );
  }

  return payload as ApiSuccess<T>;
}
