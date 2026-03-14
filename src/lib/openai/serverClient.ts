/**
 * Centralized OpenAI server client.
 * Only use in API routes, server actions, or server utilities.
 * Never expose this to client-side code.
 */
import "@/lib/loadEnv";
import OpenAI from "openai";

let _client: OpenAI | null = null;

function getApiKey(): string {
  const key = process.env.OPENAI_API_KEY?.trim();

  if (!key || key === "your-openai-api-key" || key.startsWith("your-")) {
    throw new Error(
      "OPENAI_API_KEY is missing or invalid. Add your real key to .env and restart the dev server. Get one at https://platform.openai.com/api-keys"
    );
  }

  if (process.env.NODE_ENV === "development") {
    console.log("[OpenAI] Key detected: true, length:", key.length);
  }

  return key;
}

function getClient(): OpenAI {
  if (!_client) {
    const apiKey = getApiKey();
    _client = new OpenAI({ apiKey });
  }
  return _client;
}

export const openai = new Proxy({} as OpenAI, {
  get(_, prop) {
    return (getClient() as unknown as Record<string, unknown>)[prop as string];
  },
});
