import { prisma } from "@/lib/db";
import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { getPublishedTheme, getAsset, putAsset } from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const store = await prisma.store.findUnique({ where: { id } });
  if (!store) {
    return Response.json({ error: "Store not found" }, { status: 404 });
  }

  const shopDomain = await getShopDomainForStore(id);
  const theme = await getPublishedTheme(shopDomain);
  if (!theme) {
    return Response.json(
      { error: "No published theme found" },
      { status: 404 }
    );
  }

  // Read current settings_data.json
  let settingsData: Record<string, unknown> = {};
  try {
    const asset = await getAsset(
      shopDomain,
      theme.id,
      "config/settings_data.json"
    );
    settingsData = JSON.parse(asset.value || "{}");
  } catch {
    // Start fresh if no settings exist
  }

  // Ensure current structure
  const current =
    (settingsData.current as Record<string, unknown>) || {};

  // Apply branding colors
  if (store.brandColors) {
    try {
      const colors = JSON.parse(store.brandColors);
      current.colors_primary = colors.primary;
      current.colors_secondary = colors.secondary;
      current.colors_accent = colors.accent;
      current.colors_background = colors.background;
      current.colors_text = colors.text;
    } catch {}
  }

  // Apply fonts
  if (store.fontHeading) {
    current.type_header_font = `${store.fontHeading}, sans-serif`;
  }
  if (store.fontBody) {
    current.type_body_font = `${store.fontBody}, sans-serif`;
  }

  // Apply logo
  if (store.logoUrl) {
    // For logo, we update the header section if it exists
    const sections = (current.sections as Record<string, Record<string, unknown>>) || {};
    if (sections.header) {
      sections.header.settings = {
        ...(sections.header.settings as Record<string, unknown> || {}),
        logo: store.logoUrl,
      };
    }
    current.sections = sections;
  }

  settingsData.current = current;

  // Push to Shopify
  await putAsset(
    shopDomain,
    theme.id,
    "config/settings_data.json",
    JSON.stringify(settingsData, null, 2)
  );

  return Response.json({ ok: true, theme: theme.name });
}
