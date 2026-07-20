import { prisma } from "./db";

const DEFAULT_SHOP = process.env.SHOPIFY_SHOP!;
const CLIENT_ID = process.env.SHOPIFY_CLIENT_ID!;
const CLIENT_SECRET = process.env.SHOPIFY_CLIENT_SECRET!;
const API_VERSION = "2024-01";

// Per-shop token cache
const tokenCache = new Map<string, { token: string; expiresAt: number }>();

async function getAccessToken(shopDomain: string): Promise<string> {
  const cached = tokenCache.get(shopDomain);
  if (cached && Date.now() < cached.expiresAt - 5 * 60 * 1000) {
    return cached.token;
  }

  const res = await fetch(
    `https://${shopDomain}.myshopify.com/admin/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Shopify token exchange failed: ${res.status}`);
  }

  const data = await res.json();
  tokenCache.set(shopDomain, {
    token: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  });
  return data.access_token;
}

export async function shopifyFetch<T = unknown>(
  endpoint: string,
  options: RequestInit = {},
  shopDomain?: string
): Promise<T> {
  const shop = shopDomain || DEFAULT_SHOP;
  const token = await getAccessToken(shop);
  const url = `https://${shop}.myshopify.com/admin/api/${API_VERSION}${endpoint}`;

  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Access-Token": token,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Shopify API error ${res.status}: ${body}`);
  }

  return res.json();
}

/** Resolve a storeId to its shopDomain, or fall back to env var */
export async function getShopDomainForStore(
  storeId?: string | null
): Promise<string> {
  if (!storeId) return DEFAULT_SHOP;
  const store = await prisma.store.findUnique({
    where: { id: storeId },
    select: { shopDomain: true },
  });
  return store?.shopDomain || DEFAULT_SHOP;
}

export function getShopDomain(shopDomain?: string) {
  return `${shopDomain || DEFAULT_SHOP}.myshopify.com`;
}

export function isConfigured() {
  return !!(DEFAULT_SHOP && CLIENT_ID && CLIENT_SECRET);
}
