import { createClient, SpreeError } from "@spree/sdk";
import { connection, NextResponse } from "next/server";
import {
  MARKETPLACE_PRODUCT_CARD_EXPAND,
  PRODUCT_CARD_EXPAND,
  PRODUCT_CARD_FIELDS,
} from "@/lib/data/cached";
import {
  getWholesaleChannelCode,
  isMarketplaceEnabled,
  isStorefrontAuthGateError,
  normalizeSpreeApiUrl,
} from "@/lib/spree";
import { adminFetch, getAdminConfigStatus } from "@/lib/spree/admin";
import { getDefaultCountry, getDefaultLocale, getStoreUrl } from "@/lib/store";

const PROBE_TIMEOUT_MS = 5000;

interface ProbeError {
  ok: false;
  status?: number;
  code?: string;
  message: string;
}

function describeError(reason: unknown): ProbeError {
  if (reason instanceof SpreeError) {
    return {
      ok: false,
      status: reason.status,
      code: reason.code,
      message: reason.message,
    };
  }
  return {
    ok: false,
    message: reason instanceof Error ? reason.message : String(reason),
  };
}

function classifyKey(
  key: string,
):
  | "missing"
  | "publishable"
  | "secret_key_not_allowed"
  | "unrecognized_prefix" {
  if (!key) return "missing";
  if (key.startsWith("pk_")) return "publishable";
  if (key.startsWith("sk_")) return "secret_key_not_allowed";
  return "unrecognized_prefix";
}

