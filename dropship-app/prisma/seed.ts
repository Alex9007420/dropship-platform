import { PrismaClient } from "../src/generated/prisma/client.js";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const adapter = new PrismaBetterSqlite3({
  url: `file:${path.resolve(__dirname, "..", "dev.db")}`,
});

const prisma = new PrismaClient({ adapter });

async function main() {
  const store = await prisma.store.upsert({
    where: { id: "gentlemuse" },
    update: { shopDomain: "dp9tcj-t3" },
    create: {
      id: "gentlemuse",
      name: "Gentlemuse",
      url: "https://gentlemuse.de",
      niche: "Beauty / Skincare",
      shopDomain: "dp9tcj-t3",
      status: "pre-launch",
    },
  });

  await prisma.product.upsert({
    where: { id: "facelift-wand" },
    update: {},
    create: {
      id: "facelift-wand",
      name: "Facelift Wand",
      niche: "Beauty / Skincare",
      stage: "store-live",
      storeId: store.id,
    },
  });
}

main()
  .then(() => {
    console.log("Seeded.");
    process.exit(0);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
