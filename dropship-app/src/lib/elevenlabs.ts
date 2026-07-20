import { writeFile } from "fs/promises";
import { join } from "path";
import { mkdirSync, existsSync } from "fs";

const API_BASE = "https://api.elevenlabs.io/v1";
const DATA_DIR = join(process.cwd(), "data", "videos");

function getApiKey(): string | null {
  return process.env.ELEVENLABS_API_KEY || null;
}

export interface Voice {
  voice_id: string;
  name: string;
  preview_url: string | null;
  category: string;
  labels: Record<string, string>;
}

/**
 * List available ElevenLabs voices.
 */
export async function listVoices(): Promise<Voice[]> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY not configured");

  const res = await fetch(`${API_BASE}/voices`, {
    headers: { "xi-api-key": apiKey },
  });

  if (!res.ok) {
    throw new Error(`ElevenLabs API error: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return (data.voices || []).map(
    (v: {
      voice_id: string;
      name: string;
      preview_url: string | null;
      category: string;
      labels: Record<string, string>;
    }) => ({
      voice_id: v.voice_id,
      name: v.name,
      preview_url: v.preview_url,
      category: v.category,
      labels: v.labels || {},
    })
  );
}

/**
 * Generate speech from text using ElevenLabs TTS.
 * Returns the local file path (relative to data/videos/).
 */
export async function generateSpeech(
  text: string,
  voiceId: string,
  productId: string,
  fileId: string,
  options: {
    stability?: number;
    similarityBoost?: number;
    speed?: number;
    modelId?: string;
  } = {}
): Promise<{ localPath: string; durationSec: number | null }> {
  const apiKey = getApiKey();
  if (!apiKey) throw new Error("ELEVENLABS_API_KEY not configured");

  const voiceoverDir = join(DATA_DIR, productId, "voiceovers");
  if (!existsSync(voiceoverDir)) {
    mkdirSync(voiceoverDir, { recursive: true });
  }

  const res = await fetch(`${API_BASE}/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: {
      "xi-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      model_id: options.modelId || "eleven_multilingual_v2",
      voice_settings: {
        stability: options.stability ?? 0.5,
        similarity_boost: options.similarityBoost ?? 0.75,
        speed: options.speed ?? 1.0,
      },
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`ElevenLabs TTS error: ${res.status} ${errorText}`);
  }

  const audioBuffer = Buffer.from(await res.arrayBuffer());
  const localPath = `${productId}/voiceovers/${fileId}.mp3`;
  const absolutePath = join(DATA_DIR, localPath);

  await writeFile(absolutePath, audioBuffer);

  // Get duration via ffprobe
  let durationSec: number | null = null;
  try {
    const { execFile } = await import("child_process");
    const { promisify } = await import("util");
    const exec = promisify(execFile);
    const { stdout } = await exec("ffprobe", [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      absolutePath,
    ]);
    const data = JSON.parse(stdout);
    durationSec = parseFloat(data.format?.duration) || null;
  } catch {
    // ffprobe not available or failed
  }

  return { localPath, durationSec };
}
