import OpenAI from "openai";

let client: OpenAI | null = null;

export function openaiModel() {
  return process.env.OPENAI_MODEL?.trim() || "gpt-5-nano";
}

export function openaiEmbeddingModel() {
  return process.env.OPENAI_EMBEDDING_MODEL?.trim() || "text-embedding-3-small";
}

export function getOpenAI(): OpenAI | null {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!client) client = new OpenAI({ apiKey });
  return client;
}
