/**
 * Local settings: .env.local, then .env, if present (see .env.example).
 * Real environment variables always win. Imported first by server/index.js,
 * so everything after it sees the values.
 */
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

for (const name of [".env.local", ".env"]) {
  const file = fileURLToPath(new URL(`../${name}`, import.meta.url));
  if (existsSync(file)) process.loadEnvFile(file);
}
