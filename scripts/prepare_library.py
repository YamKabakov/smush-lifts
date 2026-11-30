"""
Builds the exercise library from free-exercise-db (public domain,
https://github.com/yuhonas/free-exercise-db):

  lib/library/exercises.json         what lists and search need (in the bundle)
  public/exercises/details.json      instructions etc., fetched on a detail page
  public/exercises/<id>/<0|1>.webp   start/end photos, 480px, ~10 KB each

Run once, or again to pick up upstream changes:

  git clone --depth 1 https://github.com/yuhonas/free-exercise-db /tmp/fedb
  python3 scripts/prepare_library.py /tmp/fedb

Needs Pillow. Library ids are the dataset's own ids and are stored in her
workouts, so never rename one.
"""

import json
import shutil
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_JSON = ROOT / "lib" / "library" / "exercises.json"
OUT_DETAILS = ROOT / "public" / "exercises" / "details.json"
OUT_IMAGES = ROOT / "public" / "exercises"


def kind(exercise: dict) -> str:
    """What a set of this exercise records. See lib/exercises.ts."""
    name = exercise["name"].lower()
    if exercise["category"] == "cardio":
        return "cardio"  # time + distance
    if exercise["category"] == "stretching" or (name.startswith("plank") or name == "plank"):
        return "duration"  # time
    if "assisted" in name:
        return "assisted"  # assistance lbs × reps
    if exercise["equipment"] == "body only":
        return "bodyweight"  # reps (+ optional added lbs)
    return "weight"  # lbs × reps


def main(source: Path):
    data = json.loads((source / "dist" / "exercises.json").read_text())
    shutil.rmtree(OUT_IMAGES, ignore_errors=True)

    library = []
    details = {}
    for exercise in sorted(data, key=lambda e: e["name"].lower()):
        images = 0
        for i, rel in enumerate(exercise["images"][:2]):
            target = OUT_IMAGES / exercise["id"] / f"{i}.webp"
            target.parent.mkdir(parents=True, exist_ok=True)
            image = Image.open(source / "exercises" / rel).convert("RGB")
            image.thumbnail((480, 480), Image.LANCZOS)
            image.save(target, "WEBP", quality=60, method=6)
            images += 1
        library.append(
            {
                "id": exercise["id"],
                "name": exercise["name"],
                "kind": kind(exercise),
                "equipment": exercise["equipment"] or "other",
                "primary": exercise["primaryMuscles"],
                "images": images,
            }
        )
        details[exercise["id"]] = {
            "secondary": exercise["secondaryMuscles"],
            "level": exercise["level"],
            "instructions": exercise["instructions"],
        }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(library, separators=(",", ":"), ensure_ascii=False) + "\n")
    OUT_DETAILS.write_text(json.dumps(details, separators=(",", ":"), ensure_ascii=False) + "\n")
    size = sum(f.stat().st_size for f in OUT_IMAGES.rglob("*.webp"))
    print(
        f"{len(library)} exercises: {OUT_JSON.stat().st_size // 1024} KB list, "
        f"{OUT_DETAILS.stat().st_size // 1024} KB details, {size // 2**20} MB of photos"
    )


if __name__ == "__main__":
    main(Path(sys.argv[1]))
