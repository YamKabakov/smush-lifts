"""
Builds the exercise library from RepDB's free tier
(https://github.com/sergei-argutin/exercise-dataset, https://repdb.co).

  lib/library/exercises.json              what lists and search need (bundled)
  public/exercises/details.json           instructions and tips, fetched on a detail page
  public/exercises/<id>/thumb.webp        small list picture, saved at install
  public/exercises/<id>/<0|1>.webp        start / end drawing, saved when first shown

The drawings are recolored from RepDB's blue to the app's pinks, which the
license allows ("resized, cropped, or recolored for in-app use").

LICENSE: in-app use only, with the visible credit "Exercise data by RepDB
(repdb.co)" (Settings → About, README). The data may NOT be republished as
a dataset, so none of these outputs are committed — they are .gitignored
and the deploy workflow rebuilds them from a pinned RepDB commit. Never
feed the drawings to an AI image generator (license term 5).

  git clone https://github.com/sergei-argutin/exercise-dataset .repdb
  git -C .repdb checkout <commit in .github/workflows/deploy.yml>
  python3 scripts/prepare_library.py .repdb

Needs Pillow and NumPy. Library ids are RepDB's own and are stored in her
workouts, so a RepDB id that disappears upstream must be mapped, not dropped.
"""

import json
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "lib" / "library" / "exercises.json"
OUT_IMAGES = ROOT / "public" / "exercises"
OUT_DETAILS = OUT_IMAGES / "details.json"

# Full-length cardio where distance means something; other "cardio" (burpees,
# jumping jacks) is logged by time too, distance just stays empty.
INTERVAL_STYLE = {"burpees", "jumping-jacks", "high-knees", "mountain-climbers", "heel-flicks"}


def kind(e: dict) -> str:
    """What a set of this exercise records. See lib/exercises.ts."""
    name = e["name_en"].lower()
    if e["category"] == "cardio":
        return "duration" if e["id"] in INTERVAL_STYLE else "cardio"
    if e["category"] == "stretching" or e["force_type"] == "static":
        return "duration"  # planks, holds, stretches
    if "assisted" in name or e.get("equipment") == "assisted_pullup_machine":
        return "assisted"
    if e.get("is_bodyweight"):
        return "bodyweight"
    return "weight"


def pinkify(image: Image.Image) -> Image.Image:
    """Moves RepDB's blues (background, clothing, shadows) to the app's pinks
    and leaves skin, hair, greys and metal alone."""
    rgb = np.asarray(image.convert("RGB")).astype(np.float32) / 255
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    hi, lo = rgb.max(-1), rgb.min(-1)
    spread = hi - lo + 1e-9
    hue = np.where(hi == r, ((g - b) / spread) % 6, np.where(hi == g, (b - r) / spread + 2, (r - g) / spread + 4)) / 6
    sat = np.where(hi > 0, spread / (hi + 1e-9), 0)
    blue = (hue > 0.45) & (hue < 0.72) & (sat > 0.12)
    hue = np.where(blue, (hue + 0.36) % 1, hue)  # ~205° sky blue → ~335° hot pink

    v, s = hi, sat
    i = np.floor(hue * 6).astype(int) % 6
    f = hue * 6 - np.floor(hue * 6)
    p, q, t = v * (1 - s), v * (1 - f * s), v * (1 - (1 - f) * s)
    out = np.zeros_like(rgb)
    for k, (R, G, B) in enumerate([(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]):
        m = i == k
        out[..., 0][m], out[..., 1][m], out[..., 2][m] = R[m], G[m], B[m]
    return Image.fromarray((out * 255).astype(np.uint8))


def main(source: Path):
    data = json.loads((source / "exercises.json").read_text())["exercises"]
    shutil.rmtree(OUT_IMAGES, ignore_errors=True)

    library, details = [], {}
    for e in sorted(data, key=lambda e: e["name_en"].lower()):
        flat = e.get("images", {}).get("flat", {})
        frames = [flat[k] for k in ("start", "peak") if k in flat] or [flat[k] for k in ("main",) if k in flat]
        folder = OUT_IMAGES / e["id"]
        folder.mkdir(parents=True, exist_ok=True)
        for i, rel in enumerate(frames):
            drawing = pinkify(Image.open(source / rel))
            drawing.save(folder / f"{i}.webp", "WEBP", quality=75, method=6)
            if i == 0:
                # The figure sits in the middle of a roomy square; zoom in so
                # it reads at list size.
                w, h = drawing.size
                thumb = drawing.crop((round(w * 0.13), round(h * 0.13), round(w * 0.87), round(h * 0.87)))
                thumb.thumbnail((144, 144), Image.LANCZOS)
                thumb.save(folder / "thumb.webp", "WEBP", quality=70, method=6)

        library.append(
            {
                "id": e["id"],
                "name": e["name_en"],
                "kind": kind(e),
                "equipment": e.get("equipment") or ("bodyweight" if e.get("is_bodyweight") else "none"),
                "primary": e.get("primary_muscles", []),
                "images": len(frames),
            }
        )
        details[e["id"]] = {
            "secondary": e.get("secondary_muscles", []),
            "level": e.get("difficulty"),
            "description": e.get("description_en"),
            "instructions": e.get("instructions_en", []),
            "tips": e.get("tips_en", []),
        }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(library, separators=(",", ":"), ensure_ascii=False) + "\n")
    OUT_DETAILS.write_text(json.dumps(details, separators=(",", ":"), ensure_ascii=False) + "\n")
    drawings = sum(f.stat().st_size for f in OUT_IMAGES.rglob("[01].webp"))
    thumbs = sum(f.stat().st_size for f in OUT_IMAGES.rglob("thumb.webp"))
    print(
        f"{len(library)} exercises: {OUT_JSON.stat().st_size // 1024} KB list, "
        f"{OUT_DETAILS.stat().st_size // 1024} KB details, {thumbs // 1024} KB thumbnails, "
        f"{drawings // 2**20} MB drawings"
    )


if __name__ == "__main__":
    main(Path(sys.argv[1]))
