/**
 * Parse Ollama /api/generate streaming NDJSON (one JSON object per line).
 * Calls onToken(accumulatedText) as chunks arrive.
 */
function getChunkText(obj) {
  if (typeof obj.response === "string" && obj.response.length > 0) return obj.response;
  if (typeof obj.result === "string" && obj.result.length > 0) return obj.result;
  if (typeof obj.text === "string" && obj.text.length > 0) return obj.text;
  if (typeof obj.content === "string" && obj.content.length > 0) return obj.content;
  return null;
}

function getErrorText(obj) {
  if (obj == null) return null;
  if (typeof obj.error === "string" && obj.error.trim().length > 0) return obj.error.trim();
  if (obj.error && typeof obj.error === "object") {
    if (typeof obj.error.message === "string" && obj.error.message.trim().length > 0) return obj.error.message.trim();
    if (typeof obj.error.detail === "string" && obj.error.detail.trim().length > 0) return obj.error.detail.trim();
  }
  if (typeof obj.error === "number") return String(obj.error);
  return null;
}

export async function consumeOllamaStream(response, { onToken, signal } = {}) {
  if (!response.body) {
    throw new Error("No response body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let accumulated = "";

  try {
    while (true) {
      if (signal?.aborted) {
        await reader.cancel();
        throw new DOMException("Aborted", "AbortError");
      }

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        let obj;
        try {
          obj = JSON.parse(trimmed);
        } catch {
          continue;
        }

        const chunkText = getChunkText(obj);
        if (chunkText) {
          accumulated += chunkText;
          onToken?.(accumulated);
        }

        const errorText = getErrorText(obj);
        if (errorText) {
          throw new Error(errorText);
        }
      }
    }

    if (buffer.trim()) {
      try {
        const obj = JSON.parse(buffer.trim());
        const chunkText = getChunkText(obj);

        if (chunkText) {
          accumulated += chunkText;
          onToken?.(accumulated);
        }

        const errorText = getErrorText(obj);
        if (errorText) {
          throw new Error(errorText);
        }
      } catch (e) {
        if (e instanceof SyntaxError) {
          /* incomplete line */
        } else {
          throw e;
        }
      }
    }

    return accumulated;
  } finally {
    reader.releaseLock?.();
  }
}
