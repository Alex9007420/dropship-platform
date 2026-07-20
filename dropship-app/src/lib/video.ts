import { execFile } from "child_process";
import { promisify } from "util";
import { join } from "path";
import { mkdirSync, existsSync, unlinkSync } from "fs";

const exec = promisify(execFile);
const DATA_DIR = join(process.cwd(), "data", "videos");

interface SceneBoundary {
  timeSec: number;
}

/**
 * Detect scene changes in a video using FFmpeg.
 * Returns timestamps where scenes change.
 */
export async function detectScenes(
  filePath: string,
  threshold = 0.3
): Promise<SceneBoundary[]> {
  const { stderr } = await exec(
    "ffmpeg",
    [
      "-i",
      filePath,
      "-filter:v",
      `select='gt(scene,${threshold})',showinfo`,
      "-f",
      "null",
      "-",
    ],
    { maxBuffer: 50 * 1024 * 1024, timeout: 600000 }
  );

  const boundaries: SceneBoundary[] = [];
  const lines = stderr.split("\n");

  for (const line of lines) {
    const match = line.match(/pts_time:(\d+\.?\d*)/);
    if (match) {
      boundaries.push({ timeSec: parseFloat(match[1]) });
    }
  }

  return boundaries;
}

/**
 * Get video duration and metadata using ffprobe.
 */
export async function getVideoInfo(
  filePath: string
): Promise<{ durationSec: number; width: number; height: number }> {
  const { stdout } = await exec("ffprobe", [
    "-v",
    "quiet",
    "-print_format",
    "json",
    "-show_format",
    "-show_streams",
    filePath,
  ]);

  const data = JSON.parse(stdout);
  const videoStream = data.streams?.find(
    (s: { codec_type: string }) => s.codec_type === "video"
  );

  return {
    durationSec: parseFloat(data.format?.duration) || 0,
    width: videoStream?.width || 0,
    height: videoStream?.height || 0,
  };
}

/**
 * Cut a clip from a video file.
 */
export async function cutClip(
  inputPath: string,
  outputPath: string,
  startSec: number,
  endSec: number
): Promise<void> {
  const dir = join(outputPath, "..");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  await exec(
    "ffmpeg",
    [
      "-i",
      inputPath,
      "-ss",
      String(startSec),
      "-to",
      String(endSec),
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "23",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      "-movflags",
      "+faststart",
      "-avoid_negative_ts",
      "1",
      "-y",
      outputPath,
    ],
    { timeout: 120000 }
  );
}

/**
 * Generate a thumbnail from a video at a specific timestamp.
 */
export async function generateThumbnail(
  inputPath: string,
  outputPath: string,
  atSec: number
): Promise<void> {
  const dir = join(outputPath, "..");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  await exec(
    "ffmpeg",
    [
      "-ss",
      String(atSec),
      "-i",
      inputPath,
      "-vframes",
      "1",
      "-q:v",
      "5",
      "-y",
      outputPath,
    ],
    { timeout: 60000 }
  );
}

/**
 * Extract all clips from a video based on scene detection.
 * Returns clip metadata.
 */
export async function extractClips(
  videoPath: string,
  productId: string,
  sourceVideoId: string,
  sceneThreshold = 0.3,
  generateClipId: () => string = () =>
    Math.random().toString(36).substring(2, 10)
): Promise<
  Array<{
    id: string;
    localPath: string;
    thumbnailPath: string;
    startTimeSec: number;
    endTimeSec: number;
    durationSec: number;
  }>
> {
  const absolutePath = join(DATA_DIR, videoPath);
  const info = await getVideoInfo(absolutePath);
  const scenes = await detectScenes(absolutePath, sceneThreshold);

  // Build time ranges: [0, scene1, scene2, ..., end]
  const boundaries = [0, ...scenes.map((s) => s.timeSec), info.durationSec];
  const clips: Array<{
    id: string;
    localPath: string;
    thumbnailPath: string;
    startTimeSec: number;
    endTimeSec: number;
    durationSec: number;
  }> = [];

  const clipsDir = join(DATA_DIR, productId, "clips");
  if (!existsSync(clipsDir)) {
    mkdirSync(clipsDir, { recursive: true });
  }

  for (let i = 0; i < boundaries.length - 1; i++) {
    const start = boundaries[i];
    const end = boundaries[i + 1];
    const duration = end - start;

    // Skip very short clips (< 0.5s)
    if (duration < 0.5) continue;

    const clipId = generateClipId();
    const clipPath = `${productId}/clips/${clipId}.mp4`;
    const thumbPath = `${productId}/clips/${clipId}_thumb.jpg`;

    await cutClip(
      absolutePath,
      join(DATA_DIR, clipPath),
      start,
      end
    );

    // Generate thumbnail from the clip itself (fast — clips are short)
    try {
      await generateThumbnail(
        join(DATA_DIR, clipPath),
        join(DATA_DIR, thumbPath),
        duration / 2
      );
    } catch {
      // Thumbnail generation is non-critical
    }

    clips.push({
      id: clipId,
      localPath: clipPath,
      thumbnailPath: thumbPath,
      startTimeSec: start,
      endTimeSec: end,
      durationSec: duration,
    });
  }

  return clips;
}

