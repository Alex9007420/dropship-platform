import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { getPublishedTheme, putAsset } from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

interface SectionConfig {
  id: string;
  type: string;
  label: string;
  enabled: boolean;
  settings: Record<string, string>;
}

interface HomePageRequest {
  sections: SectionConfig[];
  aiPrompt?: string;
}

function generateSectionLiquid(section: SectionConfig): string {
  const s = section.settings;

  switch (section.type) {
    case "hero-banner":
      return `<section class="hero-banner">
  ${s.imageUrl ? `<img src="${s.imageUrl}" alt="${s.heading || ""}" class="hero-banner__image" loading="eager">` : ""}
  <div class="hero-banner__content">
    <h1 class="hero-banner__heading">${s.heading || ""}</h1>
    ${s.subheading ? `<p class="hero-banner__subheading">${s.subheading}</p>` : ""}
    ${s.buttonText ? `<a href="${s.buttonLink || "/collections/all"}" class="btn btn--primary">${s.buttonText}</a>` : ""}
  </div>
</section>`;

    case "featured-products":
      return `<section class="featured-products">
  <h2 class="section-heading">${s.heading || "Featured Products"}</h2>
  <div class="featured-products__grid" style="--columns: ${s.columns || "4"}">
    {% for product in collections.all.products limit: ${s.count || "8"} %}
      <div class="product-card">
        <a href="{{ product.url }}">
          <img src="{{ product.featured_image | image_url: width: 400 }}" alt="{{ product.title | escape }}" loading="lazy">
          <h3>{{ product.title }}</h3>
          <span class="product-card__price">{{ product.price | money }}</span>
        </a>
      </div>
    {% endfor %}
  </div>
</section>`;

    case "testimonials":
      return `<section class="testimonials">
  <h2 class="section-heading">${s.heading || "What our customers say"}</h2>
  <div class="testimonials__grid">
    {% for block in section.blocks %}
      <div class="testimonial-card">
        <p class="testimonial-card__text">"{{ block.settings.text }}"</p>
        <p class="testimonial-card__author">— {{ block.settings.author }}</p>
      </div>
    {% endfor %}
  </div>
</section>`;

    case "brand-story":
      return `<section class="brand-story">
  <div class="brand-story__content">
    <h2 class="section-heading">${s.heading || "Our Story"}</h2>
    ${s.text ? `<div class="brand-story__text">${s.text}</div>` : ""}
  </div>
  ${s.imageUrl ? `<div class="brand-story__image"><img src="${s.imageUrl}" alt="${s.heading || ""}" loading="lazy"></div>` : ""}
</section>`;

    case "faq":
      return `<section class="faq">
  <h2 class="section-heading">${s.heading || "FAQ"}</h2>
  <div class="faq__list">
    {% for block in section.blocks %}
      <details class="faq__item">
        <summary>{{ block.settings.question }}</summary>
        <div class="faq__answer">{{ block.settings.answer }}</div>
      </details>
    {% endfor %}
  </div>
</section>`;

    case "newsletter":
      return `<section class="newsletter">
  <div class="newsletter__content">
    <h2 class="section-heading">${s.heading || "Stay in the loop"}</h2>
    ${s.subheading ? `<p class="newsletter__subheading">${s.subheading}</p>` : ""}
    <form class="newsletter__form" action="/contact#contact_form" method="post">
      <input type="hidden" name="form_type" value="customer">
      <input type="hidden" name="contact[tags]" value="newsletter">
      <input type="email" name="contact[email]" placeholder="Your email address" required class="newsletter__input">
      <button type="submit" class="btn btn--primary">Subscribe</button>
    </form>
  </div>
</section>`;

    case "instagram-feed":
      return `<section class="instagram-feed">
  <h2 class="section-heading">${s.heading || "Follow us on Instagram"}</h2>
  ${s.handle ? `<p class="instagram-feed__handle">@${s.handle}</p>` : ""}
  <div class="instagram-feed__grid" id="instagram-feed"></div>
</section>`;

    default:
      return `<!-- Unknown section type: ${section.type} -->`;
  }
}

function generateHomeLiquid(sections: SectionConfig[]): string {
  const enabledSections = sections.filter((s) => s.enabled);
  const parts = enabledSections.map(generateSectionLiquid);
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

  const body: HomePageRequest = await request.json();
  const shopDomain = await getShopDomainForStore(id);
  const theme = await getPublishedTheme(shopDomain);

  if (!theme) {
    return Response.json(
      { error: "No published theme found" },
      { status: 404 }
    );
  }

  try {
    const liquid = generateHomeLiquid(body.sections);

    // Write as a section that index.liquid or index.json references
    await putAsset(
      shopDomain,
      theme.id,
      "sections/custom-home.liquid",
      liquid
    );

    return Response.json({ ok: true, theme: theme.name });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Failed to apply" },
      { status: 500 }
    );
  }
}
