import { prisma } from "@/lib/db";
import { isConfigured, getShopDomainForStore } from "@/lib/shopify";
import { getPublishedTheme, putAsset } from "@/lib/shopify-themes";
import { NextRequest } from "next/server";

function generateStarsSvg(rating: number): string {
  return Array.from({ length: 5 }, (_, i) => {
    const fill = i < rating ? "#fbbf24" : "#374151";
    return `<svg width="16" height="16" viewBox="0 0 24 24" fill="${fill}" style="display:inline"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>`;
  }).join("");
}

function generateReviewHtml(
  reviews: Array<{
    author: string;
    rating: number;
    title: string | null;
    body: string;
    photoUrl: string | null;
    verified: boolean;
    reviewDate: Date;
  }>,
  widgetConfig: {
    layout: string;
    showPhotos: boolean;
    showVerified: boolean;
    headerText: string;
    maxDisplay: number;
    customCss: string | null;
  }
): string {
  const displayReviews = reviews.slice(0, widgetConfig.maxDisplay);
  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : "0";

  const layoutClass = `reviews-layout--${widgetConfig.layout}`;

  const reviewCards = displayReviews
    .map(
      (r) => `
    <div class="review-card">
      <div class="review-card__header">
        <div class="review-card__stars">${generateStarsSvg(r.rating)}</div>
        <div class="review-card__meta">
          <span class="review-card__author">${r.author}</span>
          ${widgetConfig.showVerified && r.verified ? '<span class="review-card__verified">Verified Purchase</span>' : ""}
          <span class="review-card__date">${new Date(r.reviewDate).toLocaleDateString()}</span>
        </div>
      </div>
      ${r.title ? `<h4 class="review-card__title">${r.title}</h4>` : ""}
      <p class="review-card__body">${r.body}</p>
      ${widgetConfig.showPhotos && r.photoUrl ? `<img src="${r.photoUrl}" alt="Review photo" class="review-card__photo" loading="lazy">` : ""}
    </div>`
    )
    .join("\n");

  return `<style>
.reviews-widget { padding: 2rem 0; }
.reviews-widget__header { margin-bottom: 1.5rem; }
.reviews-widget__title { font-size: 1.5rem; font-weight: 700; margin-bottom: 0.5rem; }
.reviews-widget__summary { font-size: 0.875rem; color: #6b7280; }
.reviews-layout--list .review-card { padding: 1.5rem 0; border-bottom: 1px solid #e5e7eb; }
.reviews-layout--grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
.reviews-layout--grid .review-card { padding: 1rem; border: 1px solid #e5e7eb; border-radius: 8px; }
.reviews-layout--carousel { display: flex; overflow-x: auto; gap: 1rem; scroll-snap-type: x mandatory; }
.reviews-layout--carousel .review-card { min-width: 300px; scroll-snap-align: start; padding: 1rem; border: 1px solid #e5e7eb; border-radius: 8px; }
.review-card__header { display: flex; align-items: center; gap: 0.75rem; margin-bottom: 0.5rem; flex-wrap: wrap; }
.review-card__stars { display: flex; gap: 2px; }
.review-card__author { font-weight: 600; font-size: 0.875rem; }
.review-card__verified { font-size: 0.75rem; color: #059669; background: #d1fae5; padding: 2px 6px; border-radius: 4px; }
.review-card__date { font-size: 0.75rem; color: #9ca3af; }
.review-card__title { font-weight: 600; margin: 0.5rem 0 0.25rem; }
.review-card__body { font-size: 0.875rem; line-height: 1.5; color: #374151; }
.review-card__photo { max-width: 120px; border-radius: 4px; margin-top: 0.75rem; }
${widgetConfig.customCss || ""}
</style>

<div class="reviews-widget">
  <div class="reviews-widget__header">
    <h2 class="reviews-widget__title">${widgetConfig.headerText}</h2>
    <p class="reviews-widget__summary">${avgRating} out of 5 based on ${reviews.length} review${reviews.length !== 1 ? "s" : ""}</p>
    <div class="reviews-widget__avg-stars">${generateStarsSvg(Math.round(Number(avgRating)))}</div>
  </div>
  <div class="${layoutClass}">
    ${reviewCards}
  </div>
</div>`;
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

  // Fetch reviews
  const reviews = await prisma.review.findMany({
    where: { productId },
    orderBy: { reviewDate: "desc" },
  });

  // Fetch widget config (or use defaults)
  const widgetConfig = (await prisma.reviewWidgetConfig.findFirst({
    where: { storeId: id },
  })) || {
    layout: "list",
    showPhotos: true,
    showVerified: true,
    showRatingFilter: true,
    maxDisplay: 10,
    headerText: "Customer Reviews",
    customCss: null,
  };

  const shopDomain = await getShopDomainForStore(id);
  const theme = await getPublishedTheme(shopDomain);

  if (!theme) {
    return Response.json(
      { error: "No published theme found" },
      { status: 404 }
    );
  }

  try {
    const html = generateReviewHtml(reviews, widgetConfig);

    await putAsset(
      shopDomain,
      theme.id,
      "sections/product-reviews.liquid",
      html
    );

    return Response.json({
      ok: true,
      theme: theme.name,
      reviewCount: reviews.length,
    });
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "Failed to apply" },
      { status: 500 }
    );
  }
}
