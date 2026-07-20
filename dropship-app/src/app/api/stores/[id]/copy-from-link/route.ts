import { prisma } from "@/lib/db";
import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { getPublishedTheme, putAsset } from "@/lib/shopify-themes";
import * as cheerio from "cheerio";
import { NextRequest } from "next/server";

interface ExtractedBranding {
  colors: string[];
  fonts: string[];
  title: string;
}

function extractBrandingFromHtml(html: string): ExtractedBranding {
  const $ = cheerio.load(html);
  const colors = new Set<string>();
  const fonts = new Set<string>();

  // Extract colors from inline styles and style tags
  const allStyles = $("style")
    .map((_, el) => $(el).html())
    .get()
    .join(" ");
  const colorMatches = allStyles.match(/#[0-9a-fA-F]{3,8}\b/g);
  if (colorMatches) {
    colorMatches.forEach((c) => colors.add(c.toLowerCase()));
  }

  // Extract CSS custom properties (colors)
  const cssVarMatches = allStyles.match(
    /--[\w-]+:\s*#[0-9a-fA-F]{3,8}/g
  );
  if (cssVarMatches) {
    cssVarMatches.forEach((m) => {
      const color = m.match(/#[0-9a-fA-F]{3,8}/)?.[0];
      if (color) colors.add(color.toLowerCase());
    });
  }

  // Extract font families
  const fontMatches = allStyles.match(
    /font-family:\s*['"]?([^;'"}\n]+)/g
  );
  if (fontMatches) {
    fontMatches.forEach((m) => {
      const font = m
        .replace(/font-family:\s*/, "")
        .split(",")[0]
        .replace(/['"]/g, "")
        .trim();
      if (font && !font.startsWith("-") && font !== "inherit") {
        fonts.add(font);
      }
    });
  }

  const title = $("title").text() || $('meta[property="og:site_name"]').attr("content") || "";

  return {
    colors: Array.from(colors).slice(0, 20),
    fonts: Array.from(fonts).slice(0, 10),
    title: title.trim(),
  };
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (!isConfigured()) {
    return Response.json({ error: "Shopify not configured" }, { status: 503 });
  }

  const body = await request.json();
  const { sourceUrl, copyProductPage, copyHomePage, adaptBranding } = body;

  if (!sourceUrl) {
    return Response.json({ error: "sourceUrl is required" }, { status: 400 });
  }

  try {
    // Fetch the public storefront
    const pages: Record<string, string> = {};

    const homeRes = await fetch(sourceUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "text/html",
      },
    });

    if (!homeRes.ok) {
      return Response.json(
        { error: `Failed to fetch source store: ${homeRes.status}` },
        { status: 422 }
      );
    }

    const homeHtml = await homeRes.text();
    pages.home = homeHtml;

    // Extract branding from source
    const sourceBranding = extractBrandingFromHtml(homeHtml);

    // Try to fetch a product page
    if (copyProductPage) {
      const $ = cheerio.load(homeHtml);
      const productLink = $('a[href*="/products/"]').first().attr("href");
      if (productLink) {
        try {
          const productUrl = new URL(
            productLink,
            sourceUrl
          ).toString();
          const productRes = await fetch(productUrl, {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
              Accept: "text/html",
            },
          });
          if (productRes.ok) {
            pages.product = await productRes.text();
          }
        } catch {}
      }
    }

    // Load target store's branding for adaptation
    const targetStore = await prisma.store.findUnique({ where: { id } });
    let targetColors: Record<string, string> = {};
    if (adaptBranding && targetStore?.brandColors) {
      try {
        targetColors = JSON.parse(targetStore.brandColors);
      } catch {}
    }

    // Get target theme
    const shopDomain = await getShopDomainForStore(id);
    const theme = await getPublishedTheme(shopDomain);
    if (!theme) {
      return Response.json(
        { error: "No published theme found" },
        { status: 404 }
      );
    }

    const copied: string[] = [];

    // Extract and adapt home page content
    if (copyHomePage && pages.home) {
      const $ = cheerio.load(pages.home);
      // Extract main content area
      let mainContent =
        $("main").html() ||
        $('[role="main"]').html() ||
        $(".main-content").html() ||
        $("body").html() ||
        "";

      // Simple color adaptation
      if (adaptBranding && sourceBranding.colors.length > 0) {
        const primarySourceColor = sourceBranding.colors[0];
        if (targetColors.primary && primarySourceColor) {
          mainContent = mainContent.replaceAll(
            primarySourceColor,
            targetColors.primary
          );
        }
      }

      const sectionLiquid = `{% comment %} Copied from ${sourceBranding.title || sourceUrl} {% endcomment %}\n${mainContent}`;
      await putAsset(shopDomain, theme.id, "sections/custom-home.liquid", sectionLiquid);
      copied.push("sections/custom-home.liquid");
    }

    // Extract and adapt product page content
    if (copyProductPage && pages.product) {
      const $ = cheerio.load(pages.product);
      let productContent =
        $("main").html() ||
        $('[role="main"]').html() ||
        $("body").html() ||
        "";

      if (adaptBranding && sourceBranding.colors.length > 0) {
        const primarySourceColor = sourceBranding.colors[0];
        if (targetColors.primary && primarySourceColor) {
          productContent = productContent.replaceAll(
            primarySourceColor,
            targetColors.primary
          );
        }
      }

      const sectionLiquid = `{% comment %} Copied from ${sourceBranding.title || sourceUrl} {% endcomment %}\n${productContent}`;
      await putAsset(shopDomain, theme.id, "sections/main-product.liquid", sectionLiquid);
      copied.push("sections/main-product.liquid");
    }

    return Response.json({
      ok: true,
      copied,
      sourceBranding,
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Copy failed" },
      { status: 500 }
    );
  }
}
