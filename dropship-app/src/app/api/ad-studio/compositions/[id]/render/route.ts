import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { concatenateClips, mixVoiceover, scaleToAspect } from "@/lib/video";
import { join } from "path";
import { existsSync, unlinkSync } from "fs";
import { mkdirSync } from "fs";

const DATA_DIR = join(process.cwd(), "data", "videos");

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const composition = await prisma.adComposition.findUnique({
    where: { id },
    include: {
      clips: {
        orderBy: { sortOrder: "asc" },
        include: { clip: true },
      },
      voiceover: true,
    },
  });

  if (!composition) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (composition.clips.length === 0) {
    return Response.json(
      { error: "Add at least one clip to render" },
      { status: 400 }
    );
  }

  if (composition.status === "rendering") {
    return Response.json({ error: "Already rendering" }, { status: 409 });
  }

  // Mark as rendering
  await prisma.adComposition.update({
    where: { id },
    data: { status: "rendering", errorMessage: null },
  });

  // Run render async
  (async () => {
    try {
      const adsDir = join(DATA_DIR, composition.productId, "ads");
      if (!existsSync(adsDir)) {
        mkdirSync(adsDir, { recursive: true });
      }

      const transitions = composition.clips.map((cc) => cc.transition);

      // Step 1: Scale each clip to the target aspect ratio
      // All clips must share the same resolution before concat
      const scaledClipPaths: string[] = [];
      for (let i = 0; i < composition.clips.length; i++) {
        const cc = composition.clips[i];
        const srcPath = join(DATA_DIR, cc.clip.localPath);
        const scaledPath = join(adsDir, `${id}_clip${i}.mp4`);
        await scaleToAspect(srcPath, scaledPath, composition.aspectRatio);
        scaledClipPaths.push(scaledPath);
      }

      // Step 2: Concatenate the scaled clips
      const concatPath = join(adsDir, `${id}_concat.mp4`);
      await concatenateClips(scaledClipPaths, concatPath, transitions, true);

      // Step 3: Mix voiceover if present
      let finalPath: string;
      if (
        composition.voiceover &&
        composition.voiceover.status === "ready" &&
        composition.voiceover.localPath
      ) {
        finalPath = join(adsDir, `${id}.mp4`);
        const voiceoverAbsPath = join(
          DATA_DIR,
          composition.voiceover.localPath
        );
        await mixVoiceover(concatPath, voiceoverAbsPath, finalPath);
      } else {
        finalPath = join(adsDir, `${id}.mp4`);
        const { renameSync } = await import("fs");
        renameSync(concatPath, finalPath);
      }

      // Cleanup temp files
      for (const p of scaledClipPaths) {
        if (existsSync(p)) unlinkSync(p);
      }
      if (existsSync(concatPath) && concatPath !== finalPath)
        unlinkSync(concatPath);

      // Get duration
      const { getVideoInfo } = await import("@/lib/video");
      const info = await getVideoInfo(finalPath);

      const outputPath = `${composition.productId}/ads/${id}.mp4`;
      await prisma.adComposition.update({
        where: { id },
        data: {
          status: "rendered",
          outputPath,
          durationSec: info.durationSec,
        },
      });
    } catch (err) {
      await prisma.adComposition.update({
        where: { id },
        data: { status: "error", errorMessage: (err as Error).message },
      });
    }
  })();

  return Response.json({ status: "rendering" });
}
