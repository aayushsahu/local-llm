/**
 * Ollama HTTP API (e.g. Docker: publish 11434 → http://localhost:11434)
 * @see https://github.com/ollama/ollama/blob/main/docs/api.md
 */

import { getResolvedDefaultModel } from "./modelsConfig.js";

export function getOllamaBaseUrl() {
  return (process.env.OLLAMA_BASE_URL || "http://localhost:11434").replace(/\/$/, "");
}

export function getDefaultModel() {
  return getResolvedDefaultModel();
}

export function buildChatPrompt(userQuery) {
  return `You are a helpful AI assistant. Always respond in plain text only. Do not output HTML, JSX, code blocks, or any markup. Answer naturally and conversationally.

User: ${userQuery}

Assistant:`;
}

/**
 * @returns {Promise<Response>}
 */
export async function ollamaGenerateStream({ query, model }) {
  const url = `${getOllamaBaseUrl()}/api/generate`;
  const body = {
    model: model || getDefaultModel(),
    prompt: buildChatPrompt(query),
    stream: true,
  };

  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
