"""Makes the prints of the album: python scripts/pictures/prints.py

It takes the pictures that the film scripts left in raw/, and saves each one in its size for the page. A picture that
is not in raw/ keeps the print that it has.
"""

import pathlib

from PIL import Image

ROOT = pathlib.Path(__file__).parents[2]
RAW = ROOT / "raw"
IMG = ROOT / "site" / "img"
SMALL = (300, 214)


def save(image, name, quality=84):
    image.save(IMG / f"{name}.webp", quality=quality, method=6)
    print(name)


def save_small(image, name):
    """The little print under the big one, from its left side: there are the tram, and the sun or the moon."""
    width, height = image.size
    ratio = SMALL[0] / SMALL[1]
    if width / height < ratio:
        top = (height - width / ratio) / 2
        box = (0, top, width, height - top)
    else:
        box = (0, 0, height * ratio, height)
    save(image.crop(box).resize(SMALL, Image.LANCZOS), f"{name}-s", 82)


def make(raw, name, crop=None, size=None, small=False):
    file = RAW / f"{raw}.png"
    if not file.exists():
        return
    image = Image.open(file).convert("RGB")
    if crop:
        image = image.crop(crop)
    if size:
        image = image.resize(size, Image.LANCZOS)
    save(image, name)
    if small:
        save_small(image, name)


for time in ("day", "night"):
    make(f"chorelog-list-{time}", f"chorelog/list-{time}")
    make(f"chorelog-points-{time}", f"chorelog/race-{time}", crop=(22, 430, 758, 1070))
    for view in ("points", "history", "often"):
        make(f"chorelog-{view}-{time}", f"chorelog/{view}-{time}")

    make(f"sloth-slider-{time}", f"chef-sloth/slider-{time}")
    for view in ("recipe", "shopping"):
        make(f"sloth-{view}-{time}", f"chef-sloth/{view}-{time}", size=(780, 1688))
    for view in ("wall", "cook"):
        make(f"sloth-{view}-{time}", f"chef-sloth/{view}-{time}", size=(1200, 632))

    make(f"lever-vote-{time}", f"pull-the-lever/vote-{time}")
    make(f"lever-group-{time}", f"pull-the-lever/group-photo-{time}", size=(1100, 471))
    for tram in ("oslo", "istanbul", "lisbon", "melbourne", "countryside"):
        name = f"pull-the-lever/tram-{tram}-{time}"
        make(f"tram-{tram}-{time}", name, crop=(45, 324, 1125, 1016), size=(1000, 641), small=True)
