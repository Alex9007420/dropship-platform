import { prisma } from "@/lib/db";
import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { getPublishedTheme, putAsset } from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

function generatePerProductLiquid(
  config: {
    galleryStyle: string;
    showTrustBadges: boolean;
    trustBadgeText: string;
    stickyAddToCart: boolean;
    showComparePrice: boolean;
    customCss: string | null;
    images: Array<{ imageUrl: string; altText: string | null }>;
    funnelSections: Array<{
      title: string | null;
      copyText: string;
      imageUrl: string | null;
    }>;
  }
): string {
  const parts: string[] = [];

  // Custom CSS
  if (config.customCss) {
    parts.push(`<style>\n${config.customCss}\n</style>`);
  }

  // Funnel page styles
  parts.push(`<style>
.funnel-section { display: flex; gap: 2rem; align-items: center; padding: 3rem 0; border-bottom: 1px solid #eee; }
.funnel-section:nth-child(even) { flex-direction: row-reverse; }
.funnel-section__image { flex: 0 0 45%; }
.funnel-section__image img { width: 100%; height: auto; border-radius: 8px; }
.funnel-section__copy { flex: 1; }
.funnel-section__title { font-size: 1.5rem; font-weight: 700; margin-bottom: 1rem; }
.funnel-section__text { font-size: 1rem; line-height: 1.7; }
@media (max-width: 768px) {
  .funnel-section, .funnel-section:nth-child(even) { flex-direction: column; }
  .funnel-section__image { flex: none; width: 100%; }
}
</style>`);

  // Product image gallery (5 images)
  const galleryClass = `product-gallery--${config.galleryStyle}`;
  if (config.images.length > 0) {
    const imageHtml = config.images
      .map(
        (img) =>
          `    <img src="${img.imageUrl}" alt="${img.altText || "{{ product.title }}"}" class="product-gallery__image" loading="lazy">`
      )
      .join("\n");
    parts.push(`<div class="product-gallery ${galleryClass}">\n${imageHtml}\n</div>`);
  } else {
    // Fallback to Shopify product images
    parts.push(`<div class="product-gallery ${galleryClass}">
  {% for image in product.images %}
    <img src="{{ image | image_url: width: 800 }}" alt="{{ image.alt | escape }}" class="product-gallery__image" loading="lazy">
  {% endfor %}
</div>`);
  }

  // Product info block
  parts.push(`<div class="product-info">
  <h1 class="product-title">{{ product.title }}</h1>
  <div class="product-price">`);

  if (config.showComparePrice) {
    parts.push(`    {% if product.compare_at_price > product.price %}
      <span class="product-price__compare"><s>{{ product.compare_at_price | money }}</s></span>
    {% endif %}`);
  }

  parts.push(`    <span class="product-price__current">{{ product.price | money }}</span>
  </div>

  {% unless product.has_only_default_variant %}
    <div class="product-variants">
      {% for option in product.options_with_values %}
        <div class="product-variant-option">
          <label>{{ option.name }}</label>
          <select name="options[{{ option.name }}]">
            {% for value in option.values %}
              <option value="{{ value }}">{{ value }}</option>
            {% endfor %}
          </select>
        </div>
      {% endfor %}
    </div>
  {% endunless %}

  <button type="submit" class="product-add-to-cart btn btn--primary">Add to Cart</button>`);

  if (config.showTrustBadges) {
    parts.push(`  <div class="product-trust-badges">
    <p>${config.trustBadgeText}</p>
  </div>`);
  }

  parts.push(`</div>`);

  // Funnel sections (the sales copy sections)
  if (config.funnelSections.length > 0) {
    parts.push(`<div class="product-funnel">`);
    for (const section of config.funnelSections) {
      parts.push(`  <div class="funnel-section">`);
      if (section.imageUrl) {
        parts.push(`    <div class="funnel-section__image">
      <img src="${section.imageUrl}" alt="${section.title || ""}" loading="lazy">
    </div>`);
      }
      parts.push(`    <div class="funnel-section__copy">`);
      if (section.title) {
        parts.push(
          `      <h2 class="funnel-section__title">${section.title}</h2>`
        );
      }
      parts.push(
        `      <div class="funnel-section__text">${section.copyText}</div>`
      );
      parts.push(`    </div>`);
      parts.push(`  </div>`);
    }
    parts.push(`</div>`);
  }

  // Sticky add to cart
  if (config.stickyAddToCart) {
    parts.push(`<div class="product-sticky-atc" id="sticky-atc">
  <div class="product-sticky-atc__inner">
    <span class="product-sticky-atc__title">{{ product.title }}</span>
    <span class="product-sticky-atc__price">{{ product.price | money }}</span>
    <button type="submit" class="btn btn--primary btn--small">Add to Cart</button>
  </div>
</div>
<script>
  (function() {
    var sticky = document.getElementById('sticky-atc');
    if (sticky) {
      window.addEventListener('scroll', function() {
        sticky.classList.toggle('visible', window.scrollY > 600);
      });
    }
  })();
</script>`);
  }

  return parts.join("\n\n");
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
  const { productId } = body;

  if (!productId) {
    return Response.json(
      { error: "productId is required" },
      { status: 400 }
    );
  }

  // Fetch product and its page config
  const product = await prisma.product.findUnique({
    where: { id: productId },
  });

  if (!product) {
    return Response.json({ error: "Product not found" }, { status: 404 });
  }

  const config = await prisma.productPageConfig.findUnique({
    where: { productId },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      funnelSections: { orderBy: { sortOrder: "asc" } },
    },
  });

  if (!config) {
    return Response.json(
      { error: "No page config found for this product" },
      { status: 404 }
    );
  }

  const shopDomain = await getShopDomainForStore(id);
  const theme = await getPublishedTheme(shopDomain);

  if (!theme) {
    return Response.json(
      { error: "No published theme found" },
      { status: 404 }
    );
  }

  try {
    const liquid = generatePerProductLiquid(config);

    // Use product name as handle for the section file
    const handle = product.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    await putAsset(
      shopDomain,
      theme.id,
      `sections/product-${handle}.liquid`,
      liquid
    );

    return Response.json({ ok: true, theme: theme.name, handle });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Failed to apply" },
      { status: 500 }
    );
  }
}
