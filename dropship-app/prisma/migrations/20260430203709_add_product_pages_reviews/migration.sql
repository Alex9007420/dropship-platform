-- AlterTable
ALTER TABLE "Product" ADD COLUMN "shopifyProductId" TEXT;

-- CreateTable
CREATE TABLE "ProductPageConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "galleryStyle" TEXT NOT NULL DEFAULT 'carousel',
    "showTrustBadges" BOOLEAN NOT NULL DEFAULT true,
    "trustBadgeText" TEXT NOT NULL DEFAULT 'Free Shipping | 30-Day Returns | Secure Checkout',
    "stickyAddToCart" BOOLEAN NOT NULL DEFAULT true,
    "showComparePrice" BOOLEAN NOT NULL DEFAULT true,
    "customCss" TEXT,
    "shopifyProductId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProductPageConfig_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProductImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productPageConfigId" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "altText" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductImage_productPageConfigId_fkey" FOREIGN KEY ("productPageConfigId") REFERENCES "ProductPageConfig" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FunnelSection" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productPageConfigId" TEXT NOT NULL,
    "title" TEXT,
    "copyText" TEXT NOT NULL DEFAULT '',
    "imageUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "sourceImageUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FunnelSection_productPageConfigId_fkey" FOREIGN KEY ("productPageConfigId") REFERENCES "ProductPageConfig" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT,
    "body" TEXT NOT NULL,
    "photoUrl" TEXT,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "reviewDate" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReviewWidgetConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "storeId" TEXT NOT NULL,
    "layout" TEXT NOT NULL DEFAULT 'list',
    "showPhotos" BOOLEAN NOT NULL DEFAULT true,
    "showVerified" BOOLEAN NOT NULL DEFAULT true,
    "showRatingFilter" BOOLEAN NOT NULL DEFAULT true,
    "maxDisplay" INTEGER NOT NULL DEFAULT 10,
    "headerText" TEXT NOT NULL DEFAULT 'Customer Reviews',
    "customCss" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ReviewWidgetConfig_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductPageConfig_productId_key" ON "ProductPageConfig"("productId");
