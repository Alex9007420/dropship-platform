import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { downloadVideo, generateThumbnail } from "@/lib/video-download";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const video = await prisma.sourceVideo.findUnique({ where: { id } });

  if (!video) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (video.status === "downloading") {
    return Response.json({ error: "Already downloading" }, { status: 409 });
  }

  // Mark as downloading
  await prisma.sourceVideo.update({
    where: { id },
    data: { status: "downloading", errorMessage: null },
  });

  // Run download async — don't await
  downloadVideo(video.sourceUrl, video.productId, id)
    .then(async ({ localPath, durationSec }) => {
      // Generate a local thumbnail so we don't rely on expiring CDN URLs
      const thumbPath = await generateThumbnail(video.productId, id);
      const thumbnailUrl = thumbPath
        ? `/dropshipping/api/ad-studio/media/${thumbPath}`
        : undefined;
      await prisma.sourceVideo.update({
        where: { id },
        data: {
          status: "downloaded",
          localPath,
          durationSec,
          ...(thumbnailUrl && { thumbnailUrl }),
        },
      });
    })
    .catch(async (err: Error) => {
      let msg = err.message;
      if (msg.includes("Sign in to confirm") || msg.includes("cookies")) {
        msg =
          "This video requires authentication. Export cookies from your browser to data/cookies.txt (Netscape format) and retry.";
      } else if (
        msg.includes("Unsupported URL") ||
        msg.includes("No video formats found")
      ) {
        const isFacebook =
          video.sourceUrl.includes("facebook.com") ||
          video.sourceUrl.includes("fb.com");
        if (isFacebook) {
          msg =
            "Facebook/Meta Ad Library videos require authentication. Export cookies from your browser to data/cookies.txt while logged into Facebook.";
        }
      }
      await prisma.sourceVideo.update({
        where: { id },
        data: { status: "error", errorMessage: msg },
      });
    });

  return Response.json({ status: "downloading" });
}
