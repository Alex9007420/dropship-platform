import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { transcribeVideo, analyzeVisuals } from "@/lib/video-analysis";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const video = await prisma.sourceVideo.findUnique({ where: { id } });

  if (!video) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (!video.localPath || !["downloaded", "ready"].includes(video.status)) {
    return Response.json(
      { error: "Video must be downloaded first" },
      { status: 400 }
    );
  }

  if (video.analysisStatus === "analyzing") {
    return Response.json({ error: "Already analyzing" }, { status: 409 });
  }

  await prisma.sourceVideo.update({
    where: { id },
    data: { analysisStatus: "analyzing", analysisError: null },
  });

  // Run both in parallel — don't await
  Promise.all([
    transcribeVideo(video.localPath).catch((err: Error) => ({
      __error: true,
      field: "transcript",
      message: err.message,
    })),
    analyzeVisuals(video.localPath).catch((err: Error) => ({
      __error: true,
      field: "visualAnalysis",
      message: err.message,
    })),
  ]).then(async ([transcriptResult, visualResult]) => {
    const errors: string[] = [];
    const data: Record<string, string> = {};

    if (
      typeof transcriptResult === "object" &&
      "__error" in transcriptResult
    ) {
      errors.push(`Transcription: ${transcriptResult.message}`);
    } else {
      data.transcript = transcriptResult as string;
    }

    if (typeof visualResult === "object" && "__error" in visualResult) {
      errors.push(`Visual analysis: ${visualResult.message}`);
    } else {
      data.visualAnalysis = JSON.stringify(visualResult);
    }

    await prisma.sourceVideo.update({
      where: { id },
      data: {
        ...data,
        analysisStatus: errors.length > 0 ? "error" : "done",
        analysisError: errors.length > 0 ? errors.join("; ") : null,
      },
    });
  });

  return Response.json({ status: "analyzing" });
}
