const express = require("express");
const { spawn, execFile } = require("child_process");
const { randomUUID } = require("crypto");
const fs = require("fs");
const path = require("path");
const https = require("https");
const http = require("http");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3456;
const DRY_RUN = process.env.DRY_RUN === "true";
const MAX_CONCURRENT = 3;
const CLI_TIMEOUT = 120_000;

let activeJobs = 0;

// Track dry-run poll counts per jobId for mock status progression
const dryRunPollCounts = new Map();

function log(msg, data) {
  console.log(`[${new Date().toISOString()}] ${msg}`, data ? JSON.stringify(data) : "");
}

function callClaude(prompt, allowedTools) {
  return new Promise((resolve, reject) => {
    if (activeJobs >= MAX_CONCURRENT) {
      return reject(new Error("Too many concurrent requests. Try again later."));
    }
    activeJobs++;

    const args = [
      "--print",
      "--output-format", "json",
      "--model", "sonnet",
      "--allowedTools", allowedTools.join(","),
      "-p", prompt,
    ];

    log("Calling claude CLI", { allowedTools, promptLength: prompt.length });

    const child = spawn("claude", args, { timeout: CLI_TIMEOUT, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (code) => {
      activeJobs--;
      if (code !== 0) {
        log("Claude CLI error", { code, stderr });
        return reject(new Error(stderr || `claude exited with code ${code}`));
      }
      try {
        resolve(JSON.parse(stdout));
      } catch {
        resolve({ result: stdout.trim() });
      }
    });
    child.on("error", (err) => {
      activeJobs--;
      log("Claude CLI spawn error", { error: err.message });
      reject(err);
    });
  });
}

function extractJson(text) {
  // Try to extract a JSON object from Claude's text response
  const match = text.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      return JSON.parse(match[0]);
    } catch {}
  }
  return null;
}

// Health check
app.get("/health", (req, res) => {
  res.json({ ok: true, dryRun: DRY_RUN, activeJobs });
});

// Generate video
app.post("/generate", async (req, res) => {
  const { prompt, imageUrl, model = "seedance_2_0", duration, aspectRatio = "9:16" } = req.body;

  if (!prompt) {
    return res.status(400).json({ error: "prompt is required" });
  }

  log("POST /generate", { prompt: prompt.substring(0, 100), imageUrl, model, duration, aspectRatio, dryRun: DRY_RUN });

  if (DRY_RUN) {
    const jobId = `dry-run-${randomUUID().slice(0, 8)}`;
    dryRunPollCounts.set(jobId, 0);
    log("Dry-run: returning mock jobId", { jobId });
    return res.json({ jobId });
  }

  try {
    const mediasParam = imageUrl
      ? `\nMedias: [{"value": "${imageUrl}", "role": "start_image"}]`
      : "";
    const durationParam = duration ? `\nDuration: ${duration}` : "";

    const claudePrompt = `Call the Higgsfield generate_video tool with these exact parameters and return ONLY a JSON object with the job ID.
Model: ${model}
Prompt: ${prompt}${mediasParam}
Aspect ratio: ${aspectRatio}${durationParam}

Return ONLY: {"jobId": "<the job id>"}`;

    const result = await callClaude(claudePrompt, [
      "mcp__claude_ai_Higgsfield__generate_video",
    ]);

    const text = result.result || JSON.stringify(result);
    const extracted = extractJson(text);

    if (extracted && extracted.jobId) {
      log("Generate success", { jobId: extracted.jobId });
      return res.json({ jobId: extracted.jobId });
    }

    // Try to find any UUID-like string as fallback
    const uuidMatch = text.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (uuidMatch) {
      log("Generate success (extracted UUID)", { jobId: uuidMatch[0] });
      return res.json({ jobId: uuidMatch[0] });
    }

    log("Generate: could not extract jobId", { text: text.substring(0, 500) });
    res.status(500).json({ error: "Could not extract jobId from Claude response", raw: text.substring(0, 500) });
  } catch (err) {
    log("Generate error", { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

// Check job status
app.get("/status/:jobId", async (req, res) => {
  const { jobId } = req.params;

  log("GET /status", { jobId, dryRun: DRY_RUN });

  if (DRY_RUN) {
    const count = (dryRunPollCounts.get(jobId) || 0) + 1;
    dryRunPollCounts.set(jobId, count);

    if (count <= 2) {
      log("Dry-run: returning processing", { pollCount: count });
      return res.json({ status: "processing", videoUrl: null, error: null });
    }
    log("Dry-run: returning completed", { pollCount: count });
    return res.json({
      status: "completed",
      videoUrl: "https://example.com/mock-video.mp4",
      error: null,
    });
  }

  try {
    const claudePrompt = `Call the Higgsfield job_status tool with this job ID: "${jobId}"

Return ONLY a JSON object: {"status": "processing"|"completed"|"failed", "videoUrl": "<url or null>", "error": "<error message or null>"}`;

    const result = await callClaude(claudePrompt, [
      "mcp__claude_ai_Higgsfield__job_status",
      "mcp__claude_ai_Higgsfield__job_display",
    ]);

    const text = result.result || JSON.stringify(result);
    const extracted = extractJson(text);

    if (extracted && extracted.status) {
      log("Status success", extracted);
      return res.json({
        status: extracted.status,
        videoUrl: extracted.videoUrl || null,
        error: extracted.error || null,
      });
    }

    log("Status: could not parse response", { text: text.substring(0, 500) });
    res.status(500).json({ error: "Could not parse status from Claude response", raw: text.substring(0, 500) });
  } catch (err) {
    log("Status error", { error: err.message });
    res.status(500).json({ error: err.message });
  }
});

const TEMP_DIR = path.join(__dirname, "tmp");
fs.mkdirSync(TEMP_DIR, { recursive: true });

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    const request = (reqUrl) => {
      client.get(reqUrl, (res) => {
        // Follow redirects
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return request(res.headers.location);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`Download failed: HTTP ${res.statusCode} for ${reqUrl}`));
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on("finish", () => file.close(resolve));
        file.on("error", reject);
      }).on("error", reject);
    };
    request(url);
  });
}

