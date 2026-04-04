import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = join(__dirname, "..", "config", "ollama-models.json");

let cache;

/**
 * @returns {{ models: string[], defaultModel: string }}
 */
export function loadOllamaModelsConfig() {
  if (cache) return cache;

  const raw = readFileSync(CONFIG_PATH, "utf8");
  const data = JSON.parse(raw);

  if (!Array.isArray(data.models) || data.models.length === 0) {
    throw new Error("config/ollama-models.json: \"models\" must be a non-empty array of strings");
  }

  const models = data.models.map((m) => (typeof m === "string" ? m.trim() : String(m).trim())).filter(Boolean);

  if (models.length === 0) {
    throw new Error("config/ollama-models.json: no valid model names");
  }

  const defaultModel =
    typeof data.defaultModel === "string" && data.defaultModel.trim()
      ? data.defaultModel.trim()
      : models[0];

  if (!models.includes(defaultModel)) {
    throw new Error(`config/ollama-models.json: defaultModel "${defaultModel}" must be listed in \"models\"`);
  }

  cache = { models, defaultModel };
  return cache;
}

export function getResolvedDefaultModel() {
  return process.env.OLLAMA_MODEL?.trim() || loadOllamaModelsConfig().defaultModel;
}
