"""
Turns the Gemini drawings in assets/art/ into what the app ships:

  assets/art/mascot-<name>.png  →  assets/mascot/<name>.webp
      cut out from the white background, trimmed, at most 640px.
  assets/art/icon-head.png      →  app/apple-icon.png (180), app/icon.png (64),
                                   public/icons/icon-192.png, icon-512.png
      the head cut out, given a white sticker outline, on the app's pink.

Run after adding or replacing a drawing:  python3 scripts/prepare_art.py
Needs Pillow, NumPy and SciPy (pip install pillow numpy scipy).
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "assets" / "art"
MASCOT = ROOT / "assets" / "mascot"

# How far from pure white a pixel may be and still count as background.
# Anti-aliased edges sit between the two thresholds and become semi-transparent.
SOLID, CLEAR = 40, 6


def cut_out(path: Path, bottom: int | None = None) -> Image.Image:
    """The drawing with its white background made transparent. Only white
    connected to the edge of the image is removed, so her white chest, toes
    and eye highlights stay.

    `bottom` cuts a bust off at that row first. That bottom edge is then
    left alone, so her white chest, which runs out of the drawing there,
    isn't taken for background."""
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)[:bottom]
    distance = 255 - rgb.min(axis=2)  # 0 for pure white

    labels, _ = ndimage.label(distance < SOLID)
    edges = [labels[0], labels[:, 0], labels[:, -1]] + ([] if bottom else [labels[-1]])
    border = np.unique(np.concatenate(edges))
    background = np.isin(labels, border[border > 0])

    alpha = np.ones(distance.shape, np.float32)
    alpha[background] = np.clip((distance[background] - CLEAR) / (SOLID - CLEAR), 0, 1)

    # Edge pixels were blended with white; take the white back out so they
    # don't leave a pale halo on a coloured background.
    a = np.maximum(alpha, 1e-3)[..., None]
    colour = np.clip((rgb - (1 - a) * 255) / a, 0, 255)

    rgba = np.dstack([colour, alpha * 255]).astype(np.uint8)
    image = Image.fromarray(rgba, "RGBA")
    return image.crop(image.getbbox())


def fit(image: Image.Image, longest: int) -> Image.Image:
    scale = longest / max(image.size)
    if scale >= 1:
        return image
    return image.resize((round(image.width * scale), round(image.height * scale)), Image.LANCZOS)


def mascots():
    MASCOT.mkdir(parents=True, exist_ok=True)
    for path in sorted(ART.glob("mascot-*.png")):
        name = path.stem.removeprefix("mascot-")
        out = MASCOT / f"{name}.webp"
        fit(cut_out(path), 640).save(out, "WEBP", quality=88, method=6)
        print(f"{out.relative_to(ROOT)}  {out.stat().st_size // 1024} KB")


def pink_square(size: int) -> Image.Image:
    """The icon background: the app's bright pink at the top left to hot pink
    at the bottom right, edge to edge (iOS rounds the corners itself)."""
    top, bottom = np.array([0xFF, 0x5C, 0xA3]), np.array([0xE0, 0x11, 0x5F])
    t = np.add.outer(np.arange(size), np.arange(size)) / (2 * (size - 1))
    rgb = top + (bottom - top) * t[..., None]
    return Image.fromarray(rgb.astype(np.uint8), "RGB").convert("RGBA")


def sticker(image: Image.Image, outline: int) -> Image.Image:
    """The cut-out with a white border around it, like a die-cut sticker."""
    alpha = np.asarray(image)[..., 3] > 128
    padded = np.pad(alpha, outline)
    yy, xx = np.ogrid[-outline : outline + 1, -outline : outline + 1]
    grown = ndimage.binary_dilation(padded, structure=xx**2 + yy**2 <= outline**2)
    white = Image.fromarray((grown * 255).astype(np.uint8), "L")
    base = Image.new("RGBA", white.size, (255, 255, 255, 0))
    base.putalpha(white)
    base.alpha_composite(image, (outline, outline))
    return base


def icon():
    size = 1024
    # Row 812 of icon-head.png is just above where the drawing's shoulders end.
    head = cut_out(ART / "icon-head.png", bottom=812)
    head = head.resize((round(size * 0.82), round(head.height * size * 0.82 / head.width)), Image.LANCZOS)
    head = sticker(head, 18)

    canvas = pink_square(size)
    # Shoulders run off the bottom edge, like a portrait: the cut line and the
    # outline under it sit just out of frame.
    x = (size - head.width) // 2
    y = size - head.height + 28
    canvas.alpha_composite(head, (x, y))
    canvas = canvas.convert("RGB")

    for path, px in [
        (ROOT / "app" / "apple-icon.png", 180),
        (ROOT / "app" / "icon.png", 64),
        (ROOT / "public" / "icons" / "icon-192.png", 192),
        (ROOT / "public" / "icons" / "icon-512.png", 512),
    ]:
        canvas.resize((px, px), Image.LANCZOS).save(path, optimize=True)
        print(f"{path.relative_to(ROOT)}  {px}px")


if __name__ == "__main__":
    mascots()
    icon()
