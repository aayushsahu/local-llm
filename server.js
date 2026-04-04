import express from "express";
import { Readable } from "node:stream";
import { ollamaGenerateStream } from "./src/ollama.js";
import { loadOllamaModelsConfig } from "./src/modelsConfig.js";

const app = express();
app.use(express.json());

app.get("/api/models", (_req, res) => {
  try {
    const { models, defaultModel } = loadOllamaModelsConfig();
    res.json({ models, defaultModel });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load model config" });
  }
});

app.post("/chat", async (req, res) => {
  const query = typeof req.body.query === "string" ? req.body.query.trim() : "";
  if (!query) {
    return res.status(400).json({ error: "Missing or empty query" });
  }

  const model = typeof req.body.model === "string" ? req.body.model.trim() : undefined;

  let upstream;
  try {
    upstream = await ollamaGenerateStream({ query, model });
  } catch (err) {
    console.error("Ollama connection error:", err);
    return res.status(502).json({
      error: `Cannot reach Ollama at ${process.env.OLLAMA_BASE_URL || "http://localhost:11434"}. Is it running (e.g. Docker port 11434)?`,
    });
  }

  if (!upstream.ok) {
    const errText = await upstream.text();
    return res.status(upstream.status).json({
      error: errText || upstream.statusText || "Ollama request failed",
    });
  }

  if (!upstream.body) {
    return res.status(502).json({ error: "Empty response from Ollama" });
  }

  res.setHeader("Content-Type", "application/x-ndjson");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const nodeStream = Readable.fromWeb(upstream.body);
  nodeStream.on("error", (err) => {
    console.error("Ollama stream error:", err);
    if (!res.writableEnded) res.destroy(err);
  });
  nodeStream.pipe(res);
});

app.use(express.static("dist"));

app.listen(3000, () => console.log("Chat UI running at http://localhost:3000"));