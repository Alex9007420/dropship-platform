import { prisma } from "@/lib/db";
import { NextRequest } from "next/server";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const reviews = await prisma.review.findMany({
    where: { productId: id },
    orderBy: { reviewDate: "desc" },
  });

  return Response.json(reviews);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await request.json();

  const review = await prisma.review.create({
    data: {
      productId: id,
      author: body.author,
      rating: body.rating,
      title: body.title || null,
      body: body.body,
      photoUrl: body.photoUrl || null,
      verified: body.verified ?? false,
      reviewDate: body.reviewDate ? new Date(body.reviewDate) : new Date(),
    },
  });

  return Response.json(review, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const body = await request.json();

  if (!body.id) {
    return Response.json({ error: "id required" }, { status: 400 });
  }

  const review = await prisma.review.update({
    where: { id: body.id },
    data: {
      author: body.author,
      rating: body.rating,
      title: body.title,
      body: body.body,
      photoUrl: body.photoUrl,
      verified: body.verified,
      reviewDate: body.reviewDate ? new Date(body.reviewDate) : undefined,
    },
  });

  return Response.json(review);
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("reviewId");
  if (!id) {
    return Response.json({ error: "reviewId required" }, { status: 400 });
  }

  await prisma.review.delete({ where: { id } });
  return Response.json({ ok: true });
}
