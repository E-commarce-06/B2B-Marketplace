import { decodeJwtExp } from "./jwt";
import { normalizeSpreeApiUrl } from "./url";

export type AdminAuthMode = "any" | "user" | "secret";

export interface AdminConfigStatus {
  tokenKind: "secret_key" | "bearer_token" | "publishable_invalid" | "missing";
  secretKeyConfigured: boolean;
  userAuthConfigured: boolean;
  hasAdminCredentials: boolean;
  adminProvisioningConfigured: boolean;
  adminInviteConfigured: boolean;
}

export type AdminFetchResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; code?: string; error: string };

interface CachedAdminJwt {
  cacheKey: string;
  token: string;
  expiresAtMs: number;
}

const JWT_EXPIRY_BUFFER_MS = 30_000;
const DEFAULT_ADMIN_JWT_TTL_MS = 4 * 60 * 1000;

let cachedAdminJwt: CachedAdminJwt | null = null;

export function resetAdminAuthCache(): void {
  cachedAdminJwt = null;
}

function getApiBaseUrl(): string {
  return normalizeSpreeApiUrl(process.env.SPREE_API_URL ?? "");
}

function hasInvalidPublishableKey(): boolean {
  const explicit = process.env.SPREE_ADMIN_SECRET_KEY?.trim();
  if (explicit?.startsWith("pk_")) return true;
  const token = process.env.SPREE_ADMIN_TOKEN?.trim();
  if (token?.startsWith("pk_")) return true;
  return false;
}

function getSecretApiKey(): string | null {
  const explicit = process.env.SPREE_ADMIN_SECRET_KEY?.trim();
  if (explicit && !explicit.startsWith("pk_")) return explicit;

  const token = process.env.SPREE_ADMIN_TOKEN?.trim();
  if (token?.startsWith("sk_")) return token;
  return null;
}

function getAdminBearerToken(): string | null {
  const token = process.env.SPREE_ADMIN_TOKEN?.trim();
  if (token && !token.startsWith("sk_") && !token.startsWith("pk_")) {
    return token;
  }
  return null;
}

function getAdminLoginCredentials(): {
  email: string;
  password: string;
} | null {
  const email = process.env.SPREE_ADMIN_EMAIL?.trim();
  const password = process.env.SPREE_ADMIN_PASSWORD?.trim();
  if (email && password) {
    return { email, password };
  }
  return null;
}

export function getAdminConfigStatus(): AdminConfigStatus {
  const secretKeyConfigured = Boolean(getSecretApiKey());
  const bearerConfigured = Boolean(getAdminBearerToken());
  const hasAdminCredentials = Boolean(getAdminLoginCredentials());
  const userAuthConfigured = bearerConfigured || hasAdminCredentials;

  let tokenKind: AdminConfigStatus["tokenKind"] = "missing";
  if (hasInvalidPublishableKey()) {
    tokenKind = "publishable_invalid";
  } else if (secretKeyConfigured) {
    tokenKind = "secret_key";
  } else if (bearerConfigured) {
    tokenKind = "bearer_token";
  }

  return {
    tokenKind,
    secretKeyConfigured,
    userAuthConfigured,
    hasAdminCredentials,
    adminProvisioningConfigured: secretKeyConfigured || userAuthConfigured,
    adminInviteConfigured: userAuthConfigured,
  };
}

