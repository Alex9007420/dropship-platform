import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { extractClips } from "@/lib/video";
import { randomUUID } from "crypto";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const video = await prisma.sourceVideo.findUnique({ where: { id } });

  if (!video) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (!video.localPath || (video.status !== "downloaded" && video.status !== "ready")) {
    return Response.json(
      { error: video.status === "extracting" ? "Already extracting" : "Video must be downloaded first" },
      { status: video.status === "extracting" ? 409 : 400 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const sceneThreshold = (body as { sceneThreshold?: number }).sceneThreshold ?? 0.3;

  // Mark as extracting
  await prisma.sourceVideo.update({
    where: { id },
    data: { status: "extracting", errorMessage: null },
  });

  // Run extraction async
  extractClips(
    video.localPath,
    video.productId,
    id,
    sceneThreshold,
    () => randomUUID().replace(/-/g, "").substring(0, 16)
  )
    .then(async (clips) => {
      // Create clip records in DB
      for (let i = 0; i < clips.length; i++) {
        const clip = clips[i];
        await prisma.clip.create({
          data: {
            id: clip.id,
            sourceVideoId: id,
            productId: video.productId,
            localPath: clip.localPath,
            thumbnailPath: clip.thumbnailPath,
            startTimeSec: clip.startTimeSec,
            endTimeSec: clip.endTimeSec,
            durationSec: clip.durationSec,
            sortOrder: i,
          },
        });
      }

      await prisma.sourceVideo.update({
        where: { id },
        data: { status: "ready" },
      });
    })
    .catch(async (err: Error) => {
      await prisma.sourceVideo.update({
        where: { id },
        data: { status: "error", errorMessage: err.message },
      });
    });

  return Response.json({ status: "extracting" });
}
