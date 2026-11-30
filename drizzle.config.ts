import type { Config } from "drizzle-kit";

export default {
  schema: "./db/schema/index.ts",
  out: "./drizzle",
  dialect: "sqlite",
  strict: true,
  verbose: true,
} satisfies Config;