export function extractSpreeApiError(
  payload: unknown,
  fallbackStatus: number,
): { code?: string; message: string } {
  if (!payload || typeof payload !== "object") {
    return { message: `Request failed (${fallbackStatus})` };
  }

  const record = payload as Record<string, unknown>;
  const errorObj =
    record.error && typeof record.error === "object"
      ? (record.error as Record<string, unknown>)
      : null;

  const code =
    typeof errorObj?.code === "string"
      ? errorObj.code
      : typeof record.code === "string"
        ? record.code
        : undefined;

  let message =
    (typeof errorObj?.message === "string" && errorObj.message.trim()) ||
    (typeof record.message === "string" && record.message.trim()) ||
    "";

  const details = errorObj?.details ?? record.errors;
  if (details && typeof details === "object" && !Array.isArray(details)) {
    const fieldMessages = Object.entries(details as Record<string, unknown>)
      .flatMap(([field, value]) => {
        if (Array.isArray(value)) {
          return value
            .filter((item): item is string => typeof item === "string")
            .map((item) => `${field} ${item}`);
        }
        if (typeof value === "string") {
          return [`${field} ${value}`];
        }
        return [];
      })
      .filter(Boolean);

    if (fieldMessages.length > 0 && !message) {
      message = fieldMessages.join(", ");
    } else if (
      fieldMessages.length > 0 &&
      message.toLowerCase() === "validation failed"
    ) {
      message = `${message}: ${fieldMessages.join(", ")}`;
    }
  } else if (Array.isArray(details) && details.length > 0 && !message) {
    message = details.filter((v) => typeof v === "string").join(", ");
  }

  return {
    code,
    message: message || `Request failed (${fallbackStatus})`,
  };
}

async function loginAdminUser(
  baseUrl: string,
  credentials: { email: string; password: string },
  forceRefresh = false,
): Promise<
  { ok: true; token: string } | { ok: false; status: number; error: string }
> {
  const cacheKey = `${baseUrl}|${credentials.email.toLowerCase()}`;
  if (
    !forceRefresh &&
    cachedAdminJwt &&
    cachedAdminJwt.cacheKey === cacheKey &&
    cachedAdminJwt.expiresAtMs - JWT_EXPIRY_BUFFER_MS > Date.now()
  ) {
    return { ok: true, token: cachedAdminJwt.token };
  }

  try {
    const res = await fetch(`${baseUrl}/api/v3/admin/auth/login`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        provider: "email",
        email: credentials.email,
        password: credentials.password,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      let payload: unknown = null;
      try {
        payload = await res.json();
      } catch {
        payload = null;
      }
      const parsed = extractSpreeApiError(payload, res.status);
      return { ok: false, status: res.status, error: parsed.message };
    }

    const data = (await res.json()) as { token?: string };
    if (!data.token) {
      return {
        ok: false,
        status: 502,
        error: "Spree Admin login response did not include an access token.",
      };
    }

    const expSec = decodeJwtExp(data.token);
    cachedAdminJwt = {
      cacheKey,
      token: data.token,
      expiresAtMs:
        expSec !== null ? expSec * 1000 : Date.now() + DEFAULT_ADMIN_JWT_TTL_MS,
    };
    return { ok: true, token: data.token };
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error:
        error instanceof Error
          ? error.message
          : "Unable to connect to Spree Admin auth endpoint.",
    };
  }
}

async function resolveAdminHeaders(
  baseUrl: string,
  authMode: AdminAuthMode,
  forceLoginRefresh = false,
): Promise<
  | {
      ok: true;
      headers: Record<string, string>;
      usedLoginCache: boolean;
    }
  | { ok: false; status: number; code?: string; error: string }
