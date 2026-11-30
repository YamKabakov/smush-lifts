import initSqlJs, { type Database } from "sql.js";
import { drizzle, type SQLJsDatabase } from "drizzle-orm/sql-js";
import type { MigrationMeta } from "drizzle-orm/migrator";
import migrations from "./migrations.json";
import * as schema from "./schema";

/**
 * The whole database lives in memory, in SQLite compiled to WebAssembly, and
 * is written out as one file after every change (see lib/store.ts). Years of
 * workouts are a few megabytes at most, and it keeps every query synchronous.
 *
 * This module knows nothing about where the bytes come from or go to.
 */
type Db = SQLJsDatabase<typeof schema>;

let sqlite: Database | null = null;
let instance: Db | null = null;

/** Every module imports `db` at load time, long before the file is read, so it
 *  forwards to whichever database is open at the moment of the call. */
export const db = new Proxy({} as Db, {
  get(_target, key) {
    if (!instance) throw new Error("The database is not open yet");
    const value = Reflect.get(instance, key);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

type Options = { wasmUrl?: string };

function loadSqlJs({ wasmUrl }: Options) {
  return initSqlJs(wasmUrl ? { locateFile: () => wasmUrl } : undefined);
}

/** Opens the bytes of a database file, or an empty one, and brings its schema
 *  up to date. */
export async function openDatabase(bytes: Uint8Array | null, options: Options = {}) {
  const SQL = await loadSqlJs(options);
  const next = new SQL.Database(bytes ?? undefined);
  next.run("pragma foreign_keys = ON");
  const nextInstance = drizzle(next, { schema });
  migrate(nextInstance);

  sqlite?.close();
  sqlite = next;
  instance = nextInstance;
}

/** The file as it stands, to be written somewhere. */
export function exportDatabase(): Uint8Array {
  if (!sqlite) throw new Error("The database is not open yet");
  const bytes = sqlite.export();
  // export() closes and reopens the database, which resets every pragma.
  sqlite.run("pragma foreign_keys = ON");
  return bytes;
}

/** Whether the bytes are a database this app wrote — checked before a
 *  restore replaces hers with them. */
export async function isOurDatabase(bytes: Uint8Array, options: Options = {}) {
  try {
    const SQL = await loadSqlJs(options);
    const probe = new SQL.Database(bytes);
    const [result] = probe.exec("select count(*) from sqlite_master where type = 'table' and name = 'settings'");
    probe.close();
    return result?.values[0]?.[0] === 1;
  } catch {
    return false;
  }
}

/**
 * The migrations are bundled as JSON by scripts/bundle-migrations.ts, because
 * there is no folder to read them from on a phone.
 */
function migrate(target: Db) {
  const internals = target as unknown as {
    dialect: { migrate(m: MigrationMeta[], session: unknown, config: object): void };
    session: unknown;
  };
  internals.dialect.migrate(migrations as MigrationMeta[], internals.session, {});
}
