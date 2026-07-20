-- AlterTable
ALTER TABLE "Store" ADD COLUMN "brandColors" TEXT;
ALTER TABLE "Store" ADD COLUMN "fontBody" TEXT;
ALTER TABLE "Store" ADD COLUMN "fontHeading" TEXT;
ALTER TABLE "Store" ADD COLUMN "logoUrl" TEXT;
ALTER TABLE "Store" ADD COLUMN "shopDomain" TEXT;
ALTER TABLE "Store" ADD COLUMN "tagline" TEXT;

-- CreateTable
CREATE TABLE "GeneratedImage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "prompt" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "storeId" TEXT,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GeneratedImage_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
