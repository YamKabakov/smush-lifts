"use client";

import { useEffect, useState } from "react";
import { fileUrl } from "@/lib/files";

/** A photo kept in the phone's storage (IndexedDB), shown via a blob URL
 *  that is released again when the image leaves the screen. */
export function StoredImage({ path, alt, className = "" }: { path: string; alt: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    let made: string | null = null;
    fileUrl(path).then((u) => {
      made = u;
      if (live) setUrl(u);
      else if (u) URL.revokeObjectURL(u);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [path]);

  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a blob from local storage
    <img src={url} alt={alt} className={className} />
  ) : (
    <div aria-label={alt} className={`bg-blush ${className}`} />
  );
}