function safeOrigin(url: string): string | null {
  if (!url) return null;
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

/**
 * Live uncached Spree 6 connection & catalog diagnostic endpoint.
 * Never exposes secret values (`SPREE_PUBLISHABLE_KEY`, webhook secrets, tokens).
 */
export async function GET(request: Request): Promise<NextResponse> {
  await connection();

  const { searchParams } = new URL(request.url);
  const targetCountry = (
    searchParams.get("country") ||
    getDefaultCountry() ||
    "et"
  ).toLowerCase();
  const targetLocale = searchParams.get("locale") || getDefaultLocale() || "en";

  const rawApiUrl = process.env.SPREE_API_URL?.trim() ?? "";
  const normalizedUrl = normalizeSpreeApiUrl(rawApiUrl);
  const apiOrigin = safeOrigin(normalizedUrl);
  const publishableKey = process.env.SPREE_PUBLISHABLE_KEY?.trim() ?? "";
  const keyStatus = classifyKey(publishableKey);
  const marketplaceEnabled = isMarketplaceEnabled();
  const wholesaleChannel = getWholesaleChannelCode();
  const webhookConfigured = Boolean(process.env.SPREE_WEBHOOK_SECRET?.trim());
  const adminStatus = getAdminConfigStatus();
  const siteUrl = getStoreUrl() ?? null;

  const baseConfig = {
    apiUrlConfigured: Boolean(rawApiUrl),
    apiOrigin,
    apiUrlNormalized: Boolean(rawApiUrl && normalizedUrl !== rawApiUrl),
    keyStatus,
    marketplaceEnabled,
    wholesaleChannel,
    webhookConfigured,
    adminProvisioningConfigured: adminStatus.adminProvisioningConfigured,
    adminInviteConfigured: adminStatus.adminInviteConfigured,
    adminTokenKind: adminStatus.tokenKind,
    adminCredentialsConfigured: adminStatus.hasAdminCredentials,
    siteUrl,
    targetCountry,
    targetLocale,
  };

  const diagnostics: string[] = [];

  if (!rawApiUrl || !apiOrigin) {
    diagnostics.push(
      "SPREE_API_URL is missing or invalid. Set it to your Spree 6 backend origin (e.g. https://your-spree.example.com).",
    );
  }
  if (keyStatus === "missing") {
    diagnostics.push(
      "SPREE_PUBLISHABLE_KEY is missing. Copy the publishable key (pk_...) from Spree Admin → Settings → Developers → API keys.",
    );
  } else if (keyStatus === "secret_key_not_allowed") {
    diagnostics.push(
      "SPREE_PUBLISHABLE_KEY starts with sk_ (a secret admin key). Storefront API requests require a publishable key starting with pk_.",
    );
  }

  if (!apiOrigin || !publishableKey || keyStatus === "secret_key_not_allowed") {
    return NextResponse.json(
      {
        status: "error",
        config: baseConfig,
        diagnostics,
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const client = createClient({
    baseUrl: normalizedUrl,
    publishableKey,
    retry: false,
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
      }),
  });

  const cardExpand = marketplaceEnabled
    ? MARKETPLACE_PRODUCT_CARD_EXPAND
    : PRODUCT_CARD_EXPAND;

  const [
    storeRes,
    marketsRes,
    productsDefaultRes,
    productsLocalizedRes,
    collectionsRes,
    categoriesRes,
  ] = await Promise.allSettled([
    client.store.get(),
    client.markets.list(),
    client.products.list({ limit: 5 }),
    client.products.list(
      { limit: 5, expand: cardExpand, fields: PRODUCT_CARD_FIELDS },
      { country: targetCountry, locale: targetLocale },
    ),
    client.collections.list({ limit: 5 }),
    client.categories.list({ limit: 5 }),
  ]);

  const store =
    storeRes.status === "fulfilled"
      ? { ok: true as const, id: storeRes.value.id, name: storeRes.value.name }
      : describeError(storeRes.reason);

  const markets =
    marketsRes.status === "fulfilled"
      ? {
          ok: true as const,
          count: marketsRes.value.data.length,
          markets: marketsRes.value.data.map((m) => ({
            name: m.name,
            currency: m.currency,
            default_locale: m.default_locale,
            supported_locales: m.supported_locales,
            countries: (m.countries ?? []).map((c) => c.iso),
            country_codes: m.country_codes ?? m.country_isos ?? [],
          })),
        }
      : describeError(marketsRes.reason);

  const productsDefault =
    productsDefaultRes.status === "fulfilled"
      ? {
          ok: true as const,
          count: productsDefaultRes.value.data.length,
          totalCount: productsDefaultRes.value.meta.count,
        }
      : describeError(productsDefaultRes.reason);

  const productsLocalized =
    productsLocalizedRes.status === "fulfilled"
      ? {
          ok: true as const,
          count: productsLocalizedRes.value.data.length,
          totalCount: productsLocalizedRes.value.meta.count,
        }
      : describeError(productsLocalizedRes.reason);

  const collections =
    collectionsRes.status === "fulfilled"
      ? {
          ok: true as const,
          count: collectionsRes.value.data.length,
          totalCount: collectionsRes.value.meta.count,
        }
      : describeError(collectionsRes.reason);

  const categories =
    categoriesRes.status === "fulfilled"
      ? {
          ok: true as const,
          count: categoriesRes.value.data.length,
          totalCount: categoriesRes.value.meta.count,
        }
      : describeError(categoriesRes.reason);

  const authGated =
    (productsDefaultRes.status === "rejected" &&
      isStorefrontAuthGateError(productsDefaultRes.reason)) ||
    (productsLocalizedRes.status === "rejected" &&
      isStorefrontAuthGateError(productsLocalizedRes.reason));

  if (
    (!store.ok && store.code === "invalid_token") ||
    (!productsDefault.ok && productsDefault.code === "invalid_token")
  ) {
    diagnostics.push(
      "Spree rejected SPREE_PUBLISHABLE_KEY (401 invalid_token). Confirm the key is active, belongs to the target store, and starts with pk_.",
    );
  }

  if (authGated) {
    diagnostics.push(
      "Spree Storefront Access is currently set to login_required (401 authentication_required). Guests cannot browse products until signed in; set Storefront Access to public or prices_hidden in Spree Admin → Settings → Storefront & checkout to show catalog cards to guests.",
    );
  }

  if (!store.ok && store.status === 404) {
    diagnostics.push(
      "Spree Store API returned 404. Verify SPREE_API_URL points to your Spree backend root origin.",
    );
  }

  if (
    productsDefault.ok &&
    productsDefault.totalCount > 0 &&
    productsLocalized.ok &&
    productsLocalized.totalCount === 0
  ) {
    diagnostics.push(
      `Spree returned ${productsDefault.totalCount} product(s) on the default market, but 0 products for country="${targetCountry}". Verify product variants have a base price in that Market's currency (for example ETB vs USD).`,
    );
  } else if (productsDefault.ok && productsDefault.totalCount === 0) {
    diagnostics.push(
      "Connected to Spree Store API, but /api/v3/store/products returned 0 products. Check that products are Active, published to the Online Store sales channel, not future-dated, included in the default catalog (if curated), and have a base price in the active currency.",
    );
  }

  if (
    productsDefault.ok &&
    productsDefault.totalCount > 0 &&
    !productsLocalized.ok
  ) {
    diagnostics.push(
      `Default product list succeeded, but localized/expanded card query failed (${productsLocalized.status ?? "network"} ${productsLocalized.code ?? productsLocalized.message}).`,
    );
  }

  if (baseConfig.apiUrlNormalized) {
    diagnostics.push(
      "SPREE_API_URL included a suffix or missing scheme and was normalized automatically.",
    );
  }

  if (adminStatus.tokenKind === "publishable_invalid") {
    diagnostics.push(
      "SPREE_ADMIN_TOKEN / SPREE_ADMIN_SECRET_KEY starts with pk_ (a storefront publishable key). Admin API calls require an sk_ secret key, an Admin Bearer JWT/OAuth token, or SPREE_ADMIN_EMAIL + SPREE_ADMIN_PASSWORD.",
    );
  }

  let adminProbe:
    | { ok: true; status: number }
    | { ok: false; status: number; code?: string; error: string }
    | { ok: false; skipped: true; reason: string };

  if (store.ok && adminStatus.adminProvisioningConfigured) {
    const res = await adminFetch<{ data?: unknown[] }>("/sellers?limit=1", {
      authMode: adminStatus.adminInviteConfigured ? "user" : "any",
    });
    adminProbe = res.ok
      ? { ok: true, status: res.status }
      : { ok: false, status: res.status, code: res.code, error: res.error };

    if (!adminProbe.ok) {
      diagnostics.push(
        `Spree Admin provisioning check failed (${adminProbe.status}): ${adminProbe.error}`,
      );
    }
  } else {
    adminProbe = {
      ok: false,
      skipped: true,
      reason: adminStatus.adminProvisioningConfigured
        ? "Store probe failed"
        : "Not configured",
    };
  }

  let status: "ok" | "empty" | "gated" | "error" = "ok";
  if (!store.ok) {
    status = "error";
  } else if (authGated) {
    status = "gated";
  } else if (!productsDefault.ok || !productsLocalized.ok) {
    status = "error";
  } else if (productsLocalized.totalCount === 0) {
    status = "empty";
  }

  const httpStatus = status === "error" ? 503 : 200;

  return NextResponse.json(
    {
      status,
      config: baseConfig,
      probes: {
        store,
        markets,
        productsDefault,
        productsLocalized,
        collections,
        categories,
        admin: adminProbe,
      },
      diagnostics,
    },
    { status: httpStatus, headers: { "Cache-Control": "no-store" } },
  );
}