> {
  const secretKey = getSecretApiKey();
  const bearerToken = getAdminBearerToken();
  const loginCreds = getAdminLoginCredentials();

  if (hasInvalidPublishableKey() && !secretKey && !bearerToken && !loginCreds) {
    return {
      ok: false,
      status: 503,
      code: "invalid_admin_key_prefix",
      error:
        "SPREE_ADMIN_TOKEN / SPREE_ADMIN_SECRET_KEY starts with pk_ (a storefront publishable key). Admin requests require an sk_ secret key or an Admin Bearer token.",
    };
  }

  if (authMode === "secret") {
    if (!secretKey) {
      return {
        ok: false,
        status: 503,
        code: "admin_not_configured",
        error:
          "Spree Admin Secret API Key (SPREE_ADMIN_TOKEN=sk_... or SPREE_ADMIN_SECRET_KEY) is not configured.",
      };
    }
    return {
      ok: true,
      headers: { "X-Spree-Api-Key": secretKey },
      usedLoginCache: false,
    };
  }

  if (authMode === "user") {
    if (bearerToken) {
      return {
        ok: true,
        headers: { Authorization: `Bearer ${bearerToken}` },
        usedLoginCache: false,
      };
    }
    if (loginCreds) {
      const loginRes = await loginAdminUser(
        baseUrl,
        loginCreds,
        forceLoginRefresh,
      );
      if (!loginRes.ok) {
        return {
          ok: false,
          status: loginRes.status,
          code: "admin_login_failed",
          error: loginRes.error,
        };
      }
      return {
        ok: true,
        headers: { Authorization: `Bearer ${loginRes.token}` },
        usedLoginCache: true,
      };
    }
    return {
      ok: false,
      status: 503,
      code: "admin_user_auth_not_configured",
      error:
        "User-authenticated Spree Admin credentials (SPREE_ADMIN_EMAIL + SPREE_ADMIN_PASSWORD, or a Bearer Admin/OAuth token in SPREE_ADMIN_TOKEN) are required for invitation actions.",
    };
  }

  // authMode === "any": prefer non-expiring Secret API Key when present,
  // otherwise fall back to Bearer token or SPREE_ADMIN_EMAIL login.
  if (secretKey) {
    return {
      ok: true,
      headers: { "X-Spree-Api-Key": secretKey },
      usedLoginCache: false,
    };
  }
  if (bearerToken) {
    return {
      ok: true,
      headers: { Authorization: `Bearer ${bearerToken}` },
      usedLoginCache: false,
    };
  }
  if (loginCreds) {
    const loginRes = await loginAdminUser(
      baseUrl,
      loginCreds,
      forceLoginRefresh,
    );
    if (!loginRes.ok) {
      return {
        ok: false,
        status: loginRes.status,
        code: "admin_login_failed",
        error: loginRes.error,
      };
    }
    return {
      ok: true,
      headers: { Authorization: `Bearer ${loginRes.token}` },
      usedLoginCache: true,
    };
  }

  return {
    ok: false,
    status: 503,
    code: "admin_not_configured",
    error:
      "Spree Admin API credentials are not configured on the server (set SPREE_ADMIN_TOKEN or SPREE_ADMIN_EMAIL + SPREE_ADMIN_PASSWORD).",
  };
}

export async function adminFetch<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    authMode?: AdminAuthMode;
  } = {},
): Promise<AdminFetchResult<T>> {
  const baseUrl = getApiBaseUrl();
  if (!baseUrl) {
    return {
      ok: false,
      status: 503,
      code: "api_url_missing",
      error: "SPREE_API_URL is not configured.",
    };
  }

  const authMode = options.authMode ?? "any";

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const auth = await resolveAdminHeaders(baseUrl, authMode, attempt > 0);
    if (!auth.ok) return auth;

    const headers: Record<string, string> = {
      Accept: "application/json",
      ...auth.headers,
    };
    if (options.body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    try {
      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      const res = await fetch(`${baseUrl}/api/v3/admin${normalizedPath}`, {
        method: options.method ?? "GET",
        headers,
        body:
          options.body !== undefined ? JSON.stringify(options.body) : undefined,
        cache: "no-store",
      });

      if (res.status === 401 && auth.usedLoginCache && attempt === 0) {
        cachedAdminJwt = null;
        continue;
      }

      if (!res.ok) {
        let payload: unknown = null;
        try {
          payload = await res.json();
        } catch {
          payload = null;
        }
        const parsed = extractSpreeApiError(payload, res.status);
        return {
          ok: false,
          status: res.status,
          code: parsed.code,
          error: parsed.message,
        };
      }

      if (res.status === 204) {
        return { ok: true, status: 204, data: {} as T };
      }
      const data = (await res.json()) as T;
      return { ok: true, status: res.status, data };
    } catch (error) {
      return {
        ok: false,
        status: 503,
        code: "network_error",
        error:
          error instanceof Error
            ? error.message
            : "Unable to connect to Spree Admin API",
      };
    }
  }

  return {
    ok: false,
    status: 401,
    code: "authentication_failed",
    error: "Spree Admin authentication failed.",
  };
}
