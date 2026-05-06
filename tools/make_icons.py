#!/usr/bin/env python3
"""
Generate Chrome Web Store icons for Claude RTL Fix.

Design: rounded coral square with three white bars showing alternating
right/left alignment — visually communicates "bidirectional text" without
depending on any specific font. Renders a single 512px master and downscales
with LANCZOS for the four required sizes.

Usage:
    python3 tools/make_icons.py
"""

from pathlib import Path
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
ICON_DIR = REPO_ROOT / "icons"
SIZES = (16, 32, 48, 128)
MASTER = 512

# Claude's coral/terracotta brand color.
BG_COLOR = (217, 119, 87, 255)   # #d97757
BAR_COLOR = (255, 255, 255, 255)


def render_master(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Rounded square background.
    radius = int(size * 0.22)
    draw.rounded_rectangle(
        [0, 0, size - 1, size - 1],
        radius=radius,
        fill=BG_COLOR,
    )

    # Three "text lines": RTL (right-aligned), LTR (left-aligned), RTL.
    # Together they form a stylized bidirectional paragraph.
    pad = int(size * 0.18)
    bar_h = int(size * 0.085)
    bar_r = bar_h // 2
    inner_w = size - pad * 2

    lines = [
        # (y_fraction, width_fraction, align: "right" | "left")
        (0.30, 0.55, "right"),
        (0.46, 0.78, "left"),
        (0.62, 0.40, "right"),
    ]
    for y_frac, w_frac, align in lines:
        y = int(size * y_frac)
        w = int(inner_w * w_frac)
        if align == "right":
            x1 = size - pad - w
            x2 = size - pad
        else:
            x1 = pad
            x2 = pad + w
        draw.rounded_rectangle(
            [x1, y, x2, y + bar_h],
            radius=bar_r,
            fill=BAR_COLOR,
        )

    return img


def main() -> None:
    ICON_DIR.mkdir(exist_ok=True)
    master = render_master(MASTER)
    for s in SIZES:
        out = ICON_DIR / f"icon{s}.png"
        master.resize((s, s), Image.LANCZOS).save(out, "PNG", optimize=True)
        print(f"  wrote {out.relative_to(REPO_ROOT)} ({s}x{s})")
    # Also save the master for use as the 128x128 store-listing icon.
    store_icon = ICON_DIR / "store-icon-128.png"
    master.resize((128, 128), Image.LANCZOS).save(store_icon, "PNG", optimize=True)
    print(f"  wrote {store_icon.relative_to(REPO_ROOT)} (store listing)")


if __name__ == "__main__":
    main()
