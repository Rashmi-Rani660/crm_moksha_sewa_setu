"use client";

/**
 * Client for the app-operations screens (src/ops): the same `api` object the CMS admin screens used,
 * so those screens run unchanged — but signed in with the CRM session and sent to the CRM's
 * operations endpoints (/api/v1/crm/ops/*), which run the CMS logic on the shared app data.
 *
 *   success → { success: true, message, data }      (same envelope as the CMS API)
 *   error   → ApiRequestError(status, message)
 *
 * /verify/* (phone / e-mail OTP while adding staff) are public CMS endpoints and go to the CMS API.
 */
import { API_BASE_URL as CRM_API_BASE_URL } from "@/lib/api/client";
import { accessToken, refreshAccessToken } from "@/lib/api/authorized";
import { endSession } from "@/lib/auth/session";

const OPS_BASE_URL = `${CRM_API_BASE_URL}/ops`;
const CMS_BASE_URL = CRM_API_BASE_URL.replace(/\/crm$/, "");
const REQUEST_TIMEOUT_MS = 30_000;
const GET_CACHE_TTL_MS = 2_000;
const getInFlight = new Map<string, Promise<unknown>>();
const getCache = new Map<string, { expiresAt: number; value: unknown }>();

export const API_BASE_URL = OPS_BASE_URL;
export const getBackendUrl = (): string => OPS_BASE_URL;
export function getApiBaseUrl(): string {
  return OPS_BASE_URL;
}

export class ApiRequestError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
}

/** Only the staff-form OTP calls are public; /verify/inbox etc. are the CRM's own verifier desk. */
const isPublic = (path: string) => /^\/verify\/(send|verify)-(email|phone)-otp/.test(path);
const urlFor = (path: string) => `${isPublic(path) ? CMS_BASE_URL : OPS_BASE_URL}${path}`;

async function send(path: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS, retried = false): Promise<Response> {
  const headers: Record<string, string> = { ...(init.headers as Record<string, string> | undefined) };
  if (!isPublic(path)) {
    try {
      headers.Authorization = `Bearer ${retried ? await refreshAccessToken() : await accessToken()}`;
    } catch {
      endSession("Your session has ended. Please sign in again.");
      throw new ApiRequestError(401, "Please sign in to continue");
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(urlFor(path), { ...init, headers, signal: init.signal ?? controller.signal });
  } catch (error) {
    if (controller.signal.aborted) throw new ApiRequestError(408, "The server took too long to respond. Please try again.");
    throw new ApiRequestError(0, error instanceof Error && error.message ? "Cannot reach the server. Check your connection and try again." : String(error));
  } finally {
    clearTimeout(timer);
  }
  // CRM access token expired between the check and the call: refresh once and retry.
  if (res.status === 401 && !retried && !isPublic(path)) return send(path, init, timeoutMs, true);
  if (res.status === 401 && !isPublic(path)) endSession("Your session has ended. Please sign in again.");
  return res;
}

async function request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  const isFormData = options?.body instanceof FormData;
  const { timeoutMs, ...init } = options ?? {};
  const res = await send(path, {
    ...init,
    headers: { ...(isFormData ? {} : { "Content-Type": "application/json" }), ...(init.headers as Record<string, string> | undefined) },
  }, timeoutMs);
  const body = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string; data?: unknown };
  if (!res.ok || body.success === false) {
    throw new ApiRequestError(res.status, body.message || "Something went wrong. Please try again.");
  }
  return (body.data !== undefined ? body.data : body) as T;
}

async function requestHtml(path: string): Promise<string> {
  const res = await send(path, {});
  if (!res.ok) throw new ApiRequestError(res.status, "Could not load this document.");
  return res.text();
}

async function requestBlob(path: string): Promise<Blob> {
  const res = await send(path, {});
  if (!res.ok) throw new ApiRequestError(res.status, "Could not download this document.");
  return res.blob();
}

async function requestFile(path: string): Promise<{ blob: Blob; filename: string | null }> {
  const res = await send(path, {});
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiRequestError(res.status, body?.message || "Could not download the file.");
  }
  const disposition = res.headers.get("content-disposition") || "";
  const m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  return { blob: await res.blob(), filename: m ? decodeURIComponent(m[1]) : null };
}

export const api = {
  get: <T>(path: string, options?: { forceFresh?: boolean; timeoutMs?: number }): Promise<T> => {
    if (!options?.forceFresh) {
      const cached = getCache.get(path);
      if (cached && cached.expiresAt > Date.now()) return Promise.resolve(cached.value as T);
      if (cached) getCache.delete(path);
      const pending = getInFlight.get(path);
      if (pending) return pending as Promise<T>;
    }
    const next = request<T>(path, options?.timeoutMs ? { timeoutMs: options.timeoutMs } : undefined)
      .then((value) => {
        getCache.set(path, { value, expiresAt: Date.now() + GET_CACHE_TTL_MS });
        return value;
      })
      .finally(() => getInFlight.delete(path));
    getInFlight.set(path, next);
    return next;
  },
  post: <T>(path: string, payload?: unknown, options?: Pick<ApiRequestOptions, "timeoutMs">) => {
    getCache.clear();
    return request<T>(path, { method: "POST", body: payload !== undefined ? JSON.stringify(payload) : undefined, ...options });
  },
  put: <T>(path: string, payload?: unknown) => {
    getCache.clear();
    return request<T>(path, { method: "PUT", body: payload !== undefined ? JSON.stringify(payload) : undefined });
  },
  patch: <T>(path: string, payload?: unknown, options?: Pick<ApiRequestOptions, "timeoutMs">) => {
    getCache.clear();
    return request<T>(path, { method: "PATCH", body: payload !== undefined ? JSON.stringify(payload) : undefined, ...options });
  },
  delete: <T>(path: string, options?: Pick<ApiRequestOptions, "timeoutMs">) => {
    getCache.clear();
    return request<T>(path, { method: "DELETE", ...options });
  },
  postForm: <T>(path: string, formData: FormData, options?: Pick<ApiRequestOptions, "timeoutMs">) => {
    getCache.clear();
    return request<T>(path, { method: "POST", body: formData, ...options });
  },
  putForm: <T>(path: string, formData: FormData) => {
    getCache.clear();
    return request<T>(path, { method: "PUT", body: formData });
  },
  getHtml: requestHtml,
  getBlob: requestBlob,
  getFile: requestFile,
};
