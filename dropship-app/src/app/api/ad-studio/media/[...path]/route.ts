import { NextRequest } from "next/server";
import { readFile, stat } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";

const DATA_DIR = join(process.cwd(), "data", "videos");

const MIME_TYPES: Record<string, string> = {
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: segments } = await params;
  const filePath = join(DATA_DIR, ...segments);

  // Prevent directory traversal
  if (!filePath.startsWith(DATA_DIR)) {
    return new Response("Forbidden", { status: 403 });
  }

  if (!existsSync(filePath)) {
    return new Response("Not found", { status: 404 });
  }

  const fileStats = await stat(filePath);
  const ext = filePath.substring(filePath.lastIndexOf(".")).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  // Handle Range requests for video seeking
  const range = request.headers.get("range");
  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = parseInt(match[1], 10);
      const end = match[2] ? parseInt(match[2], 10) : fileStats.size - 1;
      const chunkSize = end - start + 1;

      const buffer = Buffer.alloc(chunkSize);
      const { createReadStream } = await import("fs");
      const stream = createReadStream(filePath, { start, end });
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(Buffer.from(chunk));
      }
      const data = Buffer.concat(chunks);

      return new Response(data, {
        status: 206,
        headers: {
          "Content-Range": `bytes ${start}-${end}/${fileStats.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": String(chunkSize),
          "Content-Type": contentType,
        },
      });
    }
  }

  const data = await readFile(filePath);
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Length": String(fileStats.size),
    "Accept-Ranges": "bytes",
  };

  // ?dl=1 forces a browser download (Content-Disposition: attachment)
  if (request.nextUrl.searchParams.get("dl")) {
    const fileName = segments[segments.length - 1];
    headers["Content-Disposition"] = `attachment; filename="${fileName}"`;
  }

  return new Response(data, { headers });
}
