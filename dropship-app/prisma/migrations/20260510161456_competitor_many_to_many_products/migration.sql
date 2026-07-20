/*
  Warnings:

  - You are about to drop the column `productId` on the `Competitor` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "_CompetitorToProduct" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_CompetitorToProduct_A_fkey" FOREIGN KEY ("A") REFERENCES "Competitor" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_CompetitorToProduct_B_fkey" FOREIGN KEY ("B") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Competitor" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT,
    "imageUrls" TEXT,
    "notes" TEXT,
    "adCopy" TEXT,
    "platform" TEXT,
    "adFormat" TEXT,
    "price" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Competitor" ("adCopy", "adFormat", "createdAt", "id", "imageUrls", "name", "notes", "platform", "price", "type", "updatedAt", "url") SELECT "adCopy", "adFormat", "createdAt", "id", "imageUrls", "name", "notes", "platform", "price", "type", "updatedAt", "url" FROM "Competitor";
DROP TABLE "Competitor";
ALTER TABLE "new_Competitor" RENAME TO "Competitor";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "_CompetitorToProduct_AB_unique" ON "_CompetitorToProduct"("A", "B");

-- CreateIndex
CREATE INDEX "_CompetitorToProduct_B_index" ON "_CompetitorToProduct"("B");
