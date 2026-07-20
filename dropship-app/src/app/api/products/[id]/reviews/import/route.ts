import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  if (!body.reviews || !Array.isArray(body.reviews)) {
    return Response.json(
      { error: "reviews array is required" },
      { status: 400 }
    );
  }

  const created = await prisma.review.createMany({
    data: body.reviews.map(
      (r: {
        author: string;
        rating: number;
        title?: string;
        body: string;
        photoUrl?: string;
        verified?: boolean;
        date?: string;
      }) => ({
        productId: id,
        author: r.author || "Anonymous",
        rating: Math.min(5, Math.max(1, r.rating || 5)),
        title: r.title || null,
        body: r.body || "",
        photoUrl: r.photoUrl || null,
        verified: r.verified ?? false,
        reviewDate: r.date ? new Date(r.date) : new Date(),
      })
    ),
  });

  return Response.json({ imported: created.count }, { status: 201 });
}
