import { execFile, spawn } from "child_process";
import { promisify } from "util";
import { join } from "path";
import { mkdirSync, existsSync } from "fs";

const exec = promisify(execFile);

const DATA_DIR = join(process.cwd(), "data", "videos");
const COOKIES_PATH = join(process.cwd(), "data", "cookies.txt");

/** Extra yt-dlp args: JS runtime + cookies file when present. */
function ytdlpExtras(url?: string): string[] {
  const args = ["--js-runtimes", "node"];
  if (existsSync(COOKIES_PATH)) {
    args.push("--cookies", COOKIES_PATH);
  }
  // Facebook/Meta needs a browser user-agent to avoid blocks
  if (url && /facebook\.com|fb\.com|fb\.watch/i.test(url)) {
    args.push(
      "--user-agent",
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
    );
  }
  return args;
}

/**
 * Download a video using yt-dlp. Returns the local file path.
 * Creates the product directory if it doesn't exist.
 */
export async function downloadVideo(
  url: string,
  productId: string,
  fileId: string
): Promise<{ localPath: string; durationSec: number | null }> {
  const productDir = join(DATA_DIR, productId);
  if (!existsSync(productDir)) {
    mkdirSync(productDir, { recursive: true });
  }

  const outputPath = join(productDir, `${fileId}.mp4`);
  const outputTemplate = join(productDir, `${fileId}.%(ext)s`);

  await exec(
    "yt-dlp",
    [
      url,
      "-o",
      outputTemplate,
      "-S",
      "vcodec:h264",
      "--merge-output-format",
      "mp4",
      "--no-playlist",
      "--max-filesize",
      "100M",
      ...ytdlpExtras(url),
    ],
    { maxBuffer: 5 * 1024 * 1024, timeout: 120000 }
  );

  // Get duration via ffprobe
  const durationSec = await getVideoDuration(outputPath);

  return { localPath: `${productId}/${fileId}.mp4`, durationSec };
}

/**
 * Get video duration in seconds using ffprobe.
 */
export async function getVideoDuration(
  filePath: string
): Promise<number | null> {
  try {
    const { stdout } = await exec("ffprobe", [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      filePath,
    ]);
    const data = JSON.parse(stdout);
    return parseFloat(data.format?.duration) || null;
  } catch {
    return null;
  }
}

/**
 * Generate a thumbnail image from a downloaded video using ffmpeg.
 * Returns the relative path (e.g. "productId/fileId.jpg") or null on failure.
 */
export async function generateThumbnail(
  productId: string,
  fileId: string
): Promise<string | null> {
  const videoPath = join(DATA_DIR, productId, `${fileId}.mp4`);
  const thumbPath = join(DATA_DIR, productId, `${fileId}.jpg`);

  if (!existsSync(videoPath)) return null;

  try {
    await exec("ffmpeg", [
      "-i",
      videoPath,
      "-ss",
      "1",
      "-vframes",
      "1",
      "-q:v",
      "3",
      "-y",
      thumbPath,
    ], { timeout: 15000 });
    return `${productId}/${fileId}.jpg`;
  } catch {
    return null;
  }
}

/**
 * Download a video with progress callback (uses spawn for streaming output).
 */
export function downloadVideoWithProgress(
  url: string,
  productId: string,
  fileId: string,
  onProgress?: (percent: number) => void
): Promise<{ localPath: string; durationSec: number | null }> {
  return new Promise((resolve, reject) => {
    const productDir = join(DATA_DIR, productId);
    if (!existsSync(productDir)) {
      mkdirSync(productDir, { recursive: true });
    }

    const outputTemplate = join(productDir, `${fileId}.%(ext)s`);
    const outputPath = join(productDir, `${fileId}.mp4`);

    const proc = spawn("yt-dlp", [
      url,
      "-o",
      outputTemplate,
      "-S",
      "vcodec:h264",
      "--merge-output-format",
      "mp4",
      "--no-playlist",
      "--max-filesize",
      "100M",
      "--newline",
      ...ytdlpExtras(url),
    ]);

    proc.stdout.on("data", (data: Buffer) => {
      const line = data.toString();
      const match = line.match(/(\d+\.?\d*)%/);
      if (match && onProgress) {
        onProgress(parseFloat(match[1]));
      }
    });

    proc.on("close", async (code) => {
      if (code !== 0) {
        reject(new Error(`yt-dlp exited with code ${code}`));
        return;
      }
      const durationSec = await getVideoDuration(outputPath);
      resolve({ localPath: `${productId}/${fileId}.mp4`, durationSec });
    });

    proc.on("error", reject);
  });
}
