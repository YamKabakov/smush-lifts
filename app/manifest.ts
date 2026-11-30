import type { MetadataRoute } from "next";
import { withBase } from "@/lib/base-path";

export const dynamic = "force-static";

/** What "Add to Home Screen" installs. iOS reads the name, icons and display
 *  mode from here, and the status-bar style from the meta tags in layout.tsx. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Smush Lifts",
    short_name: "Smush Lifts",
    description: "Smush's gym log",
    id: withBase("/"),
    start_url: withBase("/"),
    scope: withBase("/"),
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: withBase("/icons/icon-192.png"), sizes: "192x192", type: "image/png" },
      { src: withBase("/icons/icon-512.png"), sizes: "512x512", type: "image/png" },
      { src: withBase("/icons/icon-512.png"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
