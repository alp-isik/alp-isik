"""Makes the six pictures of a linen tab in a new color: python scripts/pictures/tab.py sloth c9aee6 a88bc4

The colors are the ones of the day and of the night. The cloth, its stitches and its folds come from the plain tab.
"""

import pathlib
import sys

import numpy as np
from PIL import Image

TABS = pathlib.Path(__file__).parents[2] / "site" / "album" / "img" / "tabs"

name, day, night = sys.argv[1:]
for time, color in (("", day), ("-night", night)):
    for side in ("", "-left", "-up"):
        cloth = np.asarray(Image.open(TABS / f"hello{side}{time}.webp").convert("RGBA")).astype(float)
        light = cloth[..., :3].mean(axis=2, keepdims=True)
        light /= light[cloth[..., 3] > 250].mean()
        cloth[..., :3] = light * [int(color[i : i + 2], 16) for i in (0, 2, 4)]
        file = TABS / f"{name}{side}{time}.webp"
        Image.fromarray(cloth.clip(0, 255).astype("uint8")).save(file, quality=86, method=6)
        print(file.name)
