#!/usr/bin/env python3
"""Contact sheet of reference photos. Usage: contact-sheet.py out.jpg [--cols 4] [--w 480] id [id ...]"""
import sys, os, json, glob
from PIL import Image, ImageDraw, ImageOps
a = sys.argv[1:]; out = a.pop(0); cols, w = 4, 480
if "--cols" in a: i = a.index("--cols"); cols = int(a[i+1]); del a[i:i+2]
if "--w" in a: i = a.index("--w"); w = int(a[i+1]); del a[i:i+2]
man = json.load(open("refs/manifest.json")); cells = []
for d in a:
    for f in sorted(glob.glob(f"refs/{d}/*.jpg") + glob.glob(f"refs/{d}/*.png")): cells.append((d, f))
h = int(w * .72); rows = -(-len(cells) // cols)
sheet = Image.new("RGB", (cols * w, rows * (h + 34)), "#15181c"); dr = ImageDraw.Draw(sheet)
for i, (d, f) in enumerate(cells):
    im = Image.open(f); im.draft("RGB", (w*2, h*2)); im = ImageOps.exif_transpose(im).convert("RGB"); im.thumbnail((w-8, h-4))
    x, y = (i % cols) * w, (i // cols) * (h + 34); sheet.paste(im, (x + (w-im.width)//2, y + 2))
    m = man.get(f, {}); dr.text((x+6, y+h), f"{d}/{os.path.basename(f)}  {(m.get('taken') or '')[:10]}", fill="white")
    dr.text((x+6, y+h+14), (m.get("title") or "")[:int(w/6.2)], fill="#9fb0c0")
sheet.save(out, quality=86); print(out, sheet.size, len(cells))
