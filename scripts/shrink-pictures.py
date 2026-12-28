"""Makes the small copies of the pictures that the published site sends (npm run pictures).

The pictures in apps/web/public/assets are Jasper's and stay as they are. For each one this writes a WebP copy to
apps/web/pictures, and to made-from.json which picture the copy was made from. Tiny pixel art is copied exactly. The rest
is saved at a high quality, and higher still for a picture that would drift too far from the original.

Run it after a picture was added or changed. Forgetting it breaks nothing: the site then sends the picture itself
(scripts/pictures.ts). Needs Python with Pillow.
"""
import hashlib
import io
import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent / "apps/web"
FROM, TO = ROOT / "public/assets", ROOT / "pictures"
LIST = TO / "made-from.json"
# How alike a copy has to be at least, in decibels (PSNR), on a dark and on a light ground.
ALIKE = 33.0


def alike(one, two):
    worst = 99.0
    for ground in ((20, 12, 8), (250, 240, 220)):
        flat = []
        for picture in (one, two):
            page = Image.new("RGB", picture.size, ground)
            page.paste(picture, mask=picture.getchannel("A"))
            flat.append(page)
        counts = ImageChops.difference(*flat).histogram()
        wrong = sum((index % 256) ** 2 * count for index, count in enumerate(counts)) / sum(counts)
        worst = min(worst, 99.0 if wrong == 0 else 10 * math.log10(255 * 255 / wrong))
    return worst


def packed(picture, **how):
    file = io.BytesIO()
    picture.save(file, "WEBP", method=6, **how)
    return file.getvalue()


def copy_of(raw):
    picture = Image.open(io.BytesIO(raw)).convert("RGBA")
    if min(picture.size) > 64:
        for quality in (92, 96, 99):
            near = packed(picture, quality=quality, alpha_quality=100, use_sharp_yuv=True)
            if alike(picture, Image.open(io.BytesIO(near)).convert("RGBA")) >= ALIKE:
                return near
    return packed(picture, lossless=True, quality=100)


def main():
    known = json.loads(LIST.read_text()) if LIST.exists() else {}
    made, before, after = {}, 0, 0
    for file in sorted(FROM.rglob("*.png")):
        name = file.relative_to(FROM).with_suffix("").as_posix()
        raw = file.read_bytes()
        mark = hashlib.sha256(raw).hexdigest()[:16]
        copy = TO / f"{name}.webp"
        if known.get(name) != mark or not copy.exists():
            small = copy_of(raw)
            if len(small) >= len(raw):
                copy.unlink(missing_ok=True)
                continue
            copy.parent.mkdir(parents=True, exist_ok=True)
            copy.write_bytes(small)
        made[name] = mark
        before, after = before + len(raw), after + copy.stat().st_size
    for copy in TO.rglob("*.webp"):
        if copy.relative_to(TO).with_suffix("").as_posix() not in made:
            copy.unlink()
    LIST.write_text(json.dumps(made, indent=1) + "\n")
    print(f"{len(made)} pictures: {before / 1e6:.1f} MB, their copies {after / 1e6:.1f} MB")


if __name__ == "__main__":
    sys.exit(main())