function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    execFile("ffmpeg", args, { timeout: 300_000 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || err.message));
      resolve(stdout);
    });
  });
}

// Stitch video clips
app.post("/stitch", async (req, res) => {
  const { urls } = req.body;

  if (!urls || !Array.isArray(urls) || urls.length === 0) {
    return res.status(400).json({ error: "urls array is required" });
  }

  log("POST /stitch", { count: urls.length, dryRun: DRY_RUN });

  if (DRY_RUN) {
    log("Dry-run: returning mock stitched video");
    return res.json({ url: "https://example.com/mock-stitched-video.mp4" });
  }

  const jobId = randomUUID().slice(0, 8);
  const jobDir = path.join(TEMP_DIR, jobId);
  fs.mkdirSync(jobDir, { recursive: true });

  try {
    // Download all clips
    const clipPaths = [];
    for (let i = 0; i < urls.length; i++) {
      const clipPath = path.join(jobDir, `clip_${i}.mp4`);
      log(`Downloading clip ${i + 1}/${urls.length}`, { url: urls[i].substring(0, 80) });
      await downloadFile(urls[i], clipPath);
      clipPaths.push(clipPath);
    }

    // Create FFmpeg concat file
    const concatFile = path.join(jobDir, "concat.txt");
    const concatContent = clipPaths.map((p) => `file '${p}'`).join("\n");
    fs.writeFileSync(concatFile, concatContent);

    // Stitch with FFmpeg
    const outputPath = path.join(jobDir, "stitched.mp4");
    log("Stitching with FFmpeg", { clips: clipPaths.length });
    await runFfmpeg([
      "-y",
      "-f", "concat",
      "-safe", "0",
      "-i", concatFile,
      "-c", "copy",
      outputPath,
    ]);

    // Serve the file
    const stat = fs.statSync(outputPath);
    log("Stitch complete", { size: stat.size });

    res.setHeader("Content-Type", "video/mp4");
    res.setHeader("Content-Length", stat.size);
    res.setHeader("Content-Disposition", `attachment; filename="stitched_${jobId}.mp4"`);
    const stream = fs.createReadStream(outputPath);
    stream.pipe(res);
    stream.on("close", () => {
      // Cleanup temp files after sending
      fs.rmSync(jobDir, { recursive: true, force: true });
    });
  } catch (err) {
    log("Stitch error", { error: err.message });
    fs.rmSync(jobDir, { recursive: true, force: true });
    res.status(500).json({ error: err.message });
  }
});

// Serve temp files (for n8n to download stitched video)
app.get("/files/:id/:filename", (req, res) => {
  const filePath = path.join(TEMP_DIR, req.params.id, req.params.filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "File not found" });
  }
  res.sendFile(filePath);
});

app.listen(PORT, "0.0.0.0", () => {
  log(`higgsfield-bridge-api listening on 0.0.0.0:${PORT}`, { dryRun: DRY_RUN });
});
