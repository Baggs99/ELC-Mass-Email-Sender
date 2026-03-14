import { NextResponse } from "next/server";
import "@/lib/loadEnv";

/**
 * Dev-only diagnostic endpoint. Never returns the actual API key.
 */
export async function GET() {
  const key = process.env.OPENAI_API_KEY?.trim();
  const isPlaceholder =
    !key || key === "your-openai-api-key" || key.startsWith("your-");

  return NextResponse.json({
    hasKey: !!key,
    keyLength: key?.length ?? 0,
    isPlaceholder,
    nodeEnv: process.env.NODE_ENV,
    message: isPlaceholder
      ? "OPENAI_API_KEY is missing or placeholder. Add your real key to .env and restart."
      : "Key is configured.",
  });
}
