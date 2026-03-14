/**
 * Ensures .env is loaded from project root before any API key access.
 * Import this at the top of any file that uses process.env for API keys.
 */
import path from "path";
import { config } from "dotenv";

config({ path: path.resolve(process.cwd(), ".env") });
