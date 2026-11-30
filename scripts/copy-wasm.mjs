// SQLite's WebAssembly build is loaded by URL in the page (see lib/store.ts),
// so it has to sit in public/ beside the other static files. Copied from the
// installed package before every dev and build, so the two never drift apart.
import { copyFileSync } from "node:fs";

copyFileSync("node_modules/sql.js/dist/sql-wasm.wasm", "public/sql-wasm.wasm");
