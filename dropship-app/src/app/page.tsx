import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

const STAGES = [
  { key: "research", label: "Research" },
  { key: "validated", label: "Validated" },
  { key: "store-live", label: "Store Live" },
  { key: "creatives-ready", label: "Creatives Ready" },
  { key: "testing", label: "Testing" },
  { key: "scaling", label: "Scaling" },
  { key: "dead", label: "Dead" },
];

export default async function PipelinePage() {
  const products = await prisma.product.findMany({
    include: { store: true },
    orderBy: { updatedAt: "desc" },
  });

  const grouped = STAGES.map((stage) => ({
    ...stage,
    products: products.filter((p) => p.stage === stage.key),
  }));

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Pipeline</h1>
        <span className="text-sm text-neutral-500">
          {products.length} product{products.length !== 1 && "s"}
        </span>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {grouped.map((stage) => (
          <div
            key={stage.key}
            className="min-w-[220px] w-[220px] shrink-0 bg-neutral-900 rounded-lg border border-neutral-800"
          >
            <div className="px-3 py-2.5 border-b border-neutral-800 flex items-center justify-between">
              <span className="text-sm font-medium">{stage.label}</span>
              <span className="text-xs text-neutral-500 bg-neutral-800 px-1.5 py-0.5 rounded">
                {stage.products.length}
              </span>
            </div>
            <div className="p-2 space-y-2 min-h-[120px]">
              {stage.products.length === 0 ? (
                <p className="text-xs text-neutral-600 text-center py-8">
                  No products
                </p>
              ) : (
                stage.products.map((product) => (
                  <div
                    key={product.id}
                    className="bg-neutral-800 rounded-md p-3 border border-neutral-700 hover:border-neutral-600 transition-colors"
                  >
                    <p className="text-sm font-medium">{product.name}</p>
                    <p className="text-xs text-neutral-500 mt-1">
                      {product.niche}
                    </p>
                    {product.scoreTotal && (
                      <div className="mt-2 flex items-center gap-1.5">
                        <span className="text-xs text-neutral-400">Score</span>
                        <span
                          className={`text-xs font-mono font-medium ${
                            product.scoreTotal >= 20
                              ? "text-green-400"
                              : product.scoreTotal >= 15
                              ? "text-yellow-400"
                              : "text-red-400"
                          }`}
                        >
                          {product.scoreTotal}/25
                        </span>
                      </div>
                    )}
                    {product.margin && (
                      <p className="text-xs text-neutral-500 mt-1">
                        Margin: {Math.round(product.margin)}%
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
