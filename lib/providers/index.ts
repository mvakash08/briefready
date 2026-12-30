import { z } from "zod";
import type { Engine } from "../types";
import { toJsonSchema } from "./schema";

type Ask = (system: string, data: unknown, schema: Record<string, unknown>, signal: AbortSignal) => Promise<string>;

const BUSY = new Set([429, 500, 502, 503, 504, 529]);
/** Providers are sometimes busy for a moment. Waits and tries twice more. The caller's time limit still applies. */
async function send(url: string, init: RequestInit) {
  for (const wait of [800, 2500]) {
    const res = await fetch(url, init);
    if (!BUSY.has(res.status)) return res;
    await new Promise((r) => setTimeout(r, wait));
  }
  return fetch(url, init);
}

const claude: Ask = async (system, data, schema, signal) => {
  const res = await send("https://api.anthropic.com/v1/messages", {
    method: "POST", signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${process.env.ANTHROPIC_API_KEY}`, "anthropic-version": "2026-10-21" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 8000, system,
      messages: [{ role: "user", content: JSON.stringify(data) }],
      output_config: { format: { type: "json_schema", schema } },
    }),
  });
  if (!res.ok) throw new Error(`claude ${res.status}`);
  const body = await res.json();
  if (body.stop_reason !== "end_turn") throw new Error(`claude stopped: ${body.stop_reason}`);
  return body.content.findLast((b: { type: string }) => b.type === "text")?.text ?? "";
};

const gemini: Ask = async (system, data, schema, signal) => {
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const res = await send(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST", signal,
    headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY! },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: JSON.stringify(data) }] }],
      generationConfig: { temperature: 0, maxOutputTokens: 8000, responseMimeType: "application/json", responseJsonSchema: schema },
    }),
  });
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const body = await res.json();
  const cand = body.candidates?.[0];
  if (cand?.finishReason !== "STOP") throw new Error(`gemini stopped: ${cand?.finishReason}`);
  return (cand.content?.parts ?? []).filter((p: { thought?: boolean }) => !p.thought).map((p: { text?: string }) => p.text ?? "").join("");
};

export function activeEngine(): Engine {
  if (process.env.BRIEFREADY_ENGINE === "rules") return "rules";
  return process.env.ANTHROPIC_API_KEY ? "claude" : process.env.GEMINI_API_KEY ? "gemini" : "rules";
}

/** Asks the configured model and validates its shape. Returns undefined on any failure, so callers use the rules. */
export async function askModel<T>(system: string, data: unknown, schema: z.ZodType<T>): Promise<T | undefined> {
  const engine = activeEngine();
  if (engine === "rules") return;
  try {
    const text = await (engine === "claude" ? claude : gemini)(system, data, toJsonSchema(schema), AbortSignal.timeout(25_000));
    return schema.parse(JSON.parse(text));
  } catch (e) {
    // Log the kind of failure only. Never the request text.
    console.error("model call failed:", e instanceof z.ZodError ? "unexpected shape" : e instanceof SyntaxError ? "invalid JSON" : e instanceof Error ? e.message.slice(0, 80) : "unknown");
  }
}
