import { shopifyFetch } from "./shopify";

export interface ShopifyTheme {
  id: number;
  name: string;
  role: string; // "main" = published, "unpublished", "demo"
  created_at: string;
  updated_at: string;
}

export interface ShopifyAsset {
  key: string;
  value?: string;
  attachment?: string; // base64 for binary files
  content_type: string;
  size: number;
  created_at: string;
  updated_at: string;
}

export async function listThemes(shopDomain: string): Promise<ShopifyTheme[]> {
  const data = await shopifyFetch<{ themes: ShopifyTheme[] }>(
    "/themes.json",
    {},
    shopDomain
  );
  return data.themes;
}

export async function getPublishedTheme(
  shopDomain: string
): Promise<ShopifyTheme | undefined> {
  const themes = await listThemes(shopDomain);
  return themes.find((t) => t.role === "main");
}

export async function listAssets(
  shopDomain: string,
  themeId: number
): Promise<ShopifyAsset[]> {
  const data = await shopifyFetch<{ assets: ShopifyAsset[] }>(
    `/themes/${themeId}/assets.json`,
    {},
    shopDomain
  );
  return data.assets;
}

export async function getAsset(
  shopDomain: string,
  themeId: number,
  key: string
): Promise<ShopifyAsset> {
  const data = await shopifyFetch<{ asset: ShopifyAsset }>(
    `/themes/${themeId}/assets.json?asset[key]=${encodeURIComponent(key)}`,
    {},
    shopDomain
  );
  return data.asset;
}

export async function putAsset(
  shopDomain: string,
  themeId: number,
  key: string,
  value: string
): Promise<ShopifyAsset> {
  const data = await shopifyFetch<{ asset: ShopifyAsset }>(
    `/themes/${themeId}/assets.json`,
    {
      method: "PUT",
      body: JSON.stringify({ asset: { key, value } }),
    },
    shopDomain
  );
  return data.asset;
}
