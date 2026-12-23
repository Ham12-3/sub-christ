"""uv run --with pillow --with numpy --with scipy python tools/build_textures.py
Originals in assets-src/polyhaven -> public/textures/<id>/{diff,nor,arm}.webp. Broad light and dark patches are flattened so repeats do not show.
arm = occlusion, roughness, height (the metalness channel is replaced by height: metal is set in the material)."""
import os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
SIZE = dict(gravel_stones=(2048, 2048), weathered_planks=(1024, 1024), rusty_metal_04=(1024, 1024), brick_wall_09=(2048, 1024), brick_wall_006=(1024, 1024))
for k in sorted(os.listdir("assets-src/polyhaven")):
    if k.startswith("."): continue
    s, o = f"assets-src/polyhaven/{k}/", f"public/textures/{k}/"; os.makedirs(o, exist_ok=True); a, b = SIZE.get(k, (1024, 1024))
    im = lambda n: Image.open(next(s + n + e for e in (".jpg", ".png") if os.path.exists(s + n + e)))
    d = np.asarray(im("Diffuse").convert("RGB").resize((a, a), Image.LANCZOS)).astype(np.float32)
    low = np.stack([gaussian_filter(d[..., c], a / 10, mode="wrap") for c in range(3)], -1); d = d * (1 + 0.75 * (d.mean((0, 1)) / np.maximum(low, 1) - 1))
    Image.fromarray(np.clip(d, 0, 255).astype(np.uint8)).save(o + "diff.webp", quality=82, method=6)
    im("nor_gl").convert("RGB").resize((b, b), Image.LANCZOS).save(o + "nor.webp", quality=86, method=6)
    h = np.asarray(im("Displacement")).astype(np.float32); h = h[..., 0] if h.ndim == 3 else h; lo, hi = np.percentile(h, [0.5, 99.5]); h = Image.fromarray((np.clip((h - lo) / (hi - lo + 1e-6), 0, 1) * 255).astype(np.uint8)).resize((b, b), Image.LANCZOS)
    r = im("arm").convert("RGB").resize((b, b), Image.LANCZOS).split(); Image.merge("RGB", (r[0], r[1], h)).save(o + "arm.webp", quality=80, method=6)
    print(k, [round(os.path.getsize(o + f) / 1e6, 2) for f in ("diff.webp", "nor.webp", "arm.webp")], "mean", d.mean((0, 1)).round())
