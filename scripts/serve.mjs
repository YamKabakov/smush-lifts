/**
 * Serves out/ the way GitHub Pages will — under /smush-lifts/ — so a
 * production build, its service worker and offline mode can be tried on
 * this machine before pushing. `BASE_PATH=/smush-lifts npm run build`, then
 * `npm run serve` and open http://localhost:4000/smush-lifts/.
 */
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const base = process.env.BASE_PATH ?? "/smush-lifts";
const port = Number(process.env.PORT ?? 4000);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".txt": "text/plain; charset=utf-8",
};

createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://localhost");
  if (!url.pathname.startsWith(base)) {
    response.writeHead(302, { location: `${base}/` }).end();
    return;
  }
  let path = normalize(join("out", decodeURIComponent(url.pathname.slice(base.length))));
  if (!path.startsWith("out")) return void response.writeHead(400).end();
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, "index.html");
  if (!existsSync(path)) path = "out/404.html";
  response.writeHead(path === "out/404.html" ? 404 : 200, {
    "content-type": types[extname(path)] ?? "application/octet-stream",
  });
  createReadStream(path).pipe(response);
}).listen(port, () => console.log(`http://localhost:${port}${base}/`));
