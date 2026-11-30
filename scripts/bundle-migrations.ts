/**
 * Bundles drizzle/ into db/migrations.json, which the app applies when it
 * opens the database. Runs after `drizzle-kit generate` (see package.json), so
 * a new migration reaches her phone with the next deploy.
 */
import { writeFileSync } from "node:fs";
import { readMigrationFiles } from "drizzle-orm/migrator";

const migrations = readMigrationFiles({ migrationsFolder: "drizzle" });
writeFileSync("db/migrations.json", JSON.stringify(migrations, null, 2) + "\n");
console.log(`db/migrations.json: ${migrations.length} migrations`);