/**
 * Concatenate multiple clips into a single video.
 */
export async function concatenateClips(
  clipPaths: string[],
  outputPath: string,
  transitions: string[] = [],
  absolutePaths = false
): Promise<void> {
  const dir = join(outputPath, "..");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  // Simple concatenation via concat demuxer
  const { writeFileSync, unlinkSync } = await import("fs");
  const listFile = outputPath + ".concat.txt";

  const lines = clipPaths.map(
    (p) => `file '${(absolutePaths ? p : join(DATA_DIR, p)).replace(/'/g, "'\\''")}'`
  );
  writeFileSync(listFile, lines.join("\n"));

  try {
    if (transitions.every((t) => t === "cut" || !t)) {
      // Simple concat (no transitions)
      await exec(
        "ffmpeg",
        [
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listFile,
          "-c",
          "copy",
          "-y",
          outputPath,
        ],
        { timeout: 120000 }
      );
    } else {
      // Re-encode with crossfade transitions
      // For simplicity, use concat with re-encode
      await exec(
        "ffmpeg",
        [
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listFile,
          "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "23",
          "-c:a",
          "aac",
          "-y",
          outputPath,
        ],
        { timeout: 300000 }
      );
    }
  } finally {
    unlinkSync(listFile);
  }
}

/**
 * Mix a voiceover audio track onto a video.
 */
export async function mixVoiceover(
  videoPath: string,
  voiceoverPath: string,
  outputPath: string,
  voiceoverVolume = 1.0,
  originalVolume = 0.15
): Promise<void> {
  const dir = join(outputPath, "..");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  await exec(
    "ffmpeg",
    [
      "-i",
      videoPath,
      "-i",
      voiceoverPath,
      "-filter_complex",
      `[0:a]volume=${originalVolume}[a0];[1:a]volume=${voiceoverVolume}[a1];[a0][a1]amix=inputs=2:duration=longest[a]`,
      "-map",
      "0:v",
      "-map",
      "[a]",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-y",
      outputPath,
    ],
    { timeout: 300000 }
  );
}

/**
 * Scale video to a target aspect ratio with padding.
 */
export async function scaleToAspect(
  inputPath: string,
  outputPath: string,
  aspectRatio: string
): Promise<void> {
  const dimensions: Record<string, string> = {
    "9:16": "1080:1920",
    "1:1": "1080:1080",
    "16:9": "1920:1080",
  };

  const [w, h] = (dimensions[aspectRatio] || "1080:1920").split(":");

  await exec(
    "ffmpeg",
    [
      "-i",
      inputPath,
      "-vf",
      `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:black,setsar=1`,
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "23",
      "-c:a",
      "aac",
      "-y",
      outputPath,
    ],
    { timeout: 300000 }
  );
}

/**
 * Extract audio from a video as 16kHz mono WAV (optimal for Whisper).
 */
export async function extractAudio(
  inputPath: string,
  outputPath: string
): Promise<void> {
  const dir = join(outputPath, "..");
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }

  await exec(
    "ffmpeg",
    ["-i", inputPath, "-vn", "-ar", "16000", "-ac", "1", "-f", "wav", "-y", outputPath],
    { timeout: 300000 }
  );
}

/**
 * Extract evenly-spaced frames from a video.
 * Returns array of output file paths.
 */
export async function extractFrames(
  inputPath: string,
  outputDir: string,
  count = 6
): Promise<string[]> {
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  const info = await getVideoInfo(inputPath);
  const paths: string[] = [];

  for (let i = 1; i <= count; i++) {
    const atSec = (info.durationSec / (count + 1)) * i;
    const outPath = join(outputDir, `frame_${i}.jpg`);
    await generateThumbnail(inputPath, outPath, atSec);
    paths.push(outPath);
  }

  return paths;
}

/**
 * Split audio into chunks under a max size (bytes).
 * Returns array of chunk file paths.
 */
export async function splitAudio(
  inputPath: string,
  outputDir: string,
  chunkDurationSec = 600
): Promise<string[]> {
  if (!existsSync(outputDir)) {
    mkdirSync(outputDir, { recursive: true });
  }

  const info = await getVideoInfo(inputPath);
  const chunks: string[] = [];
  let start = 0;
  let i = 0;

  while (start < info.durationSec) {
    const chunkPath = join(outputDir, `chunk_${i}.wav`);
    await exec(
      "ffmpeg",
      [
        "-i", inputPath,
        "-ss", String(start),
        "-t", String(chunkDurationSec),
        "-vn", "-ar", "16000", "-ac", "1", "-f", "wav", "-y",
        chunkPath,
      ],
      { timeout: 300000 }
    );
    chunks.push(chunkPath);
    start += chunkDurationSec;
    i++;
  }

  return chunks;
}
