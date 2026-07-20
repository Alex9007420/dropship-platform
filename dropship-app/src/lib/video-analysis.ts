import { join } from "path";
import { readFileSync, statSync, unlinkSync, rmSync } from "fs";
import { extractAudio, extractFrames, splitAudio } from "./video";

const DATA_DIR = join(process.cwd(), "data", "videos");
const WHISPER_MAX_SIZE = 24 * 1024 * 1024; // 24MB to stay under 25MB limit

/**
 * Transcribe a video's audio using OpenAI Whisper API.
 */
export async function transcribeVideo(localPath: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const videoAbsPath = join(DATA_DIR, localPath);
  const wavPath = videoAbsPath.replace(/\.\w+$/, "_audio.wav");

  try {
    await extractAudio(videoAbsPath, wavPath);

    const fileSize = statSync(wavPath).size;

    if (fileSize <= WHISPER_MAX_SIZE) {
      return await whisperTranscribe(wavPath, apiKey);
    }

    // Large file — split into 10-minute chunks
    const chunkDir = videoAbsPath.replace(/\.\w+$/, "_chunks");
    try {
      const chunks = await splitAudio(wavPath, chunkDir);
      const parts: string[] = [];
      for (const chunk of chunks) {
        parts.push(await whisperTranscribe(chunk, apiKey));
        unlinkSync(chunk);
      }
      return parts.join(" ");
    } finally {
      try { rmSync(chunkDir, { recursive: true }); } catch {}
    }
  } finally {
    try { unlinkSync(wavPath); } catch {}
  }
}

async function whisperTranscribe(audioPath: string, apiKey: string): Promise<string> {
  const audioBuffer = readFileSync(audioPath);
  const blob = new Blob([audioBuffer], { type: "audio/wav" });

  const form = new FormData();
  form.append("file", blob, "audio.wav");
  form.append("model", "whisper-1");
  form.append("response_format", "text");

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}` },
    body: form,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      (err as { error?: { message?: string } }).error?.message ||
        `Whisper API error: ${res.status}`
    );
  }

  return (await res.text()).trim();
}

export interface VisualAnalysis {
  characters: string;
  settings: string;
  summary: string;
}

/**
 * Analyze video frames with GPT-4o Vision to extract character and setting descriptions.
 */
export async function analyzeVisuals(localPath: string): Promise<VisualAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const videoAbsPath = join(DATA_DIR, localPath);
  const framesDir = videoAbsPath.replace(/\.\w+$/, "_frames");

  try {
    const framePaths = await extractFrames(videoAbsPath, framesDir, 6);

    const imageContent = framePaths.map((fp) => {
      const b64 = readFileSync(fp).toString("base64");
      return {
        type: "image_url" as const,
        image_url: { url: `data:image/jpeg;base64,${b64}`, detail: "low" as const },
      };
    });

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: `You analyze video frames to describe the visual content. You will receive 6 frames sampled evenly throughout a video.

Return a JSON object with:
- "characters": Describe all people/characters visible across the frames. Include appearance, clothing, demographics, and what they're doing. If no people are visible, describe any products, objects, or animated elements that are the focus.
- "settings": Describe the locations, environments, backgrounds, lighting, and overall visual aesthetic across the frames.
- "summary": A single sentence summarizing what the video appears to be about.`,
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Analyze these video frames and describe the characters and settings." },
              ...imageContent,
            ],
          },
        ],
        max_tokens: 1000,
        response_format: { type: "json_object" },
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(
        (err as { error?: { message?: string } }).error?.message ||
          `GPT-4o API error: ${res.status}`
      );
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("No response from vision model");

    return JSON.parse(content) as VisualAnalysis;
  } finally {
    try { rmSync(framesDir, { recursive: true }); } catch {}
  }
}
