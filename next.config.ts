import type { NextConfig } from "next";
import { basePath } from "./lib/base-path";

const nextConfig: NextConfig = {
  /** A folder of static pages for GitHub Pages. There is no server: every
   *  read and write happens in the page, against the database in lib/store.ts. */
  output: "export",
  /** `/history/` is served as `history/index.html`, which is how Pages finds it. */
  trailingSlash: true,
  /** The image optimiser is a server; a static export has none. */
  images: { unoptimized: true },
  /** Pages serves a project site under /<repo>/. Empty in `next dev`. */
  basePath,
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
